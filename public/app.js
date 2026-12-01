import {
  MB,
  shortDate, longDate, hashOf, kindOf, safeName, human, fmtTime, keyFromUrl,
} from '/util.js';
import {
  put as queuePut,
  remove as queueRemove,
  list as queueList,
  clear as queueClear,
  stats as queueStats,
} from '/queue.js';
import { initTextSize } from '/lib/textsize.js';
import { initCard, ensureCard } from '/lib/card.js';
import { prepPhoto, prepVideo, loadBitmap, convertHeic } from '/lib/photo.js';
import { normName, nameParts, firstNameOf, nameIssue, uniqueLabel } from '/lib/names.js';
import { ICON } from '/lib/icons.js';
import {
  applySearch, closeLightbox, downloadFramed, downloadStrip, loadMore, openLightbox,
  rerenderAlbum, resetAlbum, showMore,
} from '/lib/album.js';
import { $, state, toast, saveBlob, q, setExpired, lockActions } from '/lib/core.js';
import { drawQr, downloadQr, eventUrl } from '/lib/qr.js';

// Anything that escapes a handler used to disappear. One stable code per event
// makes `wrangler tail` and Workers Logs searchable after a guest reports a problem.
window.addEventListener('error', (e) => {
  console.error('app_error', e.message, e.filename, e.lineno);
});
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  console.error('app_unhandled', (r && (r.message || r.code)) || String(r));
});

const MAX_PARALLEL = 3;

/* ───────────────────────────── bootstrap ───────────────────────────── */


/* ---------------------------------------------------------------- names */

/**
 * The offline strip. Keyed on a failed request rather than navigator.onLine:
 * a captive portal and a throttled emulator both report "online" while every
 * fetch dies, and a strip that never appears is worse than none.
 */
function setOfflineNote(on) {
  const el = $('#offlineNote');
  if (el) el.hidden = !on;
}

/** Lock the three ways in until the name is usable; nothing has been shot yet. */
function applyNameGate() {
  const problem = nameIssue($('#guestName')?.value || '');
  const gate = $('#nameGate');
  if (gate) {
    gate.hidden = !problem;
    gate.textContent = problem;
  }
  const locked = Boolean(problem);
  for (const sel of ['#capturePhoto', '#captureVideo', '#pickPhoto']) {
    const el = $(sel);
    if (el) el.disabled = locked;
  }
  const rec = $('#recBtn');
  if (rec) rec.disabled = locked;
  document.querySelectorAll('.actions .btn').forEach((b) => b.classList.toggle('is-locked', locked));
  return locked;
}


/**
 * The album sorts and groups by the name a guest types, so the name has to be
 * usable: a first name plus a surname. The surname may repeat — Thai surnames
 * do — but when two guests end up with the *same* first name the app offers a
 * one-tap label so the two can still be told apart in the album.
 */
/**
 * One list call per session, names only.
 *
 * The duplicate check used to wait until the guest opened the album, so a guest
 * who typed "สมชาย" and went straight to the camera never learned that another
 * สมชาย was already there. One request per guest is cheap next to that.
 */
async function ensureKnownNames() {
  if (state.namesLoaded) return;
  if (state.namesLoading) return state.namesLoading;
  state.namesLoading = (async () => {
    try {
      const r = await fetch('/api/list' + q());
      if (!r.ok) return;
      const d = await r.json();
      state.knownNames = (d.items || []).map((it) => it.guest).filter(Boolean);
      state.namesLoaded = true;
    } catch {
      /* offline: the check simply waits for the album tab */
    } finally {
      state.namesLoading = null;
    }
  })();
  return state.namesLoading;
}

/** Names this device has uploaded under, so a guest is not offered a rename for
 *  photos that are already theirs. Persisted: the same phone comes back. */
function rememberMyName(name) {
  const n = normName(name);
  if (!n) return;
  state.myNames.add(n);
  try {
    localStorage.setItem('my_names', JSON.stringify([...state.myNames]));
  } catch {
    /* private mode */
  }
}

function loadMyNames() {
  try {
    const raw = JSON.parse(localStorage.getItem('my_names') || '[]');
    if (Array.isArray(raw)) raw.forEach((n) => state.myNames.add(normName(n)));
  } catch {
    /* private mode */
  }
}

/** Same first name as someone else? Offer a label, never change it silently. */
async function checkNameDupe() {
  const box = $('#nameDupe');
  if (!box) return;
  box.hidden = true;
  box.innerHTML = '';
  const me = normName(state.guest);
  const first = firstNameOf(state.guest);
  if (!me || !first) return;

  if (!state.items.length) await ensureKnownNames();
  const source = state.items.length
    ? state.items.map((it) => it.guest)
    : state.knownNames;

  // the old filter dropped every name equal to the one being checked, so an exact
  // duplicate could never be detected. Compare counts instead, and ignore the
  // case where this device is the one that already used the name.
  const names = source.map(normName).filter(Boolean);
  if (state.myNames.has(me)) return;

  const sharedFull = names.includes(me);
  const sharedFirst = !sharedFull && names.some((n) => firstNameOf(n) === first);
  if (!sharedFull && !sharedFirst) return;

  const taken = new Set(names);
  taken.add(me);
  const label = uniqueLabel(state.guest, taken);

  box.hidden = false;
  const text = document.createElement('p');
  text.textContent = sharedFull
    ? `มี “${state.guest}” อยู่แล้ว ถ้าอยากแยกสองคนนี้ เพิ่มตัวช่วยได้`
    : `มีคนชื่อ “${first}” อยู่แล้ว ถ้าอยากให้แยกกันชัด เพิ่มตัวช่วยได้`;
  const fix = document.createElement('button');
  fix.type = 'button';
  fix.className = 'btn sm';
  fix.textContent = `ใช้ “${label}”`;
  fix.addEventListener('click', () => {
    const input = $('#guestName');
    if (input) input.value = label;
    state.guest = label;
    localStorage.setItem('guest_name', label);
    box.hidden = true;
    box.innerHTML = '';
    applyNameGate();
    toast('ตั้งชื่อบนอัลบั้มเป็น ' + label);
  });
  box.append(text, fix);
}

async function boot() {
  const url = new URL(location.href);
  state.code = url.searchParams.get('e') || localStorage.getItem('event_code') || '';

  // ?reset=1 — one URL that repairs a browser stuck on an old service worker.
  // It unregisters every worker, drops every cache, then reloads clean.
  if (url.searchParams.get('reset') === '1') {
    (async () => {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      } catch {
        /* private mode */
      }
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch {
        /* no cache storage */
      }
      const keep = state.code ? `?e=${encodeURIComponent(state.code)}` : '';
      location.replace(`${location.pathname}${keep}`);
    })();
    return;
  }
  if (url.searchParams.get('e')) localStorage.setItem('event_code', state.code);
  paintCachedCover();

  loadMyNames();
  state.guest = localStorage.getItem('guest_name') || '';
  $('#guestName').value = state.guest;
  applyNameGate();

  bindUi();
  await loadConfig();

  // a guest who refreshed on the album should land back on the album, not on the
  // camera. The tab is restored without rewriting the stored value.
  try {
    // a refresh keeps the tab, but a fresh visit starts at the camera: the link
    // in an invitation promises the camera, not wherever this device ended last
    const last = sessionStorage.getItem('last_tab');
    if (last === 'album' || last === 'card') switchTab(last, false);
  } catch {
    /* private mode */
  }

  bindPendingBanner();
  await restoreQueue();
  // The album itself is loaded when the guest opens its tab: a guest who only
  // shoots should not pay for a list call and 15 thumbnails they never see.
}

