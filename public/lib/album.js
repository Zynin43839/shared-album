/**
 * The album: pages, tiles, search by guest name, the lightbox, and the download
 * that bakes a frame into a single photo.
 *
 * Everything here reads the one `state` from lib/core.js, which is why the
 * screen could leave app.js: the tiles and the uploader are looking at the same
 * list, not two copies of it.
 */
import { $, state, toast, saveBlob, q, setExpired } from '/lib/core.js';
import { drawStrip } from '/lib/strip.js';
import { ICON } from '/lib/icons.js';
import { normName } from '/lib/names.js';
import { shortDate, hashOf, safeName, keyFromUrl } from '/util.js';

// photos shown per "page" in the album; the API page is buffered behind it
const PAGE_SIZE = 15;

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

export function indexOfBytes(hay, needle, from) {
  const end = hay.length - needle.length;
  outer: for (let i = Math.max(0, from); i <= end; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (hay[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

export function splitParts(buf, boundary) {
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
export async function bundleChunk(items) {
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

export async function bundleThumbs(items) {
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
export async function loadMore() {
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
export function resetAlbum() {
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
export function orderedItems() {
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

export async function showMore(count = PAGE_SIZE) {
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
export function hydrateTile(item) {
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
export async function applySearch(value) {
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
export async function rerenderAlbum() {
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

export function updateMoreBtn() {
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
export function fillGuestNames() {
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

export function updateAlbumMeta() {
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


/** Stable per-photo pseudo-random: the same id always gets the same frame and size,
 *  so the album never reshuffles when a page is added or the tab is reopened. */

export function renderTile(item, idx, defer = false) {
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

export function openLightbox(item) {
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
  $('#lbDownload').textContent = item.type === 'video' ? 'วิดีโอ' : 'ภาพเดี่ยว';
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

export function renderLbFrames() {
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
export async function previewFrame() {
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
    $('#lbDownload').textContent = 'ภาพเดี่ยว';
    return;
  }

  $('#lbNote').hidden = false;
  $('#lbNote').textContent = 'กำลังใส่กรอบ…';
  $('#lbDownload').textContent = 'ภาพเดี่ยว';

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

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image_load_failed'));
    img.src = url;
  });
}

export function drawFrame(ctx, paper, pad, frame, opts = {}) {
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

export async function framedBlob(url, frame, maxSide = 0) {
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

export async function downloadFramed() {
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

export function closeLightbox() {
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


/**
 * The strip the guest takes home.
 *
 * The four frames are that guest's own photos — the name they typed is the key
 * the album already groups by — and the frame style is the event's single strip
 * theme, so every guest at the wedding leaves with the same design.
 */
export async function downloadStrip() {
  const item = state.lbItem;
  if (!item) return;

  const key = normName(item.guest);
  const shots = state.items
    .filter((it) => it.type === 'photo' && normName(it.guest) === key)
    .slice(0, 4);

  if (!shots.length) {
    toast('ยังไม่มีภาพของแขกคนนี้');
    return;
  }

  const imgs = [];
  for (const shot of shots) {
    const img = await loadImage(shot.thumb || shot.url).catch(() => null);
    if (img) imgs.push(img);
  }
  if (!imgs.length) {
    toast('โหลดภาพไม่สำเร็จ ลองอีกครั้ง');
    return;
  }

  const W = 600;
  const H = 1800;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  drawStrip(
    cv.getContext('2d'),
    state.cfg.stripTheme || 'booth',
    imgs,
    {
      names: state.cfg.names,
      date: state.cfg.date ? shortDate(state.cfg.date) : '',
      guest: item.guest,
      footer: state.cfg.stripFooter,
    },
    W,
    H
  );

  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  if (!blob) {
    toast('สร้างสตริปไม่สำเร็จ');
    return;
  }
  saveBlob(blob, `strip-${safeName(item.guest) || 'guest'}.png`);
  toast(shots.length < 4 ? `ดาวน์โหลดสตริปแล้ว (${shots.length} ภาพ)` : 'ดาวน์โหลดสตริปแล้ว');
}
