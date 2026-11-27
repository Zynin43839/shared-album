import {
  MB, TH_DAYS, TH_MONTHS, VIDEO_EXT_RE,
  shortDate, longDate, hashOf, kindOf, extOf, safeName, human, fmtTime, keyFromUrl,
} from '/util.js';
import {
  put as queuePut,
  remove as queueRemove,
  list as queueList,
  clear as queueClear,
  stats as queueStats,
} from '/queue.js';

const $ = (s) => document.querySelector(s);

// Anything that escapes a handler used to disappear. One stable code per event
// makes `wrangler tail` and Workers Logs searchable after a guest reports a problem.
window.addEventListener('error', (e) => {
  console.error('app_error', e.message, e.filename, e.lineno);
});
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  console.error('app_unhandled', (r && (r.message || r.code)) || String(r));
});

const state = {
  code: '',
  guest: '',
  cfg: { title: 'อัลบั้มงานอีเวนต์', maxPhotoMb: 12, maxVideoMb: 80, date: '', expiresAt: '' },
  items: [],
  byId: new Map(),
  cursor: null,
  page: 1,
  revealed: 0,
  onlyMine: false,
  query: '',          // album search: guest name typed by the guest
  loading: false,
  stage: [],
  batchIds: new Set(),
  frame: '',      // '' = อัตโนมัติ, otherwise 'v0'..'v6'
  lbFrame: '',    // frame chosen for a single-photo download ('' = none)
  lbItem: null,
  lbPreview: null,
  lbFrameCache: new Map(),   // `${itemId}|${frame}` -> rendered Blob, so a re-pick is instant
  queue: [],
  active: 0,
  expired: false,
  uploadClosed: false,   // UPLOAD_UNTIL has passed: viewing works, sending does not
  knownNames: [],        // guest names from one lightweight list call, for the duplicate check
  myNames: new Set(),    // names this device has already uploaded under
  namesLoading: null,
  namesLoaded: false,
  bundleOff: false,   // set after 2 bundle failures: fall back to one request per photo
  bundleFails: 0,
};

const MAX_PARALLEL = 3;
// photos shown per "page" in the album; the API page is buffered behind it
const PAGE_SIZE = 15;

/* ───────────────────────────── bootstrap ───────────────────────────── */

function q() {
  return state.code ? `?e=${encodeURIComponent(state.code)}` : '';
}

/* ---------------------------------------------------------------- names */

/**
 * The album sorts and groups by the name a guest types, so the name has to be
 * usable: a first name plus a surname. The surname may repeat — Thai surnames
 * do — but when two guests end up with the *same* first name the app offers a
 * one-tap label so the two can still be told apart in the album.
 */
const NAME_PREFIX = /^(นาย|นาง|นางสาว|นางสาว|น\.ส\.|ด\.ช\.|ด\.ญ\.|คุณ|พี่|น้อง|ป้า|ลุง|ตา|ยาย)\s*/i;

function normName(s) {
  return String(s || '')
    .replace(/[\u0E48-\u0E4B]/g, '') // tone marks people forget on a phone keyboard
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function nameParts(v) {
  const clean = normName(v).replace(NAME_PREFIX, '');
  return clean ? clean.split(' ').filter(Boolean) : [];
}

function firstNameOf(v) {
  return nameParts(v)[0] || '';
}

/** '' when the name is usable, otherwise the line shown under the field */
function nameIssue(v) {
  const raw = String(v).trim();
  if (!raw) return 'ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย';
  // a name is letters and spaces: tags, braces and slashes are never a name, and
  // a name made only of digits is a typo the guest wants to know about
  if (/[<>{}$\\|]/.test(raw)) return 'ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น';
  if (!/[\u0E00-\u0E7Fa-zA-Z]/.test(raw)) return 'ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน';
  // one name is a name: many guests give a nickname only, and demanding a
  // surname sent them looking for a word they do not use
  return '';
}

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

/** "ชื่อ นามสกุล" -> "ชื่อ น." -> "ชื่อ น. 2" …; the first label nobody uses */
function uniqueLabel(full, taken) {
  const parts = nameParts(full);
  const first = parts[0] || '';
  const surname = parts.slice(1).join(' ');
  const base = [first, surname].filter(Boolean).join(' ');
  const candidates = [];
  if (surname) candidates.push(`${first} ${surname[0]}.`);
  candidates.push(`${base} 2`);
  candidates.push(`${first} 2`);
  for (const c of candidates) {
    if (!taken.has(normName(c))) return c;
  }
  return `${first} ${Date.now() % 97}`;
}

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
    const last = localStorage.getItem('last_tab');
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

function setExpired() {
  state.expired = true;
  $('#eventSub').textContent = 'อัลบั้มนี้ปิดรับชมแล้ว';
  toast('อัลบั้มปิดรับชมแล้ว ขอบคุณที่ร่วมเป็นส่วนหนึ่งในวันสำคัญของเรา', 5000);
  lockActions();
}

/**
 * Freeze the shooting controls when uploading cannot work (expired album, wrong
 * link). Leaving them tappable is worse than hiding them: the guest picks a
 * photo, waits, and only then learns it will never be accepted.
 */
function lockActions() {
  const actions = document.querySelector('.actions');
  if (actions) actions.classList.add('isLocked');
  document.querySelectorAll('.btn input').forEach((i) => (i.disabled = true));
  const rec = document.getElementById('recBtn');
  if (rec) rec.disabled = true;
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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });
}