/**
 * Paint the cover from the last config this device saw.
 *
 * The names live in the config, not in the HTML: a placeholder in the markup
 * flashed the demo couple on every refresh before the fetch answered. Caching
 * the answer keeps a refresh instant without inventing a name to show.
 */
function paintCachedCover() {
  let c = null;
  try {
    c = JSON.parse(localStorage.getItem('cover_cache') || 'null');
  } catch {
    return;
  }
  if (!c || c.code !== state.code) return;
  if (c.names) $('#eventNames').textContent = c.names;
  if (c.title) $('#eventTitle').textContent = c.title;
  if (c.date) $('#eventSub').textContent = longDate(c.date);
}

async function loadConfig() {
  try {
    const r = await fetch('/api/config' + q());
    if (r.status === 410) return setExpired();
    if (!r.ok) {
      toast('ลิงก์นี้ยังใช้ไม่ได้ ลองสแกน QR อีกครั้งนะ', 5000);
      $('#eventSub').textContent = 'ตรวจสอบลิงก์ที่ได้รับอีกครั้ง';
      lockActions();
      return;
    }
    state.cfg = await r.json();
    // The event config owns which booth the guests walk into. A demo deployment
    // can also let the visitor try the other booths, and that choice travels in
    // sessionStorage so it survives a reload in the same tab. Booths are one
    // axis; the strip theme, which is the picture that goes home, is another.
    const SKINS = ['classic', 'instant', 'darkroom', 'newsstand', 'khanmak', 'arcade'];
    let picked = '';
    try {
      picked = sessionStorage.getItem('albumBooth') || '';
    } catch {
      /* private mode: no override */
    }
    const canPick = Boolean(state.cfg.boothPicker);
    const wanted = canPick && SKINS.includes(picked) ? picked : state.cfg.boothSkin;
    if (wanted) applyBooth(SKINS.includes(wanted) ? wanted : 'classic');
    if (canPick) mountBoothPicker(SKINS, $('#boothPicker'));
    $('#eventTitle').textContent = state.cfg.title;
    if (state.cfg.names) $('#eventNames').textContent = state.cfg.names;

    if (state.cfg.date) $('#eventSub').textContent = longDate(state.cfg.date);

    try {
      localStorage.setItem(
        'cover_cache',
        JSON.stringify({
          code: state.code,
          names: state.cfg.names || '',
          title: state.cfg.title || '',
          date: state.cfg.date || '',
        })
      );
    } catch {
      /* private mode */
    }

    // Say how long the album stays open. Guests ask, and hiding it only makes the
    // closing date feel like an accident when it arrives.
    const fmt = (iso) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime())
        ? ''
        : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    // the upload window and the album window are different dates
    const sendUntil = $('#uploadUntil');
    const sendDate = state.cfg.uploadUntil ? fmt(state.cfg.uploadUntil) : '';
    if (sendUntil && sendDate) {
      const closed = state.cfg.canUpload === false;
      sendUntil.textContent = closed
        ? `ปิดรับภาพแล้ว ส่งภาพได้ถึง ${sendDate}`
        : `ส่งภาพได้ถึง ${sendDate}`;
      sendUntil.hidden = false;
    }

    state.uploadClosed = state.cfg.canUpload === false;
    if (state.uploadClosed) lockActions();

    const until = $('#albumUntil');
    if (until && state.cfg.expiresAt) {
      const open = fmt(state.cfg.expiresAt);
      if (open) {
        until.textContent = `อัลบั้มนี้เปิดให้ชมถึง ${open}`;
        until.hidden = false;
      }
    }
  } catch {
    setOfflineNote(true);
    toast('เชื่อมต่อไม่ได้ ลองรีเฟรชอีกครั้ง');
  }
}






/* ───────────────────────────── UI binding ───────────────────────────── */

function bindUi() {
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('#guestName').addEventListener('input', (e) => {
    state.guest = e.target.value.trim().slice(0, 40);
    localStorage.setItem('guest_name', state.guest);
    applyNameGate();
  });
  $('#guestName').addEventListener('blur', () => checkNameDupe());

  // Say plainly when the phone is offline: the page still works from the service
  // worker, and a silent "everything looks normal" hides why uploads wait.
  const syncOnlineHint = () => setOfflineNote(!navigator.onLine);
  window.addEventListener('online', syncOnlineHint);
  window.addEventListener('offline', syncOnlineHint);
  syncOnlineHint();

  // A locked action answers the tap: jump to the field, shake it, say what is
  // missing. Without this the button was simply dead (pointer-events: none) and
  // a guest on a real phone read that as "the app is broken".
  document.querySelector('.actions')?.addEventListener('click', (e) => {
    if (!applyNameGate()) return;
    const btn = e.target.closest('.btn');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const field = $('#guestName');
    const why = nameIssue(field?.value || '');
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    try { field?.focus({ preventScroll: true }); } catch { field?.focus(); }
    if (field) {
      field.classList.remove('shake');
      void field.offsetWidth;
      field.classList.add('shake');
      setTimeout(() => field.classList.remove('shake'), 400);
    }
    toast(why);
  }, true);

  $('#capturePhoto').addEventListener('change', (e) => addFiles(e.target.files, 'photo'));
  $('#pickPhoto').addEventListener('change', (e) => addFiles(e.target.files));
  $('#captureVideo').addEventListener('change', (e) => addFiles(e.target.files, 'video'));

  // keep the visible limit in sync with the recorder's hard cap
  const limitEl = $('#recLimit');
  if (limitEl) limitEl.textContent = `อัดได้ครั้งละไม่เกิน ${Math.round(REC_MAX_MS / 1000)} วินาที`;

  $('#retryAll').addEventListener('click', retryFailed);
  $('#reviewSend').addEventListener('click', sendStaged);
  $('#reviewClear').addEventListener('click', clearStaged);
  $('#recBtn').addEventListener('click', openRecorder);
  $('#recCancel').addEventListener('click', () => closeRecorder(true));
  $('#recToggle').addEventListener('click', toggleRecording);
  // when the page cannot have the camera, the phone's own camera app can still
  // record: the hidden <input capture> opens it and the file takes the same queue
  $('#recUseCamera').addEventListener('click', () => {
    closeRecorder(true);
    $('#captureVideo').click();
  });
  $('#recPickFile').addEventListener('click', () => {
    closeRecorder(true);
    $('#pickPhoto').click();
  });
  $('#doneClose').addEventListener('click', () => ($('#doneBanner').hidden = true));
  $('#doneAlbum').addEventListener('click', () => {
    $('#doneBanner').hidden = true;
    switchTab('album');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('#moreBtn').addEventListener('click', () => showMore());

  // changing the view never costs a request: it re-filters what is in memory
  $('#onlyMine')?.addEventListener('click', (e) => {
    state.onlyMine = !state.onlyMine;
    e.currentTarget.setAttribute('aria-pressed', String(state.onlyMine));
    rerenderAlbum();
  });
  let searchTimer;
  $('#albumSearch')?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    const v = e.target.value;
    searchTimer = setTimeout(() => {
      applySearch(v);
    }, 220);
  });
  $('#albumSearchBtn')?.addEventListener('click', () => {
    applySearch($('#albumSearch').value || '');
    $('#albumSearch').blur();
  });
  $('#lbClose').addEventListener('click', closeLightbox);
  $('#lbDownload').addEventListener('click', downloadFramed);
  $('#lbStrip')?.addEventListener('click', downloadStrip);
  // the QR card is collapsed until someone needs it; draw lazily so a guest who
  // only wants the camera never pays for the encoder or the canvas
  const qrBox = $('#qrBox');
  const qrCanvas = $('#qrCanvas');
  let qrDrawn = false;
  const paintQr = () => {
    if (!qrCanvas || qrDrawn) return;
    const url = eventUrl(state.code);
    try {
      drawQr(qrCanvas, url);
      qrDrawn = true;
      const label = $('#qrUrl');
      if (label) label.textContent = url;
    } catch {
      /* the encoder is optional: a guest can always type the code */
    }
  };
  qrBox?.addEventListener('toggle', () => {
    if (qrBox.open) paintQr();
  });
  $('#qrDownload')?.addEventListener('click', () => {
    paintQr();
    downloadQr(qrCanvas, 'shared-album-qr.png');
  });
  $('#qrCopy')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(eventUrl(state.code));
      toast('คัดลอกลิงก์แล้ว');
    } catch {
      toast('คัดลอกไม่ได้ เลือกลิงก์บนหน้าจอแล้วคัดลอกเอง');
    }
  });


  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });
}

