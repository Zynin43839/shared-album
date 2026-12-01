/**
 * Service worker for the album shell and the photos.
 *
 * Goal: a guest who opens the album a second time should not pay Worker
 * requests again, even when the browser's own HTTP cache has evicted the files
 * (iOS does this aggressively Ã¢â‚¬â€ a 20 MB-ish window). Cache Storage is separate
 * from the HTTP cache, so it survives that eviction.
 *
 * Rules:
 *   /api/*  -> network only. Freshness matters: a new photo must appear.
 *   /i/*    -> cache first, but only images under 1.5 MB (never a 80 MB clip)
 *   static  -> cache first (HTML/JS/CSS/art), refreshed in the background
 *
 * Not precached: `zip.js` and `text.js` stay in public/ but nothing in the app
 * imports them, so caching them on install cost every guest bandwidth before the
 * first photo. See SHELL_FILES for why the files are kept.
 */

const SHELL = 'wedding-shell-v21';
const MEDIA = 'wedding-media-v3';
const SHELL_FILES = [
  './',
  './app.js',
  './styles.css',
  './util.js',
  './lib/textsize.js',
  './lib/card-data.js',
  './lib/core.js',
  './lib/card.js',
  './lib/photo.js',
  './lib/names.js',
  './lib/icons.js',
  './lib/album.js',
  './lib/strip.js',
  './lib/qr.js',
  // './zip.js' and './text.js' stay in public/ but are NOT precached: the app
  // never imports them. zip.js is the tested core of the unfinished ZIP export
  // (FR-12, no button in this build) and text.js duplicates helpers that live in
  // app.js. Precaching either cost every guest bandwidth before the first photo.
  './art/logo.webp',
  './art/divider.webp',
  // the thank-you card tab: the couple and the default ornament are precached
  // so the card works offline out of the box. The other five ornaments are
  // 165 KB together and are cached the first time they are actually used â€”
  // precaching all six cost every guest that bandwidth before they had seen a
  // single photo.
  './art/cards/couple-2.webp',
  './art/cards/f-270320.svg',
];
const MEDIA_LIMIT = 1.5 * 1024 * 1024;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(SHELL_FILES))
      .catch((e) => console.warn('sw_install_failed', (e && e.name) || String(e)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL && k !== MEDIA).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // never cache the mutable API: the album must show new photos immediately
  // (`/api/page` is the exception: its URL is the set of photo keys, so the same
  //  URL always means the same bytes and can be cached like a static file)
  if (url.pathname === '/api/page') {
    event.respondWith(
      caches.open(MEDIA).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }
  // `/api/list` decides what the album shows, so it stays network-first: a
  // guest must always see their own new photo. The cached copy exists only so
  // the album can still open with no signal (the bundles it then asks for are
  // already in MEDIA, keyed by photo id).
  if (url.pathname === '/api/list') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(MEDIA).then((c) => c.put(req, res.clone())).catch((e) => console.warn('sw_cache_put_failed', req.url.slice(0, 40), (e && e.name) || ''));
          return res;
        })
        .catch(async () => {
          const hit = await caches.match(req);
          return hit || Response.error();
        })
    );
    return;
  }
  if (url.pathname.startsWith('/api/')) return;

  // photos: cache first, images only, size-capped
  if (url.pathname.startsWith('/i/')) {
    event.respondWith(
      caches.open(MEDIA).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        const type = res.headers.get('content-type') || '';
        const len = Number(res.headers.get('content-length') || 0);
        if (res.ok && type.startsWith('image/') && len > 0 && len <= MEDIA_LIMIT) {
          cache.put(req, res.clone()).catch(() => {});
        }
        return res;
      })
    );
    return;
  }

  // the shell: NETWORK FIRST, cache as the offline fallback.
  // cache-first was serving yesterday's app.js after a deploy, so a guest could
  // see an old version while the next visit showed the new one. Offline still
  // works because every file is precached at install.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) caches.open(SHELL).then((c) => c.put(req, res.clone())).catch(() => {});
        return res;
      })
      .catch(async () => {
        // A navigation carries `?e=<code>`, but the shell is precached as `./`.
        // Matching with the query attached missed every navigation and the guest
        // on a dead network got the browser's error page instead of the album.
        const hit =
          (await caches.match(req, { ignoreSearch: true })) ||
          (req.mode === 'navigate' ? await caches.match('./') : null);
        return hit || Response.error();
      })
  );
});