function switchTab(name, remember = true) {
  if (remember) {
    try {
      localStorage.setItem('last_tab', name);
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

let toastTimer;
function toast(msg, ms = 3200) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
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

/* ───────────────────────────── image / video prep ───────────────────────────── */


async function loadBitmap(file) {
  // NOTE: never pass resizeWidth here — Chrome treats it as a target width and
  // will UPSCALE a small source (a 1x1 became 2600px, which then re-encoded to a
  // 25 KB file instead of the original 160 bytes). Decode at native size; memory
  // for a 12 MP photo peaks around 48 MB, which phones handle fine.
  const tries = [{ imageOrientation: 'from-image' }, {}];
  for (const opt of tries) {
    try {
      return await createImageBitmap(file, opt);
    } catch {
      /* next */
    }
  }
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode_failed'));
    img.src = URL.createObjectURL(file);
  });
}

function drawScaled(src, maxEdge) {
  const w = src.width || src.videoWidth;
  const h = src.height || src.videoHeight;
  if (!w || !h) throw new Error('no_dimensions');
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toBlob(canvas, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/**
 * กติกา: <=3MB ปล่อยเดิม / 3-5MB -> 2048px q0.85 / >5MB -> 1600px q0.80
 */
/**
 * JPEG EXIF orientation (1-8), or 0 when the file carries no EXIF block.
 *
 * Only the first 256 KB are read: the EXIF block always sits before the scan
 * data, and a 12 MB photo does not need to be buffered to find it.
 */
async function jpegOrientation(file) {
  let view;
  try {
    view = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
  } catch {
    return 0;
  }
  if (view.byteLength < 8 || view.getUint16(0) !== 0xffd8) return 0;
  let off = 2;
  while (off + 4 < view.byteLength) {
    if (view.getUint8(off) !== 0xff) {
      off += 1;
      continue;
    }
    const marker = view.getUint8(off + 1);
    const size = view.getUint16(off + 2);
    if (marker === 0xda) break; // start of scan: no metadata after this
    if (marker === 0xe1 && off + 10 < view.byteLength && view.getUint32(off + 4) === 0x45786966) {
      const tiff = off + 10;
      const little = view.getUint16(tiff) === 0x4949;
      const ifd = tiff + view.getUint32(tiff + 4, little);
      if (ifd + 2 < view.byteLength) {
        const count = view.getUint16(ifd, little);
        for (let i = 0; i < count; i += 1) {
          const e = ifd + 2 + i * 12;
          if (e + 12 > view.byteLength) break;
          if (view.getUint16(e, little) === 0x0112) return view.getUint16(e + 8, little) || 1;
        }
      }
    }
    if (size < 2) break;
    off += 2 + size;
  }
  return 0;
}

/**
 * Remove EXIF (APP1) and comment segments from a JPEG, keeping every pixel.
 *
 * This is the only way to lose the GPS coordinates on a photo that does not need
 * re-encoding, without touching the image data (no quality loss, no re-encode
 * cost on a 12 MP file). ICC colour profiles (APP2) stay.
 */
async function stripJpegMeta(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const parts = [buf.subarray(0, 2)];
  let total = 2;
  let dropped = 0;
  let off = 2;
  while (off + 4 <= buf.length) {
    if (buf[off] !== 0xff || buf[off + 1] === 0xda) {
      parts.push(buf.subarray(off));
      total += buf.length - off;
      break;
    }
    const marker = buf[off + 1];
    const size = (buf[off + 2] << 8) | buf[off + 3];
    const end = off + 2 + size;
    if (size < 2 || end > buf.length) {
      parts.push(buf.subarray(off));
      total += buf.length - off;
      break;
    }
    if (marker === 0xe1 || marker === 0xfe) {
      dropped += 1;
    } else {
      parts.push(buf.subarray(off, end));
      total += end - off;
    }
    off = end;
  }
  if (!dropped) return file;
  const merged = new Uint8Array(total);
  let p = 0;
  for (const part of parts) {
    merged.set(part, p);
    p += part.length;
  }
  return new Blob([merged], { type: 'image/jpeg' });
}

/**
 * HEIC support for browsers that cannot decode it.
 *
 * iPhone photos are HEIC; Chrome/Android cannot read that container. `heic-to`
 * (LGPL-3.0) decodes it in the browser. The CSP build is used on purpose: the
 * default build evaluates a string as JavaScript, which our `script-src 'self'`
 * policy blocks (measured: "Evaluating a string as JavaScript violates ...").
 * The 3 MB module is imported **only** when a guest actually picks a HEIC.
 */
let heicModule = null;

async function convertHeic(file) {
  if (!heicModule) heicModule = import('/vendor/heic-to.js');
  const { heicTo } = await heicModule;
  const blob = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 });
  if (!blob || !blob.size) throw new Error('heic empty');
  const name = String(file.name || 'photo.heic').replace(/\.[^.]+$/, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg' });
}

async function prepPhoto(file) {
  const sizeMb = file.size / MB;
  const isHeic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '');
  const isJpeg = /jpe?g/i.test(file.type || '') || /\.jpe?g$/i.test(file.name || '');

  let src;
  let working = file;
  try {
    src = await loadBitmap(file);
  } catch {
    // The browser could not decode it. For HEIC that is the Android/Chrome case:
    // convert it here so every guest can see the photo, instead of refusing it
    // (an iPhone never reaches this branch — Safari decodes HEIC natively).
    if (isHeic) {
      try {
        working = await convertHeic(file);
        src = await loadBitmap(working);
      } catch {
        src = null;
      }
    }
    if (!src) {
      // Anything else (RAW, TIFF, PDF renamed .jpg) would only ever produce an
      // empty tile, so it is refused with a friendly message.
      const err = new Error(isHeic ? 'heic_unreadable' : 'bad_type');
      err.code = isHeic ? 'heic_unreadable' : 'bad_type';
      throw err;
    }
  }

  const longEdge = Math.max(src.width || 0, src.height || 0);
  const orientation = isJpeg ? await jpegOrientation(file) : 0;
  // A photo whose pixels are already upright can lose its metadata (that is
  // where the GPS coordinates live). One that relies on the orientation tag is
  // re-encoded instead, which bakes the rotation in and drops the metadata with
  // it, so neither path can leak the location.
  const tilted = orientation !== 0 && orientation !== 1;
  const needsWork = sizeMb > 3 || longEdge > 2048 || isHeic || tilted;

  let main = working;
  let mainType = working.type || 'image/jpeg';
  let mainExt = extOf(working);

  if (needsWork) {
    const target = sizeMb > 5 ? 1600 : 2048;
    let quality = sizeMb > 5 ? 0.8 : 0.85;
    const canvas = drawScaled(src, target);
    let blob = await toBlob(canvas, quality);
    for (let i = 0; i < 4 && blob && blob.size > 2 * MB && quality > 0.7; i++) {
      quality -= 0.05;
      blob = await toBlob(canvas, quality);
    }
    if (blob && blob.size > 0) {
      // Safety net: never ship a "compressed" file that is bigger than the
      // original (happens with tiny images, already-optimised JPEGs, or when
      // the source is smaller than our resize target).
      if (blob.size < file.size || isHeic) {
        main = blob;
        mainType = 'image/jpeg';
        mainExt = 'jpg';
      }
    }
  }

  // A JPEG that needs no resize still carries EXIF: drop it here so the album
  // never stores a guest's GPS position.
  if (!needsWork && isJpeg) {
    try {
      main = await stripJpegMeta(file);
      mainType = 'image/jpeg';
      mainExt = 'jpg';
    } catch {
      main = file;
    }
  }

  let thumb = null;
  try {    // 360 px keeps ~8 thumbnails inside the 620 KB bundle budget; at 480 px only
    // ~3 fit and the rest fell back to one request each
    thumb = await toBlob(drawScaled(src, 360), 0.62);
  } catch {
    thumb = null;
  }

  if (typeof src.close === 'function') {
    try {
      src.close();
    } catch {}
  }

  return { main, mainType, mainExt, thumb };
}

async function prepVideo(file) {
  // iPhone records .mov with HEVC. Chromium answers "" to
  // canPlayType('video/mp4; codecs="hvc1"') (measured), so an Android guest gets
  // a dead player. Refuse it with a message instead of uploading a clip half the
  // room cannot watch; ALLOW_MOV=1 turns this off for couples who want them.
  const isMov = /quicktime/i.test(file.type || '') || /\.mov$/i.test(file.name || '');
  if (isMov && !state.cfg.allowMov) {
    const err = new Error('hevc_clip');
    err.code = 'hevc_clip';
    throw err;
  }

  const ext = extOf(file) || 'mp4';
  let poster = null;
  try {
    poster = await grabPoster(file);
  } catch {
    poster = null;
  }
  return { main: file, mainType: file.type || 'video/mp4', mainExt: ext, poster };
}

function grabPoster(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    const fail = () => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      reject(new Error('poster_failed'));
    };
    const timer = setTimeout(fail, 8000);

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    video.onloadeddata = async () => {
      try {
        const t = Math.min(1, (video.duration || 2) / 3);
        await new Promise((res) => {
          video.onseeked = res;
          video.currentTime = t;
          setTimeout(res, 2000);
        });
        const blob = await toBlob(drawScaled(video, 480), 0.7);
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        resolve(blob);
      } catch {
        fail();
      }
    };
    video.onerror = fail;
  });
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

/* ───────────────────────────── gallery ───────────────────────────── */

/**
 * Bundled thumbnails — one request per page instead of one per photo.
 *
 * The Worker answers `GET /api/page?k=<keys>` with `multipart/mixed`: one JSON
 * index part, then one part per thumbnail carrying its `x-key`. The browser has
 * no native reader for that, so this splits the buffer back into blobs and
 * hands each tile a `blob:` URL.
 *
 * Anything unexpected (old deploy, proxy rewriting the body, a missing part)
 * throws, the caller counts the failure, and after two failures the gallery
 * silently returns to one request per photo — a bundle must never be able to
 * empty the album.
 */
const BUNDLE_MAX = 8; // matches the Worker cap
const CRLF2 = new Uint8Array([13, 10, 13, 10]);