function switchTab(name, remember = true) {
  if (remember) {
    try {
      sessionStorage.setItem('last_tab', name);
    } catch {
      /* private mode */
    }
  }
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  for (const pane of ['shoot', 'album', 'card']) {
    const el = document.getElementById(`tab-${pane}`);
    if (el) el.hidden = name !== pane;
  }
  if (name === 'card') ensureCard();
  // first visit to the album: list once, then one bundled request for the page
  if (name === 'album' && state.revealed === 0) {
    (async () => {
      // tapping the tab blurs the name field, and that blur starts its own
      // loadMore (the duplicate-name check). Wait for that request instead of
      // skipping the album because state.loading happened to be true.
      const deadline = Date.now() + 10000;
      while (state.loading && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 60));
      }
      if (!state.items.length) await loadMore();
      await showMore();
      // the list is loaded now, so the duplicate-name check costs nothing extra
      checkNameDupe();
    })();
  }
}

/**
 * Turn a failed upload into something a guest can act on.
 *
 * Two rules, both about the person holding the phone:
 *   1. no jargon, no error codes — the guest cannot use them, they only worry
 *   2. every message says what happened AND what to do next, with the system as
 *      the subject so nobody feels blamed
 *
 * `retry` decides whether the queue tries again: a dropped connection is worth
 * retrying, a file the album will always refuse is not.
 */
/**
 * Turn a `retry-after` in seconds into the guest's own clock.
 *
 * The daily quota resets at 00:00 UTC, which is 07:00 in Thailand. The message
 * names the reset time so the guest does not sit and retry; the day word is
 * supplied by the caller. Empty when the server sent no value.
 */
function retryClock(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return '';
  const at = new Date(Date.now() + s * 1000);
  const hh = String(at.getHours()).padStart(2, '0');
  const mm = String(at.getMinutes()).padStart(2, '0');
  return `เวลาประมาณ ${hh}:${mm}`;
}

function explainError(err) {
  const code = String((err && (err.code || err.message)) || 'unknown');
  const status = Number((err && err.status) || 0);
  const when = retryClock(err && err.retryAfter);
  const table = {
    network: {
      text: 'ตอนนี้ส่งไม่ได้ รูปยังอยู่ในเครื่องคุณ ลองอีกครั้งเมื่อสัญญาณดีขึ้น',
      retry: true,
    },
    timeout: { text: 'ส่งนานเกินไปหน่อย รูปยังอยู่กับคุณ ลองอีกครั้งนะ', retry: true },
    too_large: {
      text: 'รูปนี้ใหญ่เกินกว่าอัลบั้มจะรับได้ เลือกรูปอื่นหรือถ่ายใหม่ได้เลย',
      retry: false,
    },
    bad_type: {
      text: 'อัลบั้มอ่านไฟล์แบบนี้ไม่ได้ เลือกจากอัลบั้มรูปในเครื่องแทนได้เลย',
      retry: false,
    },
    heic_unreadable: {
      text: 'รูปนี้เปิดไม่ได้ ให้ส่งเป็น JPEG แทน',
      retry: false,
    },
    hevc_clip: {
      text: 'คลิปจาก iPhone เล่นไม่ได้บน Android ให้ส่งเป็นรูปแทน',
      retry: false,
    },
    bad_id: { text: 'ชื่อไฟล์มีปัญหานิดหน่อย ลองถ่ายหรือเลือกใหม่ครั้งเดียว', retry: false },
    bad_code: { text: 'ลิงก์นี้ยังใช้ไม่ได้ ลองสแกน QR อีกครั้งนะ', retry: false },
    expired: { text: 'อัลบั้มปิดรับชมแล้ว ขอบคุณที่ร่วมเป็นส่วนหนึ่งในวันสำคัญของเรา', retry: false },
    length_required: { text: 'ไฟล์ส่งมาไม่ครบ ลองอีกครั้งได้เลย', retry: true },
    quota: {
      text: 'อัลบั้มรับภาพครบสำหรับวันนี้แล้ว กลับมาใหม่ได้หลัง 07:00 น.',
      retry: false,
    },
    guest_limit: {
      // A per-guest daily quota, not congestion: retrying now cannot help, but the
      // file is kept on the phone so the guest can send it after the reset.
      text: `ส่งครบโควตาของวันนี้แล้ว และจะส่งได้อีกครั้งพรุ่งนี้${when ? ' ' + when : ''}`,
      retry: false,
      keep: true,
    },
    storage_full: {
      // The couple reads this too, and telling a guest to "inform the host" sends
      // them looking for a third party who is standing right there. Say what
      // happened and keep the photo in their queue instead.
      text: 'อัลบั้มเต็ม ส่งเพิ่มไม่ได้ตอนนี้ ลองใหม่ภายหลัง',
      retry: true,
    },
    too_fast: {
      text: 'ตอนนี้มีคนส่งพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ',
      retry: true,
    },
    video_full: {
      text: 'อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย',
      retry: false,
    },
    too_busy: {
      text: 'ตอนนี้มีคนเปิดอัลบั้มพร้อมกันเยอะ รอสักครู่แล้วลองใหม่',
      retry: true,
    },
    upload_closed: {
      text: 'ปิดรับภาพแล้ว ส่งภาพที่ค้างไว้ไม่ได้',
      retry: false,
    },
  };
  if (table[code]) return { code, ...table[code] };
  if (status === 429) return { code: 'too_fast', ...table.too_fast };
  if (status >= 500) return { code, text: 'ระบบยังไม่พร้อมรับภาพ ลองอีกครั้งในอีกสักครู่', retry: true };
  if (code === 'conflict' || code === 'precondition_failed') return { code, text: '', retry: false, duplicate: true };
  return { code, text: 'ยังส่งไม่ได้ ลองอีกครั้งนะ', retry: true };
}

const FRAMES = [
  { id: '', name: 'อัตโนมัติ' },
  { id: 'v0', name: 'ขอบปรุ' },
  { id: 'v1', name: 'ทองคู่' },
  { id: 'v2', name: 'มุมทอง' },
  { id: 'v3', name: 'โพลารอยด์' },
  { id: 'v4', name: 'ขอบสองชั้น' },
  { id: 'v5', name: 'มุมโค้ง' },
];

function renderFrameSwatches() {
  const box = $('#frameSwatches');
  // the frame is chosen when downloading from the album, not before uploading
  if (!box) return;
  box.innerHTML = '';
  for (const f of FRAMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(state.frame === f.id));
    btn.setAttribute('aria-label', f.name);
    btn.title = f.name;

    const mini = document.createElement('span');
    mini.className = `tile ${f.id || 'auto'}`;
    mini.setAttribute('aria-hidden', 'true');
    btn.appendChild(mini);

    btn.addEventListener('click', () => {
      state.frame = f.id;
      renderFrameSwatches();
      toast(`กรอบ: ${f.name}`);
    });
    box.appendChild(btn);
  }
}

/* ── "sent" confirmation after a whole batch finishes ─────────────── */
function showDone(ok, failed) {
  const banner = $('#doneBanner');
  banner.classList.toggle('warn', failed > 0);
  $('#doneTitle').textContent = failed
    ? ok > 0
      ? `ส่งแล้ว ${ok} ภาพ · ยังไม่ได้ส่ง ${failed} ภาพ`
      : `ยังไม่ได้ส่ง ${failed} ภาพ`
    : ok > 1
      ? `ส่งแล้ว ${ok} ภาพ`
      : 'ส่งภาพแล้ว';
  $('#doneSub').textContent = failed
    ? 'กด “ลองใหม่ทั้งหมด” ในคิว แล้วส่งซ้ำได้เลย'
    : 'ทุกคนในงานเห็นภาพแล้ว';
  banner.hidden = false;
  banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ─────────────────────── review before upload ─────────────────────── */
/**
 * Nothing is uploaded the moment a file is picked. Each file goes into
 * `state.stage` and is shown as a thumbnail the guest can open, delete, or
 * confirm. Only "อัปโหลด" moves the batch into the real queue.
 */
/**
 * Decide photo vs video from the FILE ITSELF, never from which button was tapped.
 * Some Android/OEM camera apps hand back a still image even when the input asked
 * for video (the picker opened in photo mode), and tagging it as a video made the
 * tile render without a poster — it looked like "the video button takes photos".
 */


/**
 * Can this browser actually decode the photo?
 *
 * A HEIC from an iPhone cannot be decoded by Chromium, and until now the tile was
 * added first and the reason appeared only after the guest pressed upload. Ask the
 * question at pick time instead, so a broken tile never reaches the review strip.
 */
async function photoUsable(file) {
  const isHeic = /hei[cf]/i.test(file.type || '') || /\.hei[cf]$/i.test(file.name || '');
  try {
    const bmp = await loadBitmap(file);
    if (bmp && typeof bmp.close === 'function') bmp.close();
    return true;
  } catch {
    if (!isHeic) return false;
    try {
      const jpeg = await convertHeic(file);
      const bmp = await loadBitmap(jpeg);
      if (bmp && typeof bmp.close === 'function') bmp.close();
      return true;
    } catch {
      return false;
    }
  }
}

async function addFiles(fileList, hint) {
  if (state.expired) return;
  if (state.uploadClosed) {
    toast('ปิดรับภาพแล้ว อัลบั้มยังเปิดให้ชมอยู่', 6000);
    return;
  }
  const files = [...(fileList || [])];
  if (!files.length) return;

  let added = 0;
  for (const file of files) {
    const type = String(file.type || '').toLowerCase();
    const extOk = /\.(jpe?g|png|gif|webp|heic|heif|avif|mp4|mov|webm)$/i.test(file.name || '');
    const media = type.startsWith('image/') || type.startsWith('video/');
    // a 0-byte file is never a photo; a text/pdf type is never a photo even when
    // the name says .jpg; octet-stream + a media extension is how some Android
    // pickers report a real photo, so that combination is allowed
    const junk = file.size === 0 || /^(text\/|application\/(pdf|json|zip|x-))/.test(type);
    if (junk || (!media && type !== 'application/octet-stream' && !extOk)) {
      toast(file.size === 0 ? 'ไฟล์นี้ว่างเปล่า เลือกไฟล์อื่นนะ' : 'ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ');
      continue;
    }
    const kind = kindOf(file, hint);
    const limit = kind === 'video' ? state.cfg.maxVideoMb : state.cfg.maxPhotoMb;

    if (hint === 'video' && kind === 'photo') {
      toast('ไฟล์นี้เป็นรูปภาพ ส่งเป็นรูปให้แล้ว');
    }

    if (file.size > limit * MB) {
      toast(`${file.name || 'ไฟล์'} ใหญ่เกิน ${limit} MB`);
      continue;
    }

    if (kind === 'photo' && !(await photoUsable(file))) {
      toast('รูปนี้เปิดไม่ได้ ให้ส่งเป็น JPEG แทน', 7000);
      continue;
    }

    const item = {
      id: makeId(),
      file,
      kind,
      guest: state.guest || 'Guest',
      tries: 0,
      status: 'stage',
      el: null,
      preview: URL.createObjectURL(file),
    };
    state.stage.push(item);
    renderStagedItem(item);
    added++;
  }

  if (!added) return;
  $('#doneBanner').hidden = true;
  const fsw = $('#frameSwatches');
  if (fsw && !fsw.childElementCount) renderFrameSwatches();
  updateReviewBar();
  $('#reviewWrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}


function renderStagedItem(item) {
  const li = document.createElement('li');
  li.className = 'rItem';
  li.dataset.id = item.id;

  if (item.kind === 'video') {
    const v = document.createElement('video');
    v.className = 'rThumb';
    v.muted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'metadata';
    v.src = `${item.preview}#t=0.1`;
    li.appendChild(v);
  } else {
    const img = document.createElement('img');
    img.className = 'rThumb';
    img.alt = '';
    img.src = item.preview;
    img.addEventListener('error', () => {
      img.remove();
      const ph = document.createElement('span');
      ph.className = 'rPh';
      ph.innerHTML = ICON.photo;
      li.appendChild(ph);
    });
    li.appendChild(img);
  }

  if (item.kind === 'video') {
    const k = document.createElement('span');
    k.className = 'rKind';
    k.innerHTML = ICON.play;
    li.appendChild(k);
  }

  const size = document.createElement('span');
  size.className = 'rSize';
  size.textContent = human(item.file.size);
  li.appendChild(size);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'rDel';
  del.setAttribute('aria-label', 'ลบไฟล์นี้');
  del.title = 'ลบ';
  del.textContent = '×';
  del.addEventListener('click', (e) => {
    e.stopPropagation();
    dropStaged(item.id);
  });
  li.appendChild(del);

  // tap the tile = full-size look at the local file (nothing is uploaded)
  li.addEventListener('click', () =>
    openLightbox({ url: item.preview, type: item.kind, guest: 'ตัวอย่างก่อนส่ง', id: item.id })
  );

  item.el = li;
  $('#reviewList').appendChild(li);
}

function dropStaged(id) {
  const i = state.stage.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [item] = state.stage.splice(i, 1);
  item.el?.remove();
  if (item.preview) URL.revokeObjectURL(item.preview);
  updateReviewBar();
}

function clearStaged() {
  const n = state.stage.length;
  if (!n) return;
  if (n > 1 && !confirm(`ลบทั้ง ${n} ไฟล์ที่รอส่ง?`)) return;
  for (const item of state.stage) {
    item.el?.remove();
    if (item.preview) URL.revokeObjectURL(item.preview);
  }
  state.stage = [];
  $('#reviewList').innerHTML = '';
  updateReviewBar();
  toast('ลบออกแล้ว');
}

function updateReviewBar() {
  const n = state.stage.length;
  const bytes = state.stage.reduce((s, i) => s + i.file.size, 0);
  $('#reviewCount').textContent = n ? `${n} ไฟล์ · ${human(bytes)}` : '…';
  $('#reviewSend').textContent = `อัปโหลด (${n})`;
  $('#reviewSend').disabled = n === 0;
  $('#reviewClear').hidden = n === 0;
  $('#reviewWrap').hidden = n === 0;
}

function sendStaged() {
  const batch = state.stage.splice(0);
  if (!batch.length) return;

  state.batchIds = new Set(batch.map((i) => i.id));
  $('#doneBanner').hidden = true;

  closeLightbox();
  $('#reviewList').innerHTML = '';
  updateReviewBar();
  $('#queueWrap').hidden = false;

  for (const item of batch) {
    item.status = 'wait';
    item.frame = state.frame;   // the frame the guest picked for this batch
    state.queue.push(item);
    renderQueueItem(item);
    if (item.preview) {
      URL.revokeObjectURL(item.preview);
      item.preview = null;
    }
  }

  toast(`กำลังส่ง ${batch.length} ไฟล์`);

  // iPhone clips are HEVC (.mov). Chromium cannot play hvc1 at all (measured:
  // canPlayType returns ""), so an Android guest would see a dead player. Say it
  // once, at send time, instead of letting the uploader assume everyone can watch.
  if (batch.some((i) => /quicktime|\.mov$/i.test(i.type || i.name || ''))) {
    setTimeout(() => toast('คลิปจาก iPhone (.mov) อาจเล่นไม่ได้บนมือถือ Android', 7000), 900);
  }

  pump();
}

/* ─────────────────────── in-page video recorder ─────────────────────── */

/**
 * `<input type="file" accept="video/*" capture>` is unreliable: on many Android
 * camera apps and inside iOS/WebView browsers it opens the STILL camera, so the
 * guest records nothing and the app receives a photo. Recording here with
 * getUserMedia + MediaRecorder gives the same behaviour on every device, and we
 * control the container (MP4/H.264 first, WebM only when nothing else exists)
 * so the clip plays back on the other phones in the album.
 */
const REC_MAX_MS = 60_000;
const REC_TYPES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=h264',
  'video/webm;codecs=vp8',
  'video/webm',
];

const rec = { stream: null, mr: null, chunks: [], startedAt: 0, timer: null, mime: '', ext: 'mp4' };

function bestRecMime() {
  if (!window.MediaRecorder) return '';
  for (const t of REC_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(t)) return t;
    } catch {}
  }
  return '';
}

function recSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

/**
 * Ask for the camera in the order that keeps a guest recording.
 *
 * Android 16 / One UI can refuse the combined camera+microphone request when the
 * microphone is blocked for the site, even though the camera is fine. A silent
 * clip is far better than no clip at the event, so the request is retried
 * without audio and then with the simplest constraints.
 */
async function requestCamera() {
  const attempts = [
    { video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true },
    { video: { facingMode: 'environment' }, audio: false },
    { video: true, audio: false },
  ];
  let last = null;
  for (let i = 0; i < attempts.length; i += 1) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(attempts[i]);
      return { stream, audio: Boolean(attempts[i].audio), attempt: i };
    } catch (e) {
      last = e;
      console.info('[rec] getUserMedia attempt', i, '->', e && e.name);
      // only an insecure context is hopeless; a camera+mic denial may mean the
      // microphone alone is blocked, and the audio:false retry then succeeds
      if (e && e.name === 'SecurityError') break;
    }
  }
  throw last;
}

function recorderFallbackText(err) {
  const name = (err && err.name) || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'เครื่องนี้ยังไม่อนุญาตให้เว็บใช้กล้อง อัดด้วยกล้องของเครื่องแทนได้เลย คลิปจะเข้าคิวเหมือนกัน';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'กล้องถูกแอปอื่นใช้งานอยู่ ปิดแอปนั้นแล้วลองใหม่ หรืออัดด้วยกล้องของเครื่องแทน';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'ไม่พบกล้องที่ใช้งานได้ อัดด้วยกล้องของเครื่องแทนได้เลย';
  }
  return 'เปิดกล้องในหน้านี้ไม่ได้ อัดด้วยกล้องของเครื่องแทนได้เลย';
}

function showRecorderFallback(err) {
  const box = $('#recFallback');
  const text = $('#recFallbackText');
  if (text) text.textContent = recorderFallbackText(err);
  if (box) box.hidden = false;
  const preview = $('#recPreview');
  if (preview) preview.hidden = true;
  $('#recToggle').hidden = true;
  $('#recHint').hidden = true;
  $('#recWrap').hidden = false;
  document.body.style.overflow = 'hidden';
}

function hideRecorderFallback() {
  const box = $('#recFallback');
  if (box) box.hidden = true;
  const preview = $('#recPreview');
  if (preview) preview.hidden = false;
  $('#recToggle').hidden = false;
  $('#recHint').hidden = false;
}