function indexOfBytes(hay, needle, from) {
  const end = hay.length - needle.length;
  outer: for (let i = Math.max(0, from); i <= end; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (hay[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function splitParts(buf, boundary) {
  const mark = new TextEncoder().encode('--' + boundary);
  const cuts = [];
  let at = indexOfBytes(buf, mark, 0);
  while (at >= 0) {
    cuts.push(at);
    at = indexOfBytes(buf, mark, at + mark.length);
  }

  const parts = [];
  for (let n = 0; n < cuts.length - 1; n++) {
    const start = cuts[n] + mark.length;
    const end = cuts[n + 1];
    if (buf[start] === 45 && buf[start + 1] === 45) break; // closing "--"
    const hEnd = indexOfBytes(buf, CRLF2, start);
    if (hEnd < 0 || hEnd > end) continue;

    const head = new TextDecoder().decode(buf.subarray(start, hEnd));
    const key = /x-key:\s*([^\r\n]+)/i.exec(head);
    if (!key) continue;
    const type = /content-type:\s*([^\r\n]+)/i.exec(head);

    let bodyEnd = end;
    while (bodyEnd > hEnd + 4 && (buf[bodyEnd - 1] === 10 || buf[bodyEnd - 1] === 13)) bodyEnd--;

    parts.push({
      key: key[1].trim(),
      blob: new Blob([buf.subarray(hEnd + 4, bodyEnd)], {
        type: type ? type[1].trim() : 'image/jpeg',
      }),
    });
  }
  return parts;
}

/** Fetch the thumbnails for up to BUNDLE_MAX items in one request. */
async function bundleChunk(items) {
  const keys = [];
  for (const it of items) {
    if (it._src || it.type === 'video') continue;
    const k = keyFromUrl(it.thumb);
    if (k && !keys.includes(k)) keys.push(k);
  }
  if (keys.length < 2) return; // one image is not worth a round trip

  const url = '/api/page' + q() + '&k=' + encodeURIComponent(keys.join(','));
  const r = await fetch(url);
  if (!r.ok) throw new Error('bundle_' + r.status);

  const m = /boundary=([^;]+)/i.exec(r.headers.get('content-type') || '');
  if (!m) throw new Error('bundle_boundary');

  const parts = splitParts(new Uint8Array(await r.arrayBuffer()), m[1].replace(/"/g, '').trim());
  if (!parts.length) throw new Error('bundle_empty');

  const byKey = new Map(parts.map((p) => [p.key, p.blob]));
  for (const it of items) {
    const blob = byKey.get(keyFromUrl(it.thumb));
    if (blob) it._src = URL.createObjectURL(blob);
  }
}

async function bundleThumbs(items) {
  if (state.bundleOff || items.length < 2) return;

  // The Worker answers with as many thumbnails as its CPU byte budget allows,
  // which can be fewer than asked. Rather than drop the rest onto one request
  // each, ask again for whatever is still missing: 8 keys -> 5 back -> 3 keys
  // -> 3 back. Each pass sends less, so it finishes in one or two extra calls.
  let pending = items.filter((it) => !it._src && it.type !== 'video' && keyFromUrl(it.thumb));

  for (let pass = 0; pass < 4 && pending.length >= 2; pass++) {
    const before = pending.length;
    await bundleChunk(pending.slice(0, BUNDLE_MAX));
    pending = pending.filter((it) => !it._src);
    if (pending.length === before) break; // nothing came back: use plain requests
  }
}

/** Pagination: the album shows PAGE_SIZE photos at a time. The API page (≈60-96
 *  items) stays in `state.items` as a buffer, so clicking "ดูรูปถัดไป" costs no
 *  network until the buffer runs out — good for the request quota on event day. */
async function loadMore() {
  if (state.loading || state.expired) return;
  state.loading = true;

  try {
    const url = '/api/list' + q() + (state.cursor ? `&cursor=${encodeURIComponent(state.cursor)}` : '');
    const r = await fetch(url, { cache: 'no-store' });
    if (r.status === 410) return setExpired();
    if (r.status === 429) {
      toast('ตอนนี้มีคนใช้งานพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ', 5000);
      return;
    }
    if (!r.ok) throw new Error('list_failed');
    const data = await r.json();

    for (const item of data.items || []) {
      if (state.byId.has(item.id)) continue;
      state.byId.set(item.id, item);
      state.items.push(item);
    }

    state.cursor = data.cursor || null;
    if (state.cursor) state.page += 1;
  } catch {
    toast('โหลดอัลบั้มไม่สำเร็จ ลองอีกครั้ง');
  } finally {
    state.loading = false;
  }
}

/** Forget the rendered album so the next visit to the tab reloads it.
 *  Blob URLs are revoked here; without that every upload batch leaks a page of
 *  thumbnails into memory. */
function resetAlbum() {
  for (const it of state.items) if (it._src) URL.revokeObjectURL(it._src);
  state.items = [];
  state.revealed = 0;
  state.byId.clear();
  state.cursor = null;
  state.page = 1;
  $('#grid').innerHTML = '';
  $('#grid').classList.remove('simple');
  updateMoreBtn();
  updateAlbumMeta();
}

/** Render `count` more photos from the buffer, fetching a new API page if needed. */
/**
 * The album in the order the guest asked for. Sorting and filtering happen on
 * the buffer that is already in memory, so changing the view costs no requests
 * — the whole event cannot be sorted without pulling every page, which is
 * exactly the quota the bundle design was built to protect.
 */
function orderedItems() {
  // newest first, always: the API returns ids in reverse-time order and the
  // buffer keeps it, so a photo just uploaded is the first tile on screen
  let list = state.items.slice().sort((a, b) => b.ts - a.ts);
  if (state.onlyMine) {
    const me = normName(state.guest);
    list = list.filter((it) => me && normName(it.guest) === me);
  }
  const q = normName(state.query);
  if (q) list = list.filter((it) => normName(it.guest).includes(q));
  return list;
}

async function showMore(count = PAGE_SIZE) {
  if (state.expired) return;

  if (state.revealed >= orderedItems().length && state.cursor) {
    $('#moreBtn').disabled = true;
    $('#moreBtn').textContent = 'กำลังโหลด…';
    await loadMore();
    $('#moreBtn').disabled = false;
  }

  const list = orderedItems();
  const from = state.revealed;
  const to = Math.min(list.length, from + count);
  const slice = list.slice(from, to);

  // paint the frames first. A blank grid for the length of one bundle fetch
  // reads as "the album is empty", which is the worst thing a guest can think.
  for (let i = 0; i < slice.length; i += 1) renderTile(slice[i], from + i, true);
  state.revealed = to;
  $('#grid').classList.toggle('simple', to > 120);
  $('#albumCount').textContent = 'กำลังโหลดภาพ…';

  // one request for the whole batch of thumbnails (was one per photo)
  if (slice.length > 1) {
    try {
      await bundleThumbs(slice);
    } catch {
      state.bundleFails += 1;
      if (state.bundleFails >= 2) state.bundleOff = true;
    }
  }
  // the bundle has a per-request budget, so anything it left behind gets another
  // bundle instead of falling back to one request per photo (max two top-ups)
  for (let extra = 0; extra < 2; extra += 1) {
    const missing = slice.filter((it) => it.type !== 'video' && !it._src);
    if (!missing.length || state.bundleOff) break;
    const before = missing.length;
    try {
      await bundleThumbs(missing);
    } catch {
      state.bundleFails += 1;
      break;
    }
    if (slice.filter((it) => it.type !== 'video' && !it._src).length >= before) break;
  }
  for (const it of slice) hydrateTile(it);

  updateAlbumMeta();
}

/** Fill a tile from the bundled blob, falling back to its own URL if the bundle
 *  budget did not reach it. A blank frame is worse than one extra request. */
function hydrateTile(item) {
  const img = item._img;
  if (!img) return;
  const src = item._src || item.thumb || item.url;
  if (src && img.getAttribute('src') !== src) img.setAttribute('src', src);
}

/**
 * Search runs over the buffer that is already in memory, so a name that only
 * appears on page 4 used to look like "no photos at all". When the buffer has no
 * match but the album has more pages, pull a few pages before saying nothing was
 * found. Bounded, so a typo cannot drain the whole album (and the quota with it).
 */
async function applySearch(value) {
  state.query = value || '';
  rerenderAlbum();
  const showEmpty = () => {
    if (state.query && orderedItems().length === 0) {
      $('#albumEmpty')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };
  // one page of results means there is no cursor to page through, and the "not
  // found" line still has to be visible
  if (!state.query || orderedItems().length > 0 || !state.cursor) {
    showEmpty();
    return;
  }

  const btn = $('#albumSearchBtn');
  if (btn) btn.disabled = true;
  try {
    for (let i = 0; i < 4 && state.cursor && orderedItems().length === 0; i += 1) {
      const before = state.items.length;
      await loadMore();
      if (state.items.length === before) break;
    }
  } finally {
    if (btn) btn.disabled = false;
    rerenderAlbum();
    showEmpty();
  }
}

/** Re-draw the album after the sort or the filter changed, keeping the count. */
async function rerenderAlbum() {
  const list = orderedItems();
  // never shrink below one page: a search that matched 3 photos must not leave
  // only 3 on screen after the filter is cleared
  const want = Math.max(state.revealed, PAGE_SIZE);
  const keep = Math.min(want, list.length);
  $('#grid').innerHTML = '';
  state.revealed = 0;
  if (keep > 0) {
    try {
      await bundleThumbs(list.slice(0, keep));
    } catch {
      /* the tiles fall back to one request each */
    }
    for (let i = 0; i < keep; i += 1) renderTile(list[i], i);
    state.revealed = keep;
  }
  updateAlbumMeta();
}

function updateMoreBtn() {
  const list = orderedItems();
  const buffered = list.length - state.revealed;
  const left = buffered + (state.cursor && !state.onlyMine ? PAGE_SIZE : 0);
  const more = buffered > 0 || (!!state.cursor && !state.onlyMine);
  $('#moreBtn').hidden = !more;
  $('#moreBtn').textContent = more ? `ดูรูปถัดไป (${Math.min(PAGE_SIZE, left)})` : 'โหลดเพิ่ม';
  // an active search with no match must keep its "not found" card on screen,
  // even though the album itself does hold photos
  const filteredEmpty = Boolean(state.query) && state.revealed === 0 && state.items.length > 0;
  $('#albumEmpty').hidden = filteredEmpty ? false : state.items.length > 0 || !!state.cursor;
}

/** Guest names already in the album, offered as suggestions under the search box. */
function fillGuestNames() {
  const dl = $('#guestNames');
  if (!dl) return;
  const coll = new Intl.Collator('th', { sensitivity: 'base' });
  const names = [...new Set(state.items.map((it) => (it.guest || '').trim()).filter(Boolean))]
    .sort(coll.compare)
    .slice(0, 200);
  dl.innerHTML = names
    .map((n) => `<option value="${n.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"></option>`)
    .join('');
}

function updateAlbumMeta() {
  const list = orderedItems();
  const loaded = list.length;
  const shown = state.revealed;
  $('#pageTitle').textContent = state.onlyMine ? 'ภาพของฉัน' : 'ภาพความทรงจำ';

  const emptyP = $('#albumEmpty p');
  if (state.query && loaded === 0) {
    // a filter that matches nothing has to say so: a blank grid reads as loading
    $('#albumEmpty').hidden = false;
    if (emptyP) emptyP.textContent = `ไม่พบภาพของ “${state.query}” ลองพิมพ์ชื่อให้สั้นลง`;
    $('#albumCount').textContent = '0 รูป';
    updateMoreBtn();
    return;
  }

  if (!loaded) {
    if (emptyP) emptyP.textContent = 'ยังไม่มีภาพความทรงจำ ไปที่แท็บ “ถ่ายรูป” แล้วเริ่มได้เลย';
    // before the first photo the album really holds zero, so say zero instead of
    // leaving the loading ellipsis on screen forever
    $('#albumCount').textContent = state.loading ? '…' : '0 รูป';
    updateMoreBtn();
    return;
  }

  const total = loaded + (state.cursor && !state.onlyMine ? '+' : '');
  $('#albumCount').textContent =
    shown < loaded ? `แสดง ${shown} จาก ${total} รูป` : `${shown} รูป${state.cursor && !state.onlyMine ? ' · ยังมีต่อ' : ''}`;
  fillGuestNames();
  updateMoreBtn();

  // a search that matches nothing looked like an empty album: say so, and say
  // what to do next, instead of leaving a blank grid and a dash
  const empty = $('#albumEmpty p');
  if (state.query && loaded === 0) {
    $('#albumEmpty').hidden = false;
    if (empty) empty.textContent = `ไม่พบภาพของ “${state.query}” ลองพิมพ์ชื่อให้สั้นลง`;
    $('#albumCount').textContent = '0 รูป';
  } else if (empty) {
    empty.textContent = 'ยังไม่มีภาพความทรงจำ ไปที่แท็บ “ถ่ายรูป” แล้วเริ่มได้เลย';
  }
}

const TILT = [-1.2, 0.8, -0.6, 1.1, -0.9, 0.5];

const ICON = {
  photo:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m21 15.5-4.5-4.5L7 20.5"/></svg>',
  video:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="m15.5 11 5-3v8l-5-3"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  wreath:
    '<svg viewBox="0 0 120 120" aria-hidden="true">' +
    '<defs><path id="wleaf" d="M60 9c4.4 4.6 4.4 11.4 0 16-4.4-5.2-4.4-12 0-16z"/></defs>' +
    '<g fill="none" stroke="#637F4F" stroke-width="2.8" stroke-linejoin="round">' +
    [0, 36, 72, 108, 144, 180, 216, 252, 288, 324]
      .map((a) => `<use href="#wleaf" transform="rotate(${a} 60 60)"/>`)
      .join('') +
    '</g><g fill="#C0A062">' +
    [18, 54, 90, 126, 162, 198, 234, 270, 306, 342]
      .map((a) => `<circle cx="60" cy="17" r="1.7" transform="rotate(${a} 60 60)"/>`)
      .join('') +
    '</g></svg>',
};

/** Stable per-photo pseudo-random: the same id always gets the same frame and size,
 *  so the album never reshuffles when a page is added or the tab is reopened. */

function renderTile(item, idx, defer = false) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tile';
  btn.style.setProperty('--r', `${TILT[idx % TILT.length]}deg`);

  const h = hashOf(item.id);
  const r = h % 20;

  // frame: the guest's choice wins, otherwise a stable random frame. Only the
  // frames that still exist may be applied — an old upload can carry 'v6', which
  // was removed, and would otherwise fall back to the plain perforated tile.
  const picked = /^v[0-5]$/.test(item.frame || '') ? item.frame : `v${h % 6}`;
  btn.classList.add(picked);

  const img = document.createElement('img');
  img.loading = 'lazy';
  img.decoding = 'async';
  img.alt = '';
  // listen BEFORE the src is set: a cached thumbnail can fire `load` in the same
  // tick, and a missed event leaves the tile on the default 3:4 frame.
  // The arrow defers the lookup: `shape` is declared further down.
  img.addEventListener('load', () => shape());
  img.addEventListener('error', () => {
    shaped = true;
    if (!btn.style.getPropertyValue('--ar')) btn.style.setProperty('--ar', '3 / 4');
    img.remove();
    const ph = document.createElement('span');
    ph.className = 'ph';
    ph.innerHTML = item.type === 'video' ? ICON.video : ICON.photo;
    btn.appendChild(ph);
  });
  // leave src unset while deferred: an empty src fires an error event and the
  // error handler would remove the <img> before the thumbnail arrives
  if (!defer) img.src = item._src || item.thumb || item.url;
  item._img = img;
  btn.appendChild(img);

  /**
   * The frame takes the photo's real ratio (portrait 3:4, landscape 4:3, 16:9
   * screenshots, square crops — whatever it is), so the image fills the frame
   * with nothing cropped. Extreme panoramas are clamped so one photo cannot
   * turn into a sliver.
   */
  let shaped = false;
  const addPostmark = () => {
    const pm = document.createElement('span');
    pm.className = 'postmark';
    pm.innerHTML =
      ICON.wreath + `<span>${state.cfg.date ? shortDate(state.cfg.date) : '★'}</span>`;
    btn.appendChild(pm);
  };

  const shape = () => {
    if (shaped) return;
    const iw = img.naturalWidth || 0;
    const ih = img.naturalHeight || 0;
    if (!iw || !ih) return;
    shaped = true;

    const ar = iw / ih;
    const clamped = Math.min(2.2, Math.max(0.5, ar));
    btn.style.setProperty('--ar', clamped === ar ? `${iw} / ${ih}` : String(clamped));
    if (r < 3) addPostmark();
  };

  img.addEventListener('load', shape);
  if (img.complete) shape();

  if (item.guest) {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = item.guest;
    btn.appendChild(badge);
  }

  if (item.type === 'video') {
    const v = document.createElement('span');
    v.className = 'vbadge';
    v.innerHTML = ICON.play;
    btn.appendChild(v);
  }

  btn.addEventListener('click', () => openLightbox(item));

  $('#grid').appendChild(btn);
  item.el = btn;
}

/* ───────────────────────────── lightbox ───────────────────────────── */

function openLightbox(item) {
  const body = $('#lbBody');
  body.innerHTML = '';

  if (item.type === 'video') {
    const v = document.createElement('video');
    v.src = item.url;
    v.controls = true;
    v.playsInline = true;
    v.autoplay = true;
    v.setAttribute('playsinline', '');
    body.appendChild(v);
  } else {
    const img = document.createElement('img');
    img.src = item.url;
    img.alt = '';
    body.appendChild(img);
  }

  $('#lbMeta').textContent = item.guest || '';
  state.lbItem = item;
  state.lbFrame = '';
  state.lbPreview = null;
  state.lbImage = null;
  renderLbFrames();
  $('#lbNote').hidden = true;
  $('#lbDownload').textContent = item.type === 'video' ? 'ดาวน์โหลดวิดีโอ' : 'ดาวน์โหลดภาพนี้';
  $('#lbFrames').hidden = item.type === 'video';

  $('#lightbox').hidden = false;
  document.body.style.overflow = 'hidden';
}

/* ── single-image download, with an optional frame baked in ───────────
   The album grid shows frames with CSS only, so the ZIP always contains the
   untouched originals. A guest who wants a framed copy picks a frame here and
   the PNG is drawn on a canvas at full resolution. */

const LB_FRAMES = [
  { id: '', name: 'ไม่ใส่กรอบ' },
  { id: 'v0', name: 'ขอบปรุ' },
  { id: 'v1', name: 'ทองคู่' },
  { id: 'v2', name: 'มุมทอง' },
  { id: 'v3', name: 'โพลารอยด์' },
  { id: 'v4', name: 'ขอบสองชั้น' },
  { id: 'v5', name: 'มุมโค้ง' },
];

function renderLbFrames() {
  const box = $('#lbFrames');
  box.innerHTML = '';
  for (const f of LB_FRAMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(state.lbFrame === f.id));
    btn.setAttribute('aria-label', f.name);
    btn.title = f.name;

    const mini = document.createElement('span');
    mini.className = `tile ${f.id || 'none'}`;
    mini.setAttribute('aria-hidden', 'true');
    // every swatch previews the photo on the same white paper the download
    // uses, so the guest judges the frame, not a coloured placeholder
    if (f.id && state.lbItem && state.lbItem.type !== 'video' && state.lbItem.url) {
      mini.classList.add('hasPhoto');
      mini.style.backgroundImage = `url("${state.lbItem.url}")`;
    }
    btn.appendChild(mini);

    btn.addEventListener('click', () => {
      state.lbFrame = f.id;
      renderLbFrames();
      previewFrame();
    });
    box.appendChild(btn);
  }
}

/** Show the framed result in the lightbox itself, before any download happens. */
async function previewFrame() {
  const item = state.lbItem;
  const img = $('#lbBody img');
  if (!item || !img || item.type === 'video') return;

  const frameName = (id) => LB_FRAMES.find((f) => f.id === id)?.name || '';

  // Switching back to a frame that was already rendered must be instant: the
  // render costs a canvas draw plus a PNG encode, which is the slow part on a
  // phone, not the network.
  const key = state.lbFrame ? `${item.id}|${state.lbFrame}` : '';
  const cached = key ? state.lbFrameCache.get(key) : null;
  if (cached) {
    if (state.lbPreview) URL.revokeObjectURL(state.lbPreview);
    state.lbPreview = URL.createObjectURL(cached);
    img.src = state.lbPreview;
    img.classList.add('framed');
    $('#lbNote').hidden = false;
    $('#lbNote').textContent = `ตัวอย่างกรอบ: ${frameName(state.lbFrame)} · ไฟล์ที่จะได้เป็น PNG`;
    return;
  }

  if (state.lbPreview) {
    URL.revokeObjectURL(state.lbPreview);
    state.lbPreview = null;
  }

  if (!state.lbFrame) {
    img.src = item.url;
    img.classList.remove('framed');
    $('#lbNote').hidden = true;
    $('#lbDownload').textContent = 'ดาวน์โหลดภาพนี้';
    return;
  }

  $('#lbNote').hidden = false;
  $('#lbNote').textContent = 'กำลังใส่กรอบ…';
  $('#lbDownload').textContent = 'ดาวน์โหลดภาพนี้';

  try {
    // 1200 px is four times cheaper to encode than 1600 and still twice the
    // widest phone screen; the download keeps its own larger size.
    // Use whatever is already in memory: a guest who taps a frame before the
    // full-size photo finished downloading used to wait for that download to
    // complete (16.7 s on a congested 3G link). The grid thumbnail is always
    // there, so the preview appears at once and the download still uses the
    // original at 2048 px.
    const shown = $('#lbBody img');
    const fullReady = shown && shown.complete && shown.naturalWidth > 0;
    const src = fullReady ? item.url : (item.thumb || item.url);
    const blob = await framedBlob(src, state.lbFrame, 1200);
    if (state.lbFrameCache.size >= 4) {
      state.lbFrameCache.delete(state.lbFrameCache.keys().next().value);
    }
    state.lbFrameCache.set(key, blob);
    state.lbPreview = URL.createObjectURL(blob);
    img.src = state.lbPreview;
    // the PNG carries its own paper margin and punched-through perforation:
    // drop the viewer's white padding so nothing hides the holes
    img.classList.add('framed');
    $('#lbNote').textContent = `ตัวอย่างกรอบ: ${frameName(state.lbFrame)} · ไฟล์ที่จะได้เป็น PNG`;
  } catch {
    $('#lbNote').textContent = 'แสดงตัวอย่างไม่ได้ แต่ดาวน์โหลดยังใช้ได้';
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image_load_failed'));
    img.src = url;
  });
}

function drawFrame(ctx, paper, pad, frame, opts = {}) {
  const { x, y, w, h } = paper;
  const gold = '#c0a062';
  const blush = '#efc7c8';
  const blushDeep = '#e6acaa';
  const coral = '#c0554c';

  if (frame === 'v1') {
    // both rules sit inside the paper edge: no white band outside the frame
    const lw = Math.max(2, pad * 0.09);
    ctx.strokeStyle = gold;
    ctx.lineWidth = lw;
    ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);

    const i2 = pad * 0.55;
    ctx.strokeStyle = '#e8ded1';
    ctx.lineWidth = Math.max(1, pad * 0.04);
    ctx.strokeRect(x + i2, y + i2, w - i2 * 2, h - i2 * 2);
  }

  if (frame === 'v2') {
    const len = pad * 1.2;
    const lw = Math.max(2, pad * 0.08);
    const inset = lw / 2 + 1;
    ctx.strokeStyle = gold;
    ctx.lineWidth = lw;
    ctx.lineCap = 'square';
    const L = [
      [x + inset, y + inset, 1, 1],
      [x + w - inset, y + inset, -1, 1],
      [x + inset, y + h - inset, 1, -1],
      [x + w - inset, y + h - inset, -1, -1],
    ];
    for (const [px, py, dx, dy] of L) {
      ctx.beginPath();
      ctx.moveTo(px + dx * len, py);
      ctx.lineTo(px, py);
      ctx.lineTo(px, py + dy * len);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  if (frame === 'v3') {
    // polaroid: the deep bottom margin is made by framedBlob; nothing is drawn
    // here on purpose, a clean print reads better than a caption rule
  }

  if (frame === 'v4') {
    // two soft rules: blush outside, gold inside — reads as a wedding card
    const lw = Math.max(2, pad * 0.07);
    ctx.strokeStyle = '#e3bcb9';
    ctx.lineWidth = lw;
    ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);

    const i2 = pad * 0.42;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(1, pad * 0.035);
    ctx.strokeRect(x + i2, y + i2, w - i2 * 2, h - i2 * 2);
  }

  if (frame === 'v5') {
    const lw = Math.max(2, pad * 0.08);
    const r = Math.min(w, h) * 0.05;
    ctx.strokeStyle = gold;
    ctx.lineWidth = lw;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x + lw / 2, y + lw / 2, w - lw, h - lw, r);
    } else {
      ctx.rect(x + lw / 2, y + lw / 2, w - lw, h - lw);
    }
    ctx.stroke();
  }
}

async function framedBlob(url, frame, maxSide = 0) {
  const img = await loadImage(url);
  const scale = maxSide && Math.max(img.naturalWidth, img.naturalHeight) > maxSide
    ? maxSide / Math.max(img.naturalWidth, img.naturalHeight)
    : 1;
  const srcW = Math.round(img.naturalWidth * scale);
  const srcH = Math.round(img.naturalHeight * scale);
  // Margin from the geometric mean, not the short side: a 9:19.5 phone screenshot
  // would otherwise get a hairline border (2% of its height) and look like the
  // photo spills over the frame.
  const pad = Math.max(16, Math.round(Math.sqrt(srcW * srcH) * 0.065));

  // The perforation holes sit ON the paper edge, so the canvas needs an extra
  // margin as wide as a hole; otherwise every hole is sliced in half by the
  // canvas border and the frame looks chopped off.
  const holeR = frame === 'v0' ? Math.max(3, Math.round(pad * 0.45)) : 0;
  const margin = holeR;
  // A polaroid needs a deep bottom margin: that is where the paper stops looking
  // like a photo and starts looking like a print.
  const padBottom = frame === 'v3' ? Math.round(pad * 2.4) : pad;

  const paper = { x: margin, y: margin, w: srcW + pad * 2, h: srcH + pad + padBottom };
  const w = paper.w + margin * 2;
  const h = paper.h + margin * 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(paper.x, paper.y, paper.w, paper.h);
  ctx.drawImage(img, paper.x + pad, paper.y + pad, srcW, srcH);

  drawFrame(ctx, paper, pad, frame, {
    srcW,
    srcH,
    padBottom,
    photoBottom: paper.y + pad + srcH,
  });

  if (frame === 'v0') {
    const step = holeR * 2.6;
    ctx.globalCompositeOperation = 'destination-out';
    for (let cx = paper.x + step / 2; cx < paper.x + paper.w; cx += step) {
      for (const cy of [paper.y, paper.y + paper.h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let cy = paper.y + step / 2; cy < paper.y + paper.h; cy += step) {
      for (const cx of [paper.x, paper.x + paper.w]) {
        ctx.beginPath();
        ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // On iOS the only path that reliably reaches Photos is the native share sheet.
  // `download` is ignored there, and a blob URL in a new tab is often blocked.
  if (ios && navigator.canShare) {
    try {
      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        navigator
          .share({ files: [file] })
          .then(() => toast('เลือก “บันทึกไปยังรูปภาพ” ในเมนูที่เปิดขึ้น', 8000))
          .catch(() => {
            window.open(url, '_blank');
            toast('กดค้างที่ภาพ แล้วเลือก “บันทึกไปยังรูปภาพ”', 8000);
          });
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        return;
      }
    } catch {
      /* fall through to the anchor path */
    }
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  try {
    a.click();
  } catch {
    /* some in-app browsers refuse the click */
  }
  a.remove();

  if (ios) {
    const w = window.open(url, '_blank');
    toast(
      w ? 'กดค้างที่ภาพ แล้วเลือก “บันทึกไปยังรูปภาพ”'
        : 'เบราว์เซอร์นี้บล็อกการดาวน์โหลด ให้กดค้างที่ภาพแล้วเลือกบันทึก',
      8000
    );
  }

  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function downloadFramed() {
  const item = state.lbItem;
  if (!item) return;

  const base = `${safeName(item.guest)}-${item.id}`;

  if (item.type === 'video') {
    const a = document.createElement('a');
    a.href = item.url;
    a.download = `${base}.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  if (!state.lbFrame) {
    saveBlob(await (await fetch(item.url)).blob(), `${base}.jpg`);
    toast('ดาวน์โหลดภาพต้นฉบับแล้ว');
    return;
  }

  toast('กำลังใส่กรอบ…');
  try {
    // 2048 px on the long side: a 12 MP phone photo took seconds to compose and
    // PNG-encode at full size. This is the same cap the upload path uses.
    const blob = await framedBlob(item.url, state.lbFrame, 2048);
    saveBlob(blob, `${base}-${state.lbFrame}.png`);
    toast('ดาวน์โหลดภาพพร้อมกรอบแล้ว');
  } catch {
    toast('ใส่กรอบไม่สำเร็จ ดาวน์โหลดต้นฉบับแทน');
    saveBlob(await (await fetch(item.url)).blob(), `${base}.jpg`);
  }
}

function closeLightbox() {
  const body = $('#lbBody');
  const vid = body.querySelector('video');
  if (vid) vid.pause();
  body.innerHTML = '';
  if (state.lbPreview) {
    URL.revokeObjectURL(state.lbPreview);
    state.lbPreview = null;
  }
  state.lbItem = null;
  $('#lightbox').hidden = true;
  document.body.style.overflow = '';
}

/* ───────────────────────────── ZIP export ───────────────────────────── */

/**
 * Walk every album page, so "ดาวน์โหลดทั้งหมด" means the whole album and not
 * only the pages the guest happened to scroll to (the old behaviour silently
 * produced an incomplete archive).
 */
async function allAlbumItems(onProgress) {
  const out = [];
  const seen = new Set();
  let cursor = null;

  for (let page = 0; page < 400; page++) {
    const url = '/api/list' + q() + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '');
    const r = await fetch(url, { cache: 'no-store' });
    if (r.status === 410) {
      setExpired();
      break;
    }
    if (!r.ok) break;
    const data = await r.json();
    for (const it of data.items || []) {
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      out.push(it);
    }
    if (onProgress) onProgress(out.length);
    cursor = data.cursor;
    if (!cursor) break;
  }
  return out;
}

/* ───────────────── thank-you cards (six frames, six blessings) ───────────────── */

const CARD_W = 1240;
const CARD_H = 1748;
const CARD_SRC = 'art/cards/';

/** The ornament sits in this band on every design except the tall antique one. */
const CARD_ART = { y: 250, h: 1180 };

/**
 * Six frames. The ornament is public-domain artwork (Openclipart) recoloured to
 * the card palette; the picture area is measured from the ornament itself,
 * because some enclose a heart or a circle while two have gaps in their strokes.
 */
const CARD_FRAMES = [
  { id: 'f1', name: 'กรอบแบบที่ 1', file: 'f-270320.svg', layout: 'block' },
  { id: 'f2', name: 'กรอบแบบที่ 2', file: 'f-338587.svg', layout: 'full' },
  { id: 'f3', name: 'กรอบแบบที่ 3', file: 'f-294123.svg', layout: 'block' },
  { id: 'f4', name: 'กรอบแบบที่ 4', file: 'f-270346.svg', layout: 'block' },
  { id: 'f5', name: 'กรอบแบบที่ 5', file: 'f-263333.svg', layout: 'block' },
  { id: 'f6', name: 'กรอบแบบที่ 6', file: 'f-294104.svg', layout: 'block' },
];

/**
 * The six blessings are written by the couple. A guest picks one; there is no
 * field to type in, because the words on the card belong to the hosts.
 */
const CARD_MESSAGE = {
  th: 'ขอบคุณสำหรับทุกช่วงเวลาดี ๆ\nที่เราได้สร้างร่วมกัน',
  en: 'Thank you for the moments\nwe made together.',
};

const CARD_PAPER = '#f7f8fa';
const CARD_INK = '#1f2a33';
const CARD_SOFT = '#54636f';

const card = { frame: 'f1', lang: 'th', assets: {}, geo: {}, drawn: false };

function cardFrame(id) {
  return CARD_FRAMES.find((f) => f.id === id) || CARD_FRAMES[0];
}

/** The card carries one message now; the couple writes it, the guest only picks a language. */
function cardMessage() {
  return CARD_MESSAGE;
}

function cardImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** Load an ornament or the couple once, and keep the decoded image. */
function cardAsset(name) {
  if (!card.assets[name]) card.assets[name] = cardImage(CARD_SRC + name);
  return card.assets[name];
}

/** cover-fit with a vertical bias, so faces stay clear of a shaped lower edge */
function drawPhoto(ctx, img, x, y, w, h, anchor = 0.16) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * anchor, dw, dh);
  ctx.restore();
}

/**
 * Where may the photograph go inside this ornament?
 *
 * Two shapes of ornament exist and they need different answers:
 *   • closed (heart, circle, scalloped square): the transparent middle is one
 *     region and the photo is clipped to its exact outline
 *   • open (a border with gaps, a flourish): the transparent area leaks out to
 *     the edge of the artwork, so the answer is the largest empty rectangle
 *     that crosses no stroke. Without this the photo covered the whole card and
 *     the picture looked like it sat outside its own frame.
 *
 * Coordinates are in the S×S measurement space, normalised by S.
 */
function measureFrame(img, S) {
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, S, S);
  const data = ctx.getImageData(0, 0, S, S).data;
  const clear = (i) => data[i * 4 + 3] <= 12;
  const centre = (S >> 1) * S + (S >> 1);
  if (!clear(centre)) return { hole: null, plate: null };

  const mask = new Uint8Array(S * S);
  const stack = [centre];
  mask[centre] = 1;
  let area = 0;
  let minX = S;
  let maxX = 0;
  let minY = S;
  let maxY = 0;
  while (stack.length) {
    const p = stack.pop();
    const x = p % S;
    const y = (p / S) | 0;
    area += 1;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x > 0 && !mask[p - 1] && clear(p - 1)) { mask[p - 1] = 1; stack.push(p - 1); }
    if (x < S - 1 && !mask[p + 1] && clear(p + 1)) { mask[p + 1] = 1; stack.push(p + 1); }
    if (y > 0 && !mask[p - S] && clear(p - S)) { mask[p - S] = 1; stack.push(p - S); }
    if (y < S - 1 && !mask[p + S] && clear(p + S)) { mask[p + S] = 1; stack.push(p + S); }
  }

  let escaped = false;
  for (let i = 0; i < S && !escaped; i += 1) {
    if (mask[i] || mask[(S - 1) * S + i] || mask[i * S] || mask[i * S + S - 1]) escaped = true;
  }

  if (!escaped && area / (S * S) > 0.02) {
    const mc = document.createElement('canvas');
    mc.width = S;
    mc.height = S;
    const mctx = mc.getContext('2d');
    const md = mctx.createImageData(S, S);
    for (let i = 0; i < S * S; i += 1) {
      if (mask[i]) {
        md.data[i * 4] = 255;
        md.data[i * 4 + 1] = 255;
        md.data[i * 4 + 2] = 255;
        md.data[i * 4 + 3] = 255;
      }
    }
    mctx.putImageData(md, 0, 0);
    return {
      hole: { canvas: mc, bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } },
      plate: null,
    };
  }

  // open ornament: largest empty rectangle containing the centre
  const heights = new Int32Array(S);
  const cx = S >> 1;
  const cy = S >> 1;
  const hist = [];
  let best = null;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      heights[x] = clear(y * S + x) ? heights[x] + 1 : 0;
    }
    hist.length = 0;
    for (let x = 0; x <= S; x += 1) {
      const hh0 = x === S ? 0 : heights[x];
      while (hist.length && heights[hist[hist.length - 1]] > hh0) {
        const top = hist.pop();
        const hh = heights[top];
        const left = hist.length ? hist[hist.length - 1] + 1 : 0;
        const right = x - 1;
        if (hh > 0 && left <= cx && cx <= right && y - hh + 1 <= cy && cy <= y) {
          const cand = { x: left, y: y - hh + 1, w: right - left + 1, h: hh };
          if (!best || cand.w * cand.h > best.w * best.h) best = cand;
        }
      }
      hist.push(x);
    }
  }
  const usable = best && best.w > S * 0.4 && best.h > S * 0.4 ? best : null;
  return { hole: null, plate: usable };
}

/** Split text into lines that fit, breaking Thai between words, not glyphs. */
function wordsOf(chunk) {
  const seg =
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter('th', { granularity: 'word' })
      : null;
  if (!seg) return [...chunk];
  return [...seg.segment(chunk)].map((s) => s.segment).filter((s) => s.trim());
}

function splitLines(ctx, text, maxWidth) {
  const lines = [];

  // an explicit newline is a designed break (a two-sentence blessing keeps its
  // own rhythm); width wrapping only decides inside each of those segments
  for (const para of String(text).split('\n')) {
    const chunks = para.split(/\s+/).filter(Boolean);
    let line = '';

    const flush = () => {
      const t = line.trim();
      if (t) lines.push(t);
      line = '';
    };

    for (const chunk of chunks) {
      const joiner = line ? ' ' : '';
      if (ctx.measureText(line + joiner + chunk).width <= maxWidth) {
        line += joiner + chunk;
        continue;
      }
      if (line) flush();
      if (ctx.measureText(chunk).width <= maxWidth) {
        line = chunk;
        continue;
      }
      // Thai has no spaces between words, so a long run is broken at word
      // boundaries — a glyph-level break would cut a syllable in half
      for (const word of wordsOf(chunk)) {
        if (ctx.measureText(line + word).width > maxWidth && line) flush();
        line += word;
      }
    }
    flush();
  }

  return lines.length ? lines : [''];
}

/**
 * Paint one card in the 1240×1748 space. The caller scales, so the thumbnail,
 * the preview and the downloaded PNG all come from this one function.
 */
function paintCard(ctx, tpl, opts = {}) {
  const W = CARD_W;
  const H = CARD_H;
  const full = tpl.layout === 'full';
  const artY = full ? 0 : CARD_ART.y;
  const artH = full ? H : CARD_ART.h;
  const img = opts.img || null;
  const frame = opts.frame || null;
  const names = (state.cfg && state.cfg.names) || 'Thank you';
  const dateText = state.cfg && state.cfg.date ? longDate(state.cfg.date) : '';
  const blessing = opts.blessing || cardMessage();
  const msg = opts.msg || (card.lang === 'en' ? blessing.en : blessing.th);
  const who = opts.who !== undefined ? opts.who : ($('#cardName')?.value || '').trim();
  const mockup = opts.mockup === true;

  const MSG_FAMILY = '"IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
  const MSG_BOX = W - 300;
  const LINE_H = 62;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = CARD_PAPER;
  ctx.fillRect(0, 0, W, H);

  // Fit the message to the design's two lines. Safari can fall back to a wider
  // Thai face when Sarabun has not been loaded into the canvas yet; at a fixed
  // 48px that made a line wrap into four lines and the block drift off centre.
  let msgSize = 48;
  let msgLines = mockup ? [''] : [''];
  if (!mockup) {
    for (; msgSize >= 36; msgSize -= 2) {
      ctx.font = `400 ${msgSize}px ${MSG_FAMILY}`;
      msgLines = splitLines(ctx, msg, MSG_BOX);
      if (msgLines.length <= 2) break;
    }
  }
  const MSG_FONT = `400 ${msgSize}px ${MSG_FAMILY}`;
  const msgTop = full ? 408 : artY + artH + 96 - ((msgLines.length - 1) * LINE_H) / 2;

  // ── the picture ──
  if (img) {
    if (full) {
      const blockBottom = mockup ? 468 : msgTop + (msgLines.length - 1) * LINE_H + (who ? 62 : 0);
      const by = Math.max(468, blockBottom + 40);
      const bh = 1210 - by;
      const bw = 790;
      const bx = (W - bw) / 2;
      ctx.save();
      ctx.fillStyle = CARD_PAPER;
      ctx.shadowColor = 'rgba(63,82,51,0.20)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 10;
      ctx.fillRect(bx - 14, by - 14, bw + 28, bh + 28);
      ctx.restore();
      drawPhoto(ctx, img, bx, by, bw, bh, 0.12);
    } else if (opts.geo) {
      const area = opts.geo.hole ? opts.geo.hole.bbox : opts.geo.plate;
      if (area) {
        const S = opts.S;
        const bx = (area.x / S) * W;
        // the ornament is drawn at artY, and the measured area belongs to the
        // ornament's own space — so the picture carries the same offset
        const by = artY + (area.y / S) * artH;
        const bw = (area.w / S) * W;
        const bh = (area.h / S) * artH;
        if (opts.geo.hole) {
          const sc = document.createElement('canvas');
          sc.width = Math.max(1, Math.round(bw));
          sc.height = Math.max(1, Math.round(bh));
          const sctx = sc.getContext('2d');
          // anchor near the top: a portrait photo in a square opening crops
          // vertically, and the faces sit in the upper third
          drawPhoto(sctx, img, 0, 0, sc.width, sc.height, 0.03);
          sctx.globalCompositeOperation = 'destination-in';
          const hb = opts.geo.hole.bbox;
          sctx.drawImage(opts.geo.hole.canvas, hb.x, hb.y, hb.w, hb.h, 0, 0, sc.width, sc.height);
          ctx.drawImage(sc, bx, by);
        } else {
          drawPhoto(ctx, img, bx, by, bw, bh, 0.16);
        }
      }
    }
  }

  // ── the ornament always sits on top, so it can overlap the picture ──
  if (frame) ctx.drawImage(frame, 0, artY, W, artH);

  // ── the couple's names + the event date ──
  const thai = /[\u0E00-\u0E7F]/.test(names);
  const titleY = full ? 252 : 130;
  ctx.fillStyle = CARD_INK;
  ctx.font = thai
    ? '600 68px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif'
    : '600 78px "Fraunces", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(names, W / 2, titleY);
  ctx.fillStyle = CARD_SOFT;
  ctx.font = '400 35px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(dateText, W / 2, titleY + 62);

  if (!mockup) {
    // ── the chosen blessing ──
    ctx.fillStyle = CARD_INK;
    ctx.font = MSG_FONT;
    // Safari can leave the context's text state altered after drawing the SVG
    // ornament, so alignment is set at the draw site, not once at the top
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    msgLines.forEach((line, i) => ctx.fillText(line, W / 2, msgTop + i * LINE_H));

    if (who) {
      const lastBaseline = msgTop + (msgLines.length - 1) * LINE_H;
      // the name is introduced by a thanking connective, so the card addresses
      // that guest instead of ending with a bare dash
      const lead = card.lang === 'en' ? 'Thank you, ' : 'ขอบคุณ ';
      ctx.fillStyle = CARD_SOFT;
      ctx.font = '600 38px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${lead}${who}`, W / 2, lastBaseline + 62);
    }
  }

  ctx.restore();
}

/**
 * Canvas text does not wait for a webfont the way DOM text does.
 *
 * On Safari the first paint could land before Sarabun was available for canvas,
 * so the message was measured in a wider fallback face: the line count changed and
 * the block no longer sat where the design put it. Load the faces first, and
 * repaint once more after any font finishes loading.
 */
async function ensureCardFonts() {
  try {
    await Promise.all([
      document.fonts.load('400 48px "Sarabun"'),
      document.fonts.load('600 68px "Sarabun"'),
      document.fonts.load('400 35px "Sarabun"'),
      document.fonts.load('600 38px "Sarabun"'),
    ]);
  } catch {
    /* a blocked font host must not stop the card */
  }
}

async function drawCard() {
  const cv = $('#cardCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const tpl = cardFrame(card.frame);
  const S = 900;
  await ensureCardFonts();
  try {
    const [frame, couple] = await Promise.all([cardAsset(tpl.file), cardAsset('couple-2.webp')]);
    if (!card.geo[`${tpl.id}@${S}`]) card.geo[`${tpl.id}@${S}`] = measureFrame(frame, S);
    paintCard(ctx, tpl, { frame, geo: card.geo[`${tpl.id}@${S}`], S, img: couple });
  } catch {
    paintCard(ctx, tpl, {});
  }
  card.drawn = true;
}

/** A thumbnail of one frame for the picker, drawn by the same paint code. */
async function paintMockup(canvas, tpl) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const S = 300;
  try {
    const [frame, couple] = await Promise.all([cardAsset(tpl.file), cardAsset('couple-2.webp')]);
    if (!card.geo[`${tpl.id}@${S}`]) card.geo[`${tpl.id}@${S}`] = measureFrame(frame, S);
    ctx.save();
    ctx.scale(canvas.width / CARD_W, canvas.height / CARD_H);
    paintCard(ctx, tpl, { frame, geo: card.geo[`${tpl.id}@${S}`], S, img: couple, mockup: true });
    ctx.restore();
  } catch {
    ctx.save();
    ctx.scale(canvas.width / CARD_W, canvas.height / CARD_H);
    paintCard(ctx, tpl, { mockup: true });
    ctx.restore();
  }
}

async function renderCardFrames() {
  const box = $('#cardTemplates');
  if (!box) return;
  box.dataset.ready = '0';
  box.innerHTML = '';
  for (const tpl of CARD_FRAMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cardTpl';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(card.frame === tpl.id));
    btn.title = tpl.name;

    const cv = document.createElement('canvas');
    cv.width = 186;
    cv.height = 262;
    btn.appendChild(cv);

    const label = document.createElement('span');
    label.textContent = tpl.name;
    btn.appendChild(label);

    btn.addEventListener('click', () => {
      card.frame = tpl.id;
      try {
        localStorage.setItem('card_frame', tpl.id);
      } catch {
        /* private mode */
      }
      renderCardFrames();
      drawCard();
      toast(`เลือก ${tpl.name} แล้ว`);
    });
    box.appendChild(btn);
    await paintMockup(cv, tpl);
  }
  box.dataset.ready = '1';
}

function downloadCard() {
  const cv = $('#cardCanvas');
  if (!cv) return;
  cv.toBlob((blob) => {
    if (!blob) return;
    saveBlob(blob, `thank-you-${card.frame}-${Date.now()}.png`);
    toast('บันทึกการ์ดแล้ว เปิดดูได้ในอัลบั้มภาพของคุณ');
  }, 'image/png');
}

/**
 * The card tab is the only place that needs the ornaments, so they are fetched
 * when the guest opens it — not on every page load, which would cost 165 KB of
 * static assets on venue wifi for guests who never look at a card.
 */
async function ensureCard() {
  const box = $('#cardTemplates');
  if (box && box.dataset.ready !== '1') await renderCardFrames();
  await drawCard();
}

function bindCard() {
  try {
    const savedFrame = localStorage.getItem('card_frame');
    const savedLang = localStorage.getItem('card_lang');
    if (savedFrame && CARD_FRAMES.some((f) => f.id === savedFrame)) card.frame = savedFrame;
    if (savedLang === 'th' || savedLang === 'en') card.lang = savedLang;
  } catch {
    /* private mode: keep the defaults */
  }

  document.querySelectorAll('#cardLang button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === card.lang));
    btn.addEventListener('click', () => {
      card.lang = btn.dataset.lang;
      try {
        localStorage.setItem('card_lang', card.lang);
      } catch {
        /* private mode */
      }
      document
        .querySelectorAll('#cardLang button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === card.lang)));
      drawCard();
    });
  });

  $('#cardName')?.addEventListener('input', drawCard);
  $('#cardDownload')?.addEventListener('click', downloadCard);
}
bindCard();
/* ─────────────────────── text size (top-right control) ─────────────────────── */

// rem-based sizes scale from the root, so one number moves the whole page
const FONT_STEPS = [0.9, 1, 1.12, 1.25];
let fontStep = 1;

function applyFontStep(save = true) {
  if (save) {
    try {
      localStorage.setItem('font_step', String(fontStep));
    } catch {
      /* private mode */
    }
  }
  const scale = FONT_STEPS[fontStep] ?? 1;
  document.documentElement.style.fontSize = scale === 1 ? '' : `${(16 * scale).toFixed(2)}px`;
  const down = $('#fontDown');
  const up = $('#fontUp');
  if (down) down.disabled = fontStep <= 0;
  if (up) up.disabled = fontStep >= FONT_STEPS.length - 1;
}

function bindFontControl() {
  try {
    const raw = localStorage.getItem('font_step');
    // Number(null) is 0, which silently made the smallest step the default
    const saved = raw === null ? NaN : Number(raw);
    if (Number.isInteger(saved) && saved >= 0 && saved < FONT_STEPS.length) fontStep = saved;
  } catch {
    /* private mode */
  }
  applyFontStep(false);

  $('#fontDown')?.addEventListener('click', () => {
    if (fontStep > 0) {
      fontStep -= 1;
      applyFontStep();
    }
  });
  $('#fontUp')?.addEventListener('click', () => {
    if (fontStep < FONT_STEPS.length - 1) {
      fontStep += 1;
      applyFontStep();
    }
  });
  $('#fontReset')?.addEventListener('click', () => {
    fontStep = 1;
    applyFontStep();
  });
}

bindFontControl();


// if a face finishes loading after the first paint, repaint once so the canvas
// matches the design's metrics
if (document.fonts && document.fonts.addEventListener) {
  // guarded: a repaint before the tab is opened would fetch the couple photo and
  // the ornaments early, which the tab is built to defer
  document.fonts.addEventListener('loadingdone', () => {
    if (card.drawn) drawCard();
  });
}

// Cache Storage survives the browser evicting its HTTP cache, which is what
// makes a second visit free on iOS. Skipped inside LINE's in-app browser: it
// has a partial service-worker implementation, and a broken worker would be
// worse than no worker.
if ('serviceWorker' in navigator && !/\bLine\//i.test(navigator.userAgent)) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('sw_register_failed', e && e.name));
}

/**
 * Warm one ornament, not six.
 *
 * Warming all six at boot cost 194 KB on the wire (456 KB raw) before the guest
 * had even opened a photo, and on a congested 3G link the frame the guest did
 * pick queued behind the other five: 16.7 s to first preview, measured. Warming
 * only the first ornament (~30 KB) keeps the common pick instant and lets the
 * rest arrive when they are actually chosen.
 */
function warmFirstFrame() {
  cardAsset(CARD_FRAMES[0].file).catch(() => {});
}

if ('requestIdleCallback' in window) {
  requestIdleCallback(warmFirstFrame, { timeout: 2500 });
} else {
  setTimeout(warmFirstFrame, 1200);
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

initInAppNotice();
boot();