async function openRecorder() {
  if (state.expired) return;
  if (state.uploadClosed) {
    toast('ปิดรับภาพแล้ว อัลบั้มยังเปิดให้ชมอยู่', 6000);
    return;
  }

  if (!recSupported()) {
    toast('เครื่องนี้บันทึกวิดีโอในหน้านี้ไม่ได้ เปิดกล้องของเครื่องให้แทนนะ', 5000);
    $('#captureVideo').click();
    return;
  }

  hideRecorderFallback();
  try {
    const got = await requestCamera();
    rec.stream = got.stream;
    if (!got.audio) {
      toast('เครื่องนี้ให้ใช้กล้องแต่ไม่ให้ใช้ไมโครโฟน อัดเป็นคลิปไม่มีเสียงนะ', 6000);
    }
    // a WebM-only recorder produces a clip an iPhone cannot play back, and the
    // album is shared between both kinds of phone
    if (!bestRecMime().includes('mp4')) {
      setTimeout(
        () => toast('เครื่องนี้อัดได้เฉพาะ WebM ซึ่ง iPhone เล่นไม่ได้ · ใช้ “ใช้กล้องของเครื่อง” จะปลอดภัยกว่า', 9000),
        1500
      );
    }
  } catch (e) {
    console.info('[rec] camera unavailable:', e && e.name);
    showRecorderFallback(e);
    return;
  }

  const preview = $('#recPreview');
  preview.srcObject = rec.stream;
  preview.muted = true;
  preview.play().catch(() => {});
  $('#recTime').textContent = '00:00';
  $('#recHint').textContent = 'อัดได้สูงสุด 60 วินาที · เมื่อกดหยุด วิดีโอจะเข้าคิว “ตรวจก่อนส่ง”';
  $('#recToggle').textContent = 'เริ่มอัด';
  $('#recToggle').classList.add('primary');
  $('#recWrap').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeRecorder(stopStream = true) {
  clearInterval(rec.timer);
  rec.timer = null;

  if (rec.mr && rec.mr.state === 'recording') {
    try {
      rec.mr.stop();
    } catch {}
  }
  rec.mr = null;
  rec.chunks = [];

  if (stopStream && rec.stream) {
    rec.stream.getTracks().forEach((t) => t.stop());
    rec.stream = null;
  }
  const preview = $('#recPreview');
  if (preview) preview.srcObject = null;
  $('#recWrap').hidden = true;
  document.body.style.overflow = '';
}


function toggleRecording() {
  if (rec.mr && rec.mr.state === 'recording') {
    rec.mr.stop();
    return;
  }
  if (!rec.stream) return;

  rec.mime = bestRecMime();
  rec.ext = /mp4/i.test(rec.mime) ? 'mp4' : 'webm';
  rec.chunks = [];

  const opts = { videoBitsPerSecond: 2_500_000 };
  if (rec.mime) opts.mimeType = rec.mime;

  try {
    rec.mr = new MediaRecorder(rec.stream, opts);
  } catch {
    try {
      rec.mr = new MediaRecorder(rec.stream);
      rec.mime = rec.mr.mimeType || '';
      rec.ext = /mp4/i.test(rec.mime) ? 'mp4' : 'webm';
    } catch {
      toast('เครื่องนี้บันทึกวิดีโอไม่ได้ เลือกวิดีโอจากอัลบั้มในเครื่องแทนได้เลย');
      closeRecorder(true);
      return;
    }
  }

  rec.mr.ondataavailable = (e) => {
    if (e.data && e.data.size) rec.chunks.push(e.data);
  };

  rec.mr.onstop = () => {
    clearInterval(rec.timer);
    rec.timer = null;
    // MediaRecorder reports e.g. "video/mp4;codecs=avc1…"; keep only the media type
    // so the stored object is served as plain video/mp4 (parameters confuse players).
    const type = (rec.mime || 'video/webm').split(';')[0];
    const blob = new Blob(rec.chunks, { type });
    rec.chunks = [];
    closeRecorder(true);

    if (blob.size < 20_000) {
      toast('คลิปสั้นเกินไป ลองอัดใหม่');
      return;
    }
    const file = new File([blob], `clip-${makeId()}.${rec.ext}`, { type });
    const limitMb = state.cfg.maxVideoMb || 80;
    if (file.size > limitMb * MB) {
      toast(`คลิปนี้ยาวเกินไป อัดให้สั้นลงอีกนิดแล้วลองใหม่`);
      return;
    }
    addFiles([file], 'video');
    toast('อัดเสร็จแล้ว ตรวจก่อนกดอัปโหลด');
  };

  rec.mr.start(1000);
  rec.startedAt = Date.now();
  $('#recToggle').textContent = 'หยุดอัด';
  $('#recToggle').classList.remove('primary');
  $('#recHint').textContent = 'กำลังอัด… กด “หยุดอัด” เมื่อพอแล้ว';

  rec.timer = setInterval(() => {
    const ms = Date.now() - rec.startedAt;
    $('#recTime').textContent = fmtTime(ms);
    if (ms >= REC_MAX_MS && rec.mr && rec.mr.state === 'recording') {
      toast('ครบ 60 วินาทีแล้ว');
      rec.mr.stop();
    }
  }, 250);
}

/* ───────────────────────────── upload queue ───────────────────────────── */

/**
 * Object ids sort by key in R2, and R2 lists ascending — so a plain epoch put
 * the OLDEST photo on page 1. Inverting the timestamp makes the newest upload
 * the smallest key, i.e. the first thing a guest sees.
 */
const ID_MAX = 9_999_999_999_999;

function makeId() {
  const rand = Math.random().toString(16).slice(2, 8);
  return `${ID_MAX - Date.now()}-${rand}`;
}

function renderQueueItem(item) {
  const li = document.createElement('li');
  li.className = 'qItem';

  const thumb = document.createElement('img');
  thumb.className = 'qThumb';
  thumb.alt = '';
  if (/^image\//.test(item.file.type)) thumb.src = URL.createObjectURL(item.file);

  const mid = document.createElement('div');
  mid.className = 'qMid';
  const name = document.createElement('div');
  name.className = 'qName';
  name.textContent = item.file.name || (item.kind === 'video' ? 'วิดีโอ' : 'รูปภาพ');
  const st = document.createElement('div');
  st.className = 'qState';
  st.textContent = 'รอส่ง…';
  const bar = document.createElement('div');
  bar.className = 'progress';
  const fill = document.createElement('div');
  fill.className = 'progressFill';
  bar.appendChild(fill);
  mid.append(name, st, bar);

  const right = document.createElement('div');
  right.className = 'qPct';
  right.textContent = '';

  const kill = document.createElement('button');
  kill.type = 'button';
  kill.className = 'qDel';
  kill.setAttribute('aria-label', 'ลบออกจากคิว');
  kill.title = 'ลบออกจากคิว';
  kill.textContent = '×';
  kill.addEventListener('click', () => dropQueued(item));

  li.append(thumb, mid, right, kill);
  item.el = { li, st, fill, pct: right, thumb, kill };
  $('#queue').prepend(li);
}

/** Remove a queue row that has not started (or is already sent). */
function dropQueued(item) {
  if (item.status === 'busy') {
    toast('กำลังส่งอยู่ รอให้ไฟล์นี้เสร็จก่อน');
    return;
  }
  item.el?.kill?.setAttribute('disabled', '');
  state.queue = state.queue.filter((x) => x !== item);
  item.el?.li?.remove();
  if (!state.queue.length) $('#queueWrap').hidden = true;
  pump();
}

function pump() {
  while (state.active < MAX_PARALLEL) {
    const next = state.queue.find((i) => i.status === 'wait');
    if (!next) break;
    runUpload(next);
  }
  const failed = state.queue.some((i) => i.status === 'fail' && !i.permanent);
  $('#retryAll').hidden = !failed;
}

/* ─────────────────── durable queue (survives a closed tab) ─────────────────── */

/** Banner + tab title so a guest knows files are still waiting. */
async function updatePendingBanner() {
  const bar = $('#pendingBanner');
  if (!bar) return;
  // a permanently refused file is no longer waiting for anything
  const unsent = state.queue.filter(
    (i) => (i.status === 'wait' || i.status === 'fail') && !i.permanent
  ).length;
  let stored = { files: 0, bytes: 0 };
  try {
    stored = await queueStats();
  } catch {
    stored = { files: 0, bytes: 0 };
  }
  const files = Math.max(unsent, stored.files);

  if (!files) {
    bar.hidden = true;
    document.title = document.title.replace(/^\(\d+\)\s*/, '');
    return;
  }

  const mb = stored.bytes >= 50000 ? ` (${(stored.bytes / 1048576).toFixed(1)} MB)` : '';
  $('#pendingText').textContent = `มี ${files} ภาพรอส่ง${mb}`;
  bar.hidden = false;
  document.title = `(${files}) ภาพความทรงจำ`;
}

/** Re-add whatever was still queued when the tab was closed. */
async function restoreQueue() {
  let rows = [];
  try {
    rows = await queueList();
  } catch {
    return;
  }
  if (!rows.length) return;

  const now = Date.now();
  let restored = 0;
  for (const row of rows) {
    if (now - row.ts > 24 * 60 * 60 * 1000) {
      await queueRemove(row.id);
      continue;
    }
    if (state.queue.some((q) => q.id === row.id)) continue;
    const file = new File([row.blob], row.name || `${row.id}.jpg`, {
      type: row.type || 'image/jpeg',
    });
    const item = {
      id: row.id,
      file,
      guest: row.guest || state.guest || 'Guest',
      kind: row.kind || 'photo',
      frame: row.frame || '',
      status: 'wait',
      tries: 0,
      restored: true,
    };
    state.queue.push(item);
    renderQueueItem(item);
    restored += 1;
  }

  if (restored) {
    $('#queueWrap').hidden = false;
    toast(`กู้คืน ${restored} ไฟล์ที่ยังไม่ได้ส่ง`, 5000);
    pump();
  }
  updatePendingBanner();
}

function bindPendingBanner() {
  $('#pendingRetry')?.addEventListener('click', () => {
    for (const item of state.queue) {
      if (item.status === 'fail') {
        item.status = 'wait';
        item.tries = 0;
        setItemState(item, 'รอส่ง…', 0);
      }
    }
    pump();
    toast('กำลังลองส่งอีกครั้ง');
  });

  $('#pendingClear')?.addEventListener('click', async () => {
    if (!confirm('ลบไฟล์ที่ยังไม่ได้ส่งออกจากเครื่องนี้?')) return;
    await queueClear();
    state.queue = state.queue.filter((i) => i.status === 'done' || i.status === 'busy');
    $('#queue').innerHTML = '';
    for (const item of state.queue) renderQueueItem(item);
    updatePendingBanner();
  });

  // closing the tab with unsent files is the one action that loses them
  window.addEventListener('beforeunload', (e) => {
    const unsent = state.queue.some((i) => i.status === 'wait' || i.status === 'fail');
    if (!unsent) return;
    e.preventDefault();
    e.returnValue = '';
  });
}

async function runUpload(item) {
  state.active++;
  item.status = 'busy';
  if (item.el?.kill) item.el.kill.disabled = true;
  setItemState(item, 'กำลังเตรียม…', 0);

  try {
    const prepared =
      item.kind === 'video' ? await prepVideo(item.file) : await prepPhoto(item.file);

    // Persist BEFORE the network call: if the tab dies mid-upload the file is
    // still here on the next visit. Storing the original file means a restore
    // simply runs the same pipeline again.
    item.persisted = await queuePut({
      id: item.id,
      file: item.file,
      guest: item.guest,
      kind: item.kind,
      frame: item.frame,
    });
    if (!item.persisted) {
      console.warn('[queue] not persisted', {
        id: item.id,
        hasFile: Boolean(item.file),
        size: item.file && item.file.size,
      });
    }
    updatePendingBanner();

    setItemState(item, 'กำลังส่ง…', 0);
    await sendAll(item, prepared);

    item.status = 'done';
    rememberMyName(item.guest);
    setItemState(item, '✓ ส่งแล้ว', 1, 'ok');
    await queueRemove(item.id);
    updatePendingBanner();
    if (item.el?.thumb?.src) setTimeout(() => URL.revokeObjectURL(item.el.thumb.src), 5000);
  } catch (e) {
    const info = explainError(e);

    // a duplicate id means an earlier attempt already stored this photo
    if (info.duplicate) {
      item.status = 'done';
      setItemState(item, '✓ ส่งแล้ว', 1, 'ok');
      await queueRemove(item.id);
      updatePendingBanner();
      return;
    }

    item.tries = info.retry ? item.tries + 1 : 3;
    item.status = item.tries >= 3 ? 'fail' : 'wait';
    item.permanent = !info.retry;

    if (info.retry) {
      const exhausted = item.status === 'fail';
      // Say *why* on every attempt, not only after the third: "album full" and
      // "wifi dropped" lead to different decisions by the guest.
      setItemState(
        item,
        exhausted ? `✕ ${info.text} (เก็บไว้ในเครื่อง)` : `${info.text} · ลองใหม่ ${item.tries}/3`,
        0,
        exhausted ? 'bad' : ''
      );
      if (exhausted) toast(info.text, 8000);
      // keep it in IndexedDB: the next visit can finish the job
    } else {
      setItemState(item, `✕ ${info.text}${info.keep ? ' (เก็บไว้ในเครื่อง)' : ''}`, 0, 'bad');
      console.info('[album] reason=' + info.code);
      toast(info.text, 8000);
      // keep: a quota that resets cannot be fixed by "pick the file again", so the
      // file stays in IndexedDB and the manual retry button can send it later
      if (!info.keep) await queueRemove(item.id);
    }
    item.lastError = info;
    updatePendingBanner();
  } finally {
    state.active--;
    if (item.el?.kill) item.el.kill.disabled = false;
    pump();
    if (state.active === 0 && state.queue.every((i) => i.status !== 'wait' && i.status !== 'busy')) {
      const batch = state.queue.filter((i) => state.batchIds.has(i.id));
      const ok = batch.filter((i) => i.status === 'done').length;
      const failed = batch.filter((i) => i.status === 'fail').length;
      if (ok || failed) showDone(ok, failed);
      if (ok) {
        toast(`ส่งสำเร็จ ${ok} ไฟล์`);
        // Do not re-fetch the album unconditionally: the guest who just uploaded
        // is still on the shoot tab, and a fresh list + a page of thumbnails is
        // two requests he never looks at. Reload only when the album is on screen.
        resetAlbum();
        if (!$('#tab-album').hidden) loadMore().then(() => showMore());
      }
    }
  }
}

function setItemState(item, text, progress, cls = '') {
  if (!item.el) return;
  item.el.st.textContent = text;
  item.el.st.className = 'qState ' + cls;
  item.el.fill.style.width = `${Math.round(progress * 100)}%`;
  item.el.pct.textContent = progress > 0 && progress < 1 ? `${Math.round(progress * 100)}%` : '';
}

function retryFailed() {
  for (const item of state.queue) {
    if (item.status === 'fail') {
      item.status = 'wait';
      item.tries = 0;
      setItemState(item, 'รอส่ง…', 0);
    }
  }
  pump();
}

/* ───────────────────────────── network ───────────────────────────── */

function xhrPut(url, blob, type, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('content-type', type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / Math.max(1, e.total));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.status);
      else {
        let payload = {};
        try {
          payload = JSON.parse(xhr.responseText) || {};
        } catch {}
        const code = payload.error || 'HTTP ' + xhr.status;
        const err = new Error(code);
        err.status = xhr.status;
        err.code = code;
        // jsonRetry puts the wait in the body and in the header; keep whichever
        // arrived so the message can name the reset time.
        const wait = payload.retryAfter ?? xhr.getResponseHeader('retry-after');
        if (wait != null && wait !== '') err.retryAfter = wait;
        reject(err);
      }
    };
    xhr.onerror = () => {
      const err = new Error('network');
      err.code = 'network';
      reject(err);
    };
    xhr.ontimeout = () => {
      const err = new Error('timeout');
      err.code = 'timeout';
      reject(err);
    };
    xhr.timeout = 240000;
    xhr.send(blob);
  });
}

async function sendAll(item, prepared) {
  const base = (kind, ext) =>
    `/api/upload?${new URLSearchParams({
      e: state.code,
      id: item.id,
      kind,
      ext,
      name: item.guest,
      ...(item.frame ? { frame: item.frame } : {}),
    })}`;

  const steps = [];
  if (item.kind === 'video') {
    steps.push({ kind: 'video', ext: prepared.mainExt, blob: prepared.main, type: prepared.mainType, weight: 0.9 });
    if (prepared.poster) steps.push({ kind: 'poster', ext: 'jpg', blob: prepared.poster, type: 'image/jpeg', weight: 0.1 });
  } else {
    steps.push({ kind: 'photo', ext: prepared.mainExt, blob: prepared.main, type: prepared.mainType, weight: 0.85 });
    if (prepared.thumb) steps.push({ kind: 'thumb', ext: 'jpg', blob: prepared.thumb, type: 'image/jpeg', weight: 0.15 });
  }

  let doneWeight = 0;
  for (const step of steps) {
    await xhrPut(base(step.kind, step.ext), step.blob, step.type, (p) => {
      const overall = doneWeight + p * step.weight;
      setItemState(item, 'กำลังส่ง…', overall);
    });
    doneWeight += step.weight;
  }
}

initCard();

/* text size lives in lib/textsize.js; it is initialised below */
initTextSize();

// Cache Storage survives the browser evicting its HTTP cache, which is what
// makes a second visit free on iOS. Skipped inside LINE's in-app browser: it
// has a partial service-worker implementation, and a broken worker would be
// worse than no worker.
if ('serviceWorker' in navigator && !/\bLine\//i.test(navigator.userAgent)) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('sw_register_failed', e && e.name));
}

/**
 * Tell a guest who opened the link inside LINE or Messenger, before they tap the
 * camera. Those WebViews have no service worker and often no share sheet, so the
 * card and the download behave differently; the fix is to open the real browser.
 */
function initInAppNotice() {
  const box = $('#inAppNotice');
  if (!box) return;
  const ua = navigator.userAgent || '';
  const inApp = /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua);
  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem('inapp_notice') === 'closed';
  } catch {
    /* private mode */
  }
  if (!inApp || dismissed) return;

  box.hidden = false;
  $('#inAppClose')?.addEventListener('click', () => {
    box.hidden = true;
    try {
      sessionStorage.setItem('inapp_notice', 'closed');
    } catch {
      /* ignore */
    }
  });
  $('#inAppCopy')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      toast('คัดลอกลิงก์แล้ว เปิด Chrome หรือ Safari แล้ววางได้เลย', 6000);
    } catch {
      toast('คัดลอกไม่ได้ แตะ ⋯ แล้วเลือก “เปิดในเบราว์เซอร์”', 6000);
    }
  });
}

function setArt(img, primary, fallback) {
  if (!img) return;
  // a missing file falls back once, so a booth without artwork still renders
  img.onerror = () => {
    img.onerror = null;
    img.src = fallback;
  };
  img.src = primary;
}

/**
 * Apply one of the six booth skins. The skin is the booth the guest walks into;
 * the strip theme is the picture they take home. The cover artwork, the mark and
 * the divider all follow the booth, and each falls back when a file is absent.
 */
function applyBooth(skin) {
  document.documentElement.dataset.booth = skin;
  setArt(document.querySelector('.emblem'), `/art/booth/${skin}/mark.webp`, '/art/demo/mark.png');
  setArt(document.querySelector('.divider'), `/art/booth/${skin}/divider.webp`, '/art/demo/divider.png');
}

/**
 * The demo build lets a visitor walk through every booth. The picker only exists
 * when the deployment asks for it, so a real event never shows it.
 */
function mountBoothPicker(skins, host) {
  if (!host) return;
  const NAMES = {
    classic: 'ตู้ม่านคลาสสิก',
    instant: 'ตู้โพลารอยด์',
    darkroom: 'ตู้ดาร์กรูม',
    newsstand: 'ตู้หนังสือพิมพ์',
    khanmak: 'ตู้ขันหมาก',
    arcade: 'ตู้อาร์เคด',
  };
  host.innerHTML = '';
  for (const skin of skins) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'boothChip';
    b.dataset.skin = skin;
    b.textContent = NAMES[skin] || skin;
    b.setAttribute('aria-pressed', String(document.documentElement.dataset.booth === skin));
    b.addEventListener('click', () => {
      applyBooth(skin);
      try {
        sessionStorage.setItem('albumBooth', skin);
      } catch {
        /* private mode: the pick lasts only for this page */
      }
      for (const other of host.querySelectorAll('.boothChip')) {
        other.setAttribute('aria-pressed', String(other === b));
      }
    });
    host.appendChild(b);
  }
  host.hidden = false;
}

initInAppNotice();
boot();

