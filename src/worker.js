/**
 * shared-album — Cloudflare Worker
 *
 * Routes
 *   GET  /api/config                  -> event settings + limits
 *   POST /api/upload?e=&id=&kind=&ext=&name=  (binary body) -> store to R2
 *   GET  /api/list?e=&cursor=         -> grouped media items
 *   GET  /i/<key>                     -> media proxy (same origin)
 *   *                                 -> static assets (public/)
 *
 * Storage layout (single prefix "m/" so listing stays cheap & grouped):
 *   m/<id>.jpg      photo original (already resized on the phone)
 *   m/<id>-t.jpg    photo thumbnail 360 px
 *   m/<id>.<ext>    video
 *   m/<id>-p.jpg    video poster frame
 *
 * No database: the gallery is built from R2 listing alone.
 */

import { VIDEO_EXT, SUFFIX, parseKey, mediaUrl, parseRange, groupObjects, imageSize } from './lib.js';
const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable';
// Read at most this much of the first chunk to sniff the type and pixel size.
const PROBE_BYTES = 64 * 1024;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS') {
      return withSecurity(new Response(null, { status: 204, headers: cors() }));
    }

    try {
      const wait = needsAuth(path) ? authBlocked(request, env) : 0;
      if (wait) return withSecurity(jsonRetry({ error: 'too_many_attempts', retryAfter: wait }, 429, wait));

      const res = await route(request, env, url, path);
      if (needsAuth(path)) {
        if (res.status === 403) noteAuthFailure(request, env);
        else if (res.status < 400) noteAuthSuccess(request);
      }
      return withSecurity(res);
    } catch (e) {
      // the body says nothing about internals; the operator reads wrangler tail
      console.error('route_failed', e && e.stack ? e.stack : String(e));
      return withSecurity(json({ error: 'server_error' }, 500));
    }
  },

  /** Cron: push un-synced objects into the couple's Drive folder. */
  async scheduled(event, env, ctx) {
    if (!env.DRIVE_FOLDER_ID || !env.GOOGLE_REFRESH_TOKEN) return;
    ctx.waitUntil(
      withSyncLock(env, () =>
        syncBatch(env, syncBatchLimit(env))
      ).catch(() => {})
    );
  },
};

/** Everything except the cron path. Kept separate so one wrapper owns the headers. */
async function route(request, env, url, path) {
  if (path === '/api/config') return handleConfig(env, url);
  if (path === '/api/upload') return handleUpload(request, env, url);
  if (path === '/api/list') return handleList(env, url);
  if (path === '/api/page') return handlePage(env, url);
  if (path === '/api/sync') return handleSync(request, env, url);
  if (path === '/api/purge') return handlePurge(request, env);
  if (path === '/api/limits') return handleLimits(request, env, url);
  if (path.startsWith('/i/')) return handleMedia(request, env, path.slice(3));
  if (env.ASSETS) {
    const res = await env.ASSETS.fetch(request);
    // The assets layer answers an unknown path with an empty 404. A guest who
    // mistypes a link, or follows one from last year, should see a page with a
    // way back, not a blank screen. Only navigations get the HTML page; API and
    // media requests keep their empty 404 (a download must not receive HTML).
    if (res.status === 404 && (request.headers.get('accept') || '').includes('text/html')) {
      const page = await env.ASSETS.fetch(new URL('/404.html', request.url));
      if (page.ok) return new Response(page.body, { status: 404, headers: page.headers });
    }
    return res;
  }
  return new Response('Not found', { status: 404 });
}

/**
 * Security headers, applied to every answer including static assets.
 *
 * The document has no inline <script>, no inline style attribute and no inline
 * handler, so `script-src 'self'` is enough; styles keep `'unsafe-inline'`
 * because the app writes style attributes at runtime. Fonts are self-hosted
 * under /fonts, so no third-party origin is needed. `img-src https:` stays open
 * on purpose: PUBLIC_MEDIA_BASE may later point at an R2 custom domain, and a
 * poster that cannot load the album's photos is worse than a loose img-src.
 */
const SECURITY = {
  'content-security-policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex, nofollow',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(self), microphone=(self), geolocation=()',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
};

function withSecurity(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY)) if (!headers.has(k)) headers.set(k, v);
  const bodiless = res.status === 204 || res.status === 304;
  return new Response(bodiless ? null : res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

/* ------------------------------------------------------------ sync lock */

/**
 * One archive run at a time.
 *
 * Storage reads/writes inside a Durable Object are serialized, so a simple
 * "if nobody holds it, take it" is a real mutex. A TTL makes an abandoned run
 * (isolate killed mid-push) self-heal instead of blocking the archive forever.
 */
export class SyncLock {
  constructor(state) {
    this.state = state;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Date.now();
    const until = Number((await this.state.storage.get('until')) || 0);

    if (url.pathname === '/release') {
      await this.state.storage.delete('until');
      return json({ released: true });
    }

    if (until > now) {
      return json({ acquired: false, remaining: Math.round((until - now) / 1000) });
    }

    const ttl = Math.max(60, Math.min(3600, Number(url.searchParams.get('ttl')) || 600));
    await this.state.storage.put('until', now + ttl * 1000);
    return json({ acquired: true, ttl });
  }
}

/* ---------------------------------------------------------- google drive */

/**
 * Archive to Google Drive.
 *
 * Every run takes objects under `m/` that have no `synced/<key>` marker and
 * uploads them into one folder with a resumable upload (the bytes are streamed,
 * so an 80 MB clip never has to sit in memory).
 *
 * State lives in R2 itself (`synced/<key>` zero-byte markers), so there is no
 * database and the queue survives a redeploy. A marker is written only after
 * Drive confirms the file, which makes a retry safe: worst case an object is
 * uploaded twice, never lost.
 */
let tokenCache = { value: '', exp: 0 };
let tokenInflight = null;

async function googleToken(env) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_REFRESH_TOKEN) {
    throw new Error('google_not_configured');
  }
  if (tokenCache.value && Date.now() < tokenCache.exp) return tokenCache.value;
  // concurrent pushes must not each ask Google for a token
  if (tokenInflight) return tokenInflight;
  tokenInflight = fetchGoogleToken(env);
  try {
    return await tokenInflight;
  } finally {
    tokenInflight = null;
  }
}

async function fetchGoogleToken(env) {

  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: env.GOOGLE_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  });
  const r = await fetch(env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error('token:' + (d.error || r.status));
  tokenCache = {
    value: d.access_token,
    exp: Date.now() + Math.max(60, Number(d.expires_in || 3600) - 120) * 1000,
  };
  return tokenCache.value;
}

async function syncedKeys(env) {
  const done = new Set();
  for (const prefix of ['synced/', 'failed/']) {
    let cursor;
    do {
      const page = await env.BUCKET.list({ prefix, limit: 1000, cursor });
      for (const o of page.objects) done.add(o.key.slice(prefix.length));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  }
  return done;
}

async function pushToDrive(env, key) {
  const token = await googleToken(env);
  const obj = await env.BUCKET.get(key);
  if (!obj) throw new Error('not_found');

  const type = (obj.httpMetadata && obj.httpMetadata.contentType) || 'application/octet-stream';
  const start = await fetch(
    env.GOOGLE_UPLOAD_URL ||
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id',
    {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + token,
        'content-type': 'application/json; charset=UTF-8',
        'x-upload-content-type': type,
        'x-upload-content-length': String(obj.size),
      },
      body: JSON.stringify({ name: key.slice(2), parents: [env.DRIVE_FOLDER_ID] }),
    }
  );
  if (!start.ok) throw new Error('start:' + start.status);
  const location = start.headers.get('location');
  if (!location) throw new Error('no_location');

  const put = await fetch(location, { method: 'PUT', headers: { 'content-type': type }, body: obj.body });
  if (!put.ok) throw new Error('put:' + put.status);
  const data = await put.json().catch(() => ({}));
  return { id: data.id || '', size: Number(obj.size) || 0 };
}

/**
 * Objects that exist in the album but have no `synced/` marker yet.
 *
 * Stops scanning once it has `want` candidates, because the scan itself costs
 * one R2 list per 180 objects and the run has to leave room in the invocation's
 * 1,000-request budget for the uploads.
 */
async function scanPending(env, want) {
  const done = await syncedKeys(env);
  const pending = [];
  let cursor;
  let scanned = 0;

  do {
    const page = await env.BUCKET.list({ prefix: 'm/', limit: 180, cursor });
    scanned += page.objects.length;
    const originalsOnly = String(env.ARCHIVE_ORIGINALS_ONLY ?? 'true') !== 'false';
    for (const o of page.objects) {
      if (done.has(o.key)) continue;
      // -t (thumbnail) and -p (video poster) are derived; skipping them halves
      // the object count and therefore the archive time
      if (originalsOnly) {
        const parsed = parseKey(o.key);
        if (!parsed || parsed.variant !== 'main') continue;
      }
      pending.push(o.key);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor && pending.length < want);

  return { pending, scanned, marked: done.size };
}

async function syncBatch(env, limit, force = false) {
  const { pending, scanned, marked } = await scanPending(env, limit * 4);

  // "wrap them only once there are enough": nothing is pushed below the threshold
  const minBatch = Math.max(1, Number(env.SYNC_MIN_BATCH) || 1);
  if (!force && pending.length < minBatch) {
    return { skipped: 'below_threshold', pending: pending.length, minBatch, marked, scanned };
  }

  const batch = pending.slice(0, limit);
  const failed = [];
  let pushed = 0;
  let bytes = 0;

  // Wall time is dominated by waiting, so push CONCURRENCY files at once. The
  // per-invocation fetch budget (50) is unchanged: each object still costs 2
  // fetches, and the batch cap of 25 keeps 25 x 2 <= 50.
  const concurrency = Math.max(1, Math.min(8, Number(env.SYNC_CONCURRENCY) || 4));
  let next = 0;

  const worker = async () => {
    while (next < batch.length) {
      const key = batch[next++];
      try {
        const res = await pushToDrive(env, key);
        bytes += res.size;
        await env.BUCKET.put(`synced/${key}`, new Uint8Array(0), {
          customMetadata: { driveId: res.id, at: String(Date.now()) },
        });
        pushed++;
      } catch (e) {
        const error = String((e && e.message) || e).slice(0, 120);
        failed.push({ key, error });
        // "send it again" mode: mark it so it stops retrying and shows in the ledger
        if (String(env.SYNC_ON_FAIL || 'requeue') === 'skip') {
          try {
            await env.BUCKET.put(`failed/${key}`, new Uint8Array(0), {
              customMetadata: { error, at: String(Date.now()) },
            });
          } catch {
            /* the marker is best effort; the object stays pending and will retry */
          }
        }
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, batch.length) }, () => worker())
  );

  if (failed.length) {
    try {
      await env.BUCKET.put(
        'state/last-failed.json',
        new TextEncoder().encode(JSON.stringify({ at: new Date().toISOString(), failed })),
        { httpMetadata: { contentType: 'application/json' } }
      );
    } catch {
      /* reporting must never break the push */
    }
  }

  return {
    pushed,
    bytes,
    concurrency,
    failed: failed.length,
    errors: failed.slice(0, 5),
    mode: String(env.SYNC_ON_FAIL || 'requeue'),
    minBatch,
    pending: pending.length,
    scanned,
    marked,
    left: pending.length - pushed,
  };
}

async function handleSync(request, env, url) {
  if (!env.SYNC_TOKEN) return json({ error: 'sync_not_configured' }, 503);
  const given = request.headers.get('x-sync-token') || '';
  if (!safeEqual(given, env.SYNC_TOKEN)) return json({ error: 'forbidden' }, 403);
  // Read-only: what is actually in the archive folder. The album knows only what
  // is in R2, so the folder could hold files that were removed from the album
  // without their Drive copy being removed.
  if (url.searchParams.get('list') === '1') {
    if (!env.DRIVE_FOLDER_ID) return json({ error: 'drive_folder_missing' }, 503);
    try {
      const token = await googleToken(env);
      const q = `'${env.DRIVE_FOLDER_ID}' in parents and trashed = false`;
      const files = [];
      let pageToken = '';
      for (let page = 0; page < 20; page += 1) {
        const u =
          'https://www.googleapis.com/drive/v3/files?fields=nextPageToken,files(id,name,size,createdTime,mimeType)' +
          `&pageSize=1000&q=${encodeURIComponent(q)}` +
          (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
        const r = await fetch(u, { headers: { authorization: 'Bearer ' + token } });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) return json({ error: 'list_failed', status: r.status, detail: d }, 502);
        files.push(...(d.files || []));
        pageToken = d.nextPageToken || '';
        if (!pageToken) break;
      }
      return json({ ok: true, count: files.length, files });
    } catch (e) {
      return json({ error: 'list_failed', detail: String((e && e.message) || e).slice(0, 160) }, 502);
    }
  }

  // Delete exactly the ids named, after `confirm=yes`. The caller lists first, so
  // nothing is deleted that was not seen.
  if (url.searchParams.get('deleteIds')) {
    if (url.searchParams.get('confirm') !== 'yes') {
      return json({ error: 'delete_needs_confirm' }, 400);
    }
    const ids = String(url.searchParams.get('deleteIds'))
      .split(',')
      .map((v) => v.trim())
      .filter((v) => /^[A-Za-z0-9_-]{10,80}$/.test(v))
      .slice(0, 100);
    if (!ids.length) return json({ error: 'no_ids' }, 400);
    try {
      const token = await googleToken(env);
      const deleted = [];
      const errors = [];
      for (const id of ids) {
        const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}`, {
          method: 'DELETE',
          headers: { authorization: 'Bearer ' + token },
        });
        if (r.ok || r.status === 204) deleted.push(id);
        else errors.push(`${id}:${r.status}`);
      }
      return json({ deleted: deleted.length, errors: errors.slice(0, 5) });
    } catch (e) {
      return json({ error: 'delete_failed', detail: String((e && e.message) || e).slice(0, 160) }, 502);
    }
  }

  // Delete files the app created whose name starts with a prefix. Used to clear
  // test uploads; never touches anything the app did not create (drive.file).
  if (url.searchParams.get('cleanup') === '1') {
    const prefix = String(url.searchParams.get('prefix') || '').slice(0, 40);
    const confirm = url.searchParams.get('confirm') === 'yes';
    const limit = Math.max(1, Math.min(25, Number(url.searchParams.get('limit')) || 20));
    if (prefix.length < 4 || !confirm) {
      return json({ error: 'cleanup_needs_prefix_and_confirm' }, 400);
    }
    try {
      const token = await googleToken(env);
      const q = `name starts with '${prefix.replace(/'/g, "\\'")}' and trashed = false`;
      const lr = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=${limit}`,
        { headers: { authorization: 'Bearer ' + token } }
      );
      const ld = await lr.json().catch(() => ({}));
      if (!lr.ok) return json({ error: 'list_failed', status: lr.status, detail: ld }, 502);
      const files = ld.files || [];
      const errors = [];
      let deleted = 0;
      for (const f of files) {
        const dr = await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}`, {
          method: 'DELETE',
          headers: { authorization: 'Bearer ' + token },
        });
        if (dr.ok || dr.status === 204) deleted++;
        else errors.push(`${f.name}:${dr.status}`);
      }
      return json({ deleted, found: files.length, errors: errors.slice(0, 5) });
    } catch (e) {
      return json({ error: 'cleanup_failed', detail: String((e && e.message) || e).slice(0, 160) }, 502);
    }
  }

  // Create the destination folder from the Worker, so the host never has to
  // paste credentials into a local script. Needed because drive.file cannot see
  // a folder the user made by hand in the Drive web UI.
  if (url.searchParams.get('folder') === '1') {
    const name = (url.searchParams.get('name') || 'Wedding-14.02.27').slice(0, 80);
    try {
      const token = await googleToken(env);
      const r = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token,
          'content-type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder' }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: 'folder_failed', status: r.status, detail: d }, 502);
      return json({ ok: true, id: d.id, name: d.name, link: d.webViewLink });
    } catch (e) {
      return json({ error: 'folder_failed', detail: String((e && e.message) || e).slice(0, 200) }, 502);
    }
  }

  // Diagnose the credential chain without printing any secret in full: lengths
  // and short masked tails are enough to spot a truncated or wrong-typed value,
  // and the token endpoint's own error_description says whether Google thinks the
  // token is expired/revoked or issued to another client.
  if (url.searchParams.get('diag') === '1') {
    const mask = (v) => (v ? `${String(v).slice(0, 6)}…${String(v).slice(-4)} (len ${String(v).length})` : '(missing)');
    let exchange;
    try {
      const body = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID || '',
        client_secret: env.GOOGLE_CLIENT_SECRET || '',
        refresh_token: env.GOOGLE_REFRESH_TOKEN || '',
        grant_type: 'refresh_token',
      });
      const r = await fetch(env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
      });
      const d = await r.json().catch(() => ({}));
      exchange = {
        status: r.status,
        error: d.error || '',
        description: String(d.error_description || '').slice(0, 140),
        gotAccessToken: Boolean(d.access_token),
      };
    } catch (e) {
      exchange = { thrown: String((e && e.message) || e).slice(0, 140) };
    }
    return json({
      clientId: mask(env.GOOGLE_CLIENT_ID),
      clientSecret: env.GOOGLE_CLIENT_SECRET
        ? String(env.GOOGLE_CLIENT_SECRET).startsWith('GOCSPX-')
          ? `GOCSPX-… (len ${String(env.GOOGLE_CLIENT_SECRET).length})`
          : `not a GOCSPX value (len ${String(env.GOOGLE_CLIENT_SECRET).length})`
        : '(missing)',
      refreshToken: mask(env.GOOGLE_REFRESH_TOKEN),
      folderId: env.DRIVE_FOLDER_ID || '(empty)',
      exchange,
    });
  }

  if (!env.DRIVE_FOLDER_ID && url.searchParams.get('dry') !== '1') {
    return json({ error: 'drive_folder_missing' }, 503);
  }

  const limit = Math.max(
    1,
    Math.min(syncBatchLimit(env), Number(url.searchParams.get('limit')) || syncBatchLimit(env))
  );
  try {
    if (url.searchParams.get('failed') === '1') {
      const obj = await env.BUCKET.get('state/last-failed.json');
      if (!obj) return json({ failed: [], note: 'no failures recorded yet' });
      return new Response(obj.body, {
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors() },
      });
    }
    if (url.searchParams.get('dry') === '1') {
      const r = await scanPending(env, limit * 4);
      const minBatch = Math.max(1, Number(env.SYNC_MIN_BATCH) || 1);
      return json({
        dry: true,
        marked: r.marked,
        pending: r.pending.length,
        scanned: r.scanned,
        minBatch,
        wouldPush: r.pending.length >= minBatch,
      });
    }
    const force = url.searchParams.get('force') === '1';
    const result = await withSyncLock(env, () => syncBatch(env, limit, force));
    return json(result);
  } catch (e) {
    return json({ error: 'sync_failed', detail: String((e && e.message) || e).slice(0, 200) }, 502);
  }
}

/** Run `fn` only if no other archive run holds the lock. */
async function withSyncLock(env, fn) {
  if (!env.SYNC_LOCK) return fn(); // local dev / older deploy: no lock available
  const stub = env.SYNC_LOCK.get(env.SYNC_LOCK.idFromName('drive-archive'));

  let hold;
  try {
    hold = await (await stub.fetch('https://lock/acquire?ttl=900')).json();
  } catch {
    return fn(); // a broken lock must not stop the archive
  }
  if (!hold.acquired) return { skipped: 'locked', remaining: hold.remaining };

  try {
    return await fn();
  } finally {
    try {
      await stub.fetch('https://lock/release', { method: 'POST' });
    } catch {
      /* TTL will release it */
    }
  }
}

/* ------------------------------------------------------------- big deletes */

/**
 * Bulk delete, so cleaning the album is ONE request per ~900 objects instead of
 * one CLI process per object (see the Bulk Operation Law in the global
 * AGENTS.md). `BUCKET.delete()` accepts an array, which is the batched path.
 *
 *   POST /api/purge            { "keys": ["m/a.jpg", ...] }
 *   POST /api/purge            { "prefix": "m/sc", "limit": 900, "dryRun": true }
 */
async function handlePurge(request, env) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.SYNC_TOKEN) return json({ error: 'purge_not_configured' }, 503);

  const given = request.headers.get('x-purge-token') || '';
  if (!safeEqual(given, env.SYNC_TOKEN)) return json({ error: 'forbidden' }, 403);

  let body = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const dryRun = body.dryRun === true;
  const limit = Math.max(1, Math.min(900, Number(body.limit) || 900));

  let keys = Array.isArray(body.keys) ? body.keys.filter((k) => typeof k === 'string') : null;

  if (!keys) {
    const prefix = String(body.prefix || '');
    if (!prefix) return json({ error: 'keys_or_prefix_required' }, 400);
    const page = await env.BUCKET.list({ prefix, limit });
    keys = page.objects.map((o) => o.key);
  }

  keys = keys.slice(0, limit);
  if (dryRun) return json({ dryRun: true, wouldDelete: keys.length, keys });

  if (!keys.length) return json({ deleted: 0, keys: [] });

  // BUCKET.delete takes up to 1000 keys per call; chunk defensively.
  let deleted = 0;
  for (let i = 0; i < keys.length; i += 900) {
    await env.BUCKET.delete(keys.slice(i, i + 900));
    deleted += Math.min(900, keys.length - i);
  }

  return json({ deleted, keys: keys.length });
}

/* ---------------------------------------------------------------- helpers */

/**
 * JSON responses.
 *
 * `cache` is explicit on purpose: leaving it out made the browser guess, and
 * Chrome guessed "cacheable". A guest who had just uploaded a photo then got
 * the *previous* list back, so their own photo was missing from the album.
 * Every API answer now states its policy, so no browser has to guess.
 */
function json(data, status = 200, cache = 'no-store') {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
      ...cors(),
    },
  });
}

/** Same shape as json(), plus a retry-after the client can honour. */
function jsonRetry(data, status, seconds) {
  const res = json(data, status);
  const headers = new Headers(res.headers);
  headers.set('retry-after', String(Math.max(1, Math.round(seconds))));
  return new Response(res.body, { status, headers });
}

function cors() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type',
  };
}

/**
 * Read the first bytes of an upload without buffering it.
 *
 * `tee()` splits the stream: the probe branch is read once and cancelled, the
 * other branch is handed to R2 untouched, so a 12 MB photo still streams.
 */

function sniffType(b) {
  const at = (i) => b[i] || 0;
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'jpeg';
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return 'png';
  if (at(0) === 0x52 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x46
    && at(8) === 0x57 && at(9) === 0x45 && at(10) === 0x42 && at(11) === 0x50) return 'webp';
  if (at(0) === 0x1a && at(1) === 0x45 && at(2) === 0xdf && at(3) === 0xa3) return 'webm';
  const brand = String.fromCharCode(at(4), at(5), at(6), at(7), at(8), at(9), at(10), at(11));
  if (brand.startsWith('ftyp')) {
    const minor = brand.slice(4);
    if (/^(heic|heix|hevc|hevx|mif1|msf1)$/.test(minor)) return 'heic';
    return 'mp4';
  }
  return 'unknown';
}

async function sniffBody(request) {
  if (!request.body) return { type: 'unknown', body: null, size: null };
  const [probe, body] = request.body.tee();
  const reader = probe.getReader();
  let head = new Uint8Array(0);
  try {
    const { value } = await reader.read();
    if (value) head = value.subarray(0, PROBE_BYTES);
  } catch {
    // a broken stream is judged by what arrived: unknown
  } finally {
    reader.cancel().catch(() => {});
  }
  return { type: sniffType(head), body, size: imageSize(head) };
}

/** Rate limit per client IP: generous, and it never blocks on its own failure. */
async function allowUpload(env, request) {
  if (!env.UPLOAD_GUARD) return true;
  try {
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    const stub = env.UPLOAD_GUARD.get(env.UPLOAD_GUARD.idFromName('v1'));
    const r = await stub.fetch('https://guard/check', {
      method: 'POST',
      body: JSON.stringify({
        ip,
        max: Number(env.UPLOAD_MAX) || 2000,
        windowS: Number(env.UPLOAD_WINDOW_S) || 300,
      }),
    });
    return r.ok;
  } catch (e) {
    return true; // a limiter that fails must not take a guest's photo with it
  }
}

/**
 * Ask the guard whether the album still has read budget today.
 *
 * The upload guard already lives in one object, so the daily read counter shares
 * it instead of adding another binding. The cap is per-day, not per-IP: at the
 * venue every guest shares one address, so a per-IP ceiling low enough to stop
 * an abuser would also stop the party. Fail-open on any error.
 */
async function allowRead(env) {
  if (!env.UPLOAD_GUARD) return true;
  try {
    const stub = env.UPLOAD_GUARD.get(env.UPLOAD_GUARD.idFromName('v1'));
    const r = await stub.fetch('https://guard/check', {
      method: 'POST',
      body: JSON.stringify({ op: 'readRoom', max: Number(env.READ_BUDGET_DAY) || 40000 }),
    });
    return r.ok;
  } catch {
    return true;
  }
}

function secondsToUtcMidnight() {
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  const midnight = Date.UTC(
    Number(day.slice(0, 4)),
    Number(day.slice(5, 7)) - 1,
    Number(day.slice(8, 10)) + 1
  );
  return Math.max(1, Math.ceil((midnight - now) / 1000));
}

/** Count main uploads per guest name per UTC day. Fail-open on any error. */
async function allowGuest(env, guest) {
  if (!env.UPLOAD_GUARD) return true;
  try {
    const stub = env.UPLOAD_GUARD.get(env.UPLOAD_GUARD.idFromName('v1'));
    const r = await stub.fetch('https://guard/guest', {
      method: 'POST',
      body: JSON.stringify({
        op: 'guestRoom',
        guest,
        max: Number(env.GUEST_MAX) || 300,
      }),
    });
    return r.ok;
  } catch {
    return true;
  }
}

/** Give the reserved slot back when the write did not store anything. */
async function releaseGuest(env, guest) {
  if (!env.UPLOAD_GUARD) return;
  try {
    const stub = env.UPLOAD_GUARD.get(env.UPLOAD_GUARD.idFromName('v1'));
    await stub.fetch('https://guard/guest', {
      method: 'POST',
      body: JSON.stringify({ op: 'guestRelease', guest }),
    });
  } catch {
    /* fail-open: an over-counted guest can retry tomorrow */
  }
}

/** Ask the guard whether another clip still fits. Fail-open on any error. */
async function videoRoom(env, size) {
  if (!env.UPLOAD_GUARD) return true;
  try {
    const stub = env.UPLOAD_GUARD.get(env.UPLOAD_GUARD.idFromName('v1'));
    const r = await stub.fetch('https://guard/check', {
      method: 'POST',
      body: JSON.stringify({
        op: 'videoRoom',
        size,
        budgetMb: Number(env.VIDEO_BUDGET_MB) || 4000,
      }),
    });
    return r.ok;
  } catch {
    return true;
  }
}

/** Record the bytes of a stored clip (best effort; a miss only over-books). */
async function addVideoBytes(env, size) {
  if (!env.UPLOAD_GUARD) return;
  try {
    const stub = env.UPLOAD_GUARD.get(env.UPLOAD_GUARD.idFromName('v1'));
    await stub.fetch('https://guard/check', {
      method: 'POST',
      body: JSON.stringify({ op: 'addVideo', size }),
    });
  } catch {
    /* never fail an upload because the counter did not update */
  }
}

/**
 * Upload guard: a token window per IP, held in memory inside one Durable Object.
 *
 * Defaults are deliberately loose (2 000 uploads per 5 minutes per IP) because
 * every guest on the venue wifi shares one address. The guard exists to stop a
 * runaway client, not to police a wedding.
 */
export class UploadGuard {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.buckets = new Map();
  }

  async fetch(request) {
    const body = await request.json().catch(() => ({}));
    const env = this.env || {};

    // Video budget: a photo wall survives 10 GB, a video wall does not. Tracked
    // here because this object is the only single-threaded place a counter can
    // live without races.
    // Daily read budget: one integer, reset when the UTC day changes. Stops a
    // single actor from burning the Worker request allowance before the event.
    if (body.op === 'readRoom') {
      const max = Number(body.max) || Number(env.READ_BUDGET_DAY) || 40000;
      const day = new Date().toISOString().slice(0, 10);
      const stored = (await this.state.storage.get('reads')) || { day, n: 0 };
      const cur = stored.day === day ? stored : { day, n: 0 };
      // Only an allowed read spends the budget. A refused request must not write
      // storage or push the counter further: otherwise a client that keeps polling
      // can never recover before the UTC midnight reset. There is no other await
      // between the read and the write, so the object's storage gate keeps the
      // increment atomic against concurrent requests.
      const ok = cur.n < max;
      if (ok) {
        cur.n += 1;
        await this.state.storage.put('reads', cur);
      }
      const midnight = Date.UTC(
        Number(day.slice(0, 4)),
        Number(day.slice(5, 7)) - 1,
        Number(day.slice(8, 10)) + 1
      );
      const wait = Math.max(1, Math.ceil((midnight - Date.now()) / 1000));
      return new Response(JSON.stringify({ ok, used: cur.n, max }), {
        status: ok ? 200 : 429,
        headers: { 'content-type': 'application/json', 'retry-after': String(wait) },
      });
    }

    if (body.op === 'guestRoom') {
      const max = Number(body.max) || Number(env.GUEST_MAX) || 300;
      const day = new Date().toISOString().slice(0, 10);
      const name = String(body.guest || '').slice(0, 40).toLowerCase();
      const key = `guest:${day}:${name}`;
      const used = Number((await this.state.storage.get(key)) || 0);
      const ok = used < max;
      if (ok) await this.state.storage.put(key, used + 1);
      return new Response(JSON.stringify({ ok, used: used + (ok ? 1 : 0), max, day }), {
        status: ok ? 200 : 429,
        headers: {
          'content-type': 'application/json',
          'retry-after': String(secondsToUtcMidnight()),
        },
      });
    }

    if (body.op === 'guestRelease') {
      const day = new Date().toISOString().slice(0, 10);
      const name = String(body.guest || '').slice(0, 40).toLowerCase();
      const key = `guest:${day}:${name}`;
      const used = Number((await this.state.storage.get(key)) || 0);
      const next = Math.max(0, used - 1);
      await this.state.storage.put(key, next);
      return new Response(JSON.stringify({ ok: true, used: next }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (body.op === 'videoRoom' || body.op === 'addVideo') {
      const budget = (Number(body.budgetMb) || Number(env.VIDEO_BUDGET_MB) || 4000) * 1024 * 1024;
      const used = Number((await this.state.storage.get('videoBytes')) || 0);
      if (body.op === 'addVideo') {
        const next = used + (Number(body.size) || 0);
        await this.state.storage.put('videoBytes', next);
        return new Response(JSON.stringify({ ok: true, used: next, budget }), {
          status: 200, headers: { 'content-type': 'application/json' },
        });
      }
      const size = Number(body.size) || 0;
      const ok = used + size <= budget;
      return new Response(JSON.stringify({ ok, used, budget, size }), {
        status: ok ? 200 : 507, headers: { 'content-type': 'application/json' },
      });
    }

    const { ip = 'unknown' } = body;
    const max = Number(body.max) || Number(env.UPLOAD_MAX) || 2000;
    const windowMs = (Number(body.windowS) || Number(env.UPLOAD_WINDOW_S) || 300) * 1000;
    const now = Date.now();
    let b = this.buckets.get(ip);
    if (!b || now - b.start > windowMs) {
      b = { start: now, n: 0 };
      this.buckets.set(ip, b);
    }
    b.n += 1;
    if (this.buckets.size > 4000) {
      for (const [k, v] of this.buckets) if (now - v.start > windowMs) this.buckets.delete(k);
    }
    return new Response(JSON.stringify({ ok: b.n <= max, n: b.n, max }), {
      status: b.n <= max ? 200 : 429,
      headers: { 'content-type': 'application/json' },
    });
  }
}

function mb(v, fallback) {
  const n = Number(v);
  return (Number.isFinite(n) && n > 0 ? n : fallback) * 1024 * 1024;
}

function expired(env) {
  if (!env.EXPIRES_AT) return false;
  const t = Date.parse(env.EXPIRES_AT);
  return Number.isFinite(t) && Date.now() > t;
}

/**
 * The upload window closes before the album does.
 *
 * The couple wanted photos only for the first week after the event, but the
 * album itself stays readable much longer, so the two dates are separate clocks.
 * Empty means "same as the album": no extra cutoff.
 */
function uploadClosed(env) {
  if (!env.UPLOAD_UNTIL) return false;
  const t = Date.parse(env.UPLOAD_UNTIL);
  return Number.isFinite(t) && Date.now() > t;
}

function authOk(env, url) {
  if (!env.EVENT_CODE) return true;
  const given = url.searchParams.get('e') || '';
  return safeEqual(given, env.EVENT_CODE);
}

/** Constant-time string compare; length mismatch returns false without leaking. */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/* ------------------------------------------------------- auth failure guard */

/**
 * Anti-automation for the two shared secrets (ASVS 2.4.1 / 6.3.1, WSTG-ATHN-03).
 *
 * The counter lives in the isolate, so it is cheap and needs no Durable Object
 * call on the hot path. It is therefore per-isolate, not global: the durable
 * layer is a Cloudflare rate limiting rule at the edge, which is documented in
 * docs/SECURITY.md. Fail-open by construction (no storage, no network).
 */
const AUTH_FAILS = new Map();

function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || 'unknown';
}

function authMax(env) {
  return Number(env.AUTH_FAIL_MAX) || 30;
}

function authWindowMs(env) {
  return (Number(env.AUTH_FAIL_WINDOW_S) || 300) * 1000;
}

function authBlockMs(env) {
  return (Number(env.AUTH_BLOCK_S) || 300) * 1000;
}

function authBlocked(request, env) {
  const ip = clientIp(request);
  const entry = AUTH_FAILS.get(ip);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.until && entry.until > now) return Math.ceil((entry.until - now) / 1000);
  if (now - entry.start > authWindowMs(env)) AUTH_FAILS.delete(ip);
  return 0;
}

function noteAuthFailure(request, env) {
  const ip = clientIp(request);
  const now = Date.now();
  let entry = AUTH_FAILS.get(ip);
  if (!entry || now - entry.start > authWindowMs(env)) entry = { start: now, n: 0, until: 0 };
  entry.n += 1;
  if (entry.n >= authMax(env)) entry.until = now + authBlockMs(env);
  AUTH_FAILS.set(ip, entry);
  if (AUTH_FAILS.size > 5000) {
    for (const [key, value] of AUTH_FAILS) {
      if (value.until && value.until < now) AUTH_FAILS.delete(key);
    }
  }
}

function noteAuthSuccess(request) {
  AUTH_FAILS.delete(clientIp(request));
}

function needsAuth(path) {
  return path.startsWith('/api/') || path.startsWith('/i/');
}



/* ---------------------------------------------------------------- handlers */

async function handleConfig(env, url) {
  if (expired(env)) return json({ expired: true }, 410);
  if (!authOk(env, url)) return json({ error: 'bad_code' }, 403);
  return json(
    {
      title: env.EVENT_TITLE || 'Shared Album',
      names: env.EVENT_NAMES || '',
      date: env.EVENT_DATE || '',
      expiresAt: env.EXPIRES_AT || '',
      uploadUntil: env.UPLOAD_UNTIL || '',
      canUpload: !uploadClosed(env),
      maxPhotoMb: Math.round(mb(env.MAX_PHOTO_MB, 12) / 1048576),
      maxVideoMb: Math.round(mb(env.MAX_VIDEO_MB, 80) / 1048576),
      // iPhone .mov clips are HEVC, which Chromium cannot decode; off by default
      allowMov: String(env.ALLOW_MOV || '') === '1',
      // '' keeps the shipped palette; a demo deployment can ask for another theme
      theme: env.THEME || '',
      // one strip theme per event: booth | polaroid | negative | news | khanmak | neon
      stripTheme: env.STRIP_THEME || '',
      // one booth skin per event: classic | instant | darkroom | newsstand | khanmak | arcade
      boothSkin: env.BOOTH_SKIN || '',
      // demo builds only: let the visitor try every booth
      boothPicker: String(env.BOOTH_PICKER || '') === '1',
      // the organiser's own line at the foot of the strip; '' keeps the theme default
      stripFooter: env.STRIP_FOOTER || ''
    },
    200,
    // only changes on deploy, so one request per device per 10 minutes is enough
    'public, max-age=600'
  );
}

async function handleUpload(request, env, url) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (expired(env)) return json({ error: 'expired' }, 410);
  if (!authOk(env, url)) return json({ error: 'bad_code' }, 403);

  if (uploadClosed(env)) {
    return json({ error: 'upload_closed', uploadUntil: env.UPLOAD_UNTIL || '' }, 410);
  }

  const kind = url.searchParams.get('kind') || '';
  if (!Object.prototype.hasOwnProperty.call(SUFFIX, kind)) {
    return json({ error: 'bad_kind' }, 400);
  }

  const id = (url.searchParams.get('id') || '').toLowerCase();
  if (!/^[a-z0-9-]{8,40}$/.test(id)) return json({ error: 'bad_id' }, 400);

  const ext = (url.searchParams.get('ext') || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!ext || ext.length > 5) return json({ error: 'bad_ext' }, 400);

  const guest = (url.searchParams.get('name') || '').slice(0, 40);
  // guest-chosen frame (see docs/DESIGN.md §3.1); anything else falls back to "auto"
  const frameParam = (url.searchParams.get('frame') || '').toLowerCase();
  const frame = /^v[0-6]$/.test(frameParam) ? frameParam : '';

  const ct = request.headers.get('content-type') || '';
  if (!/^(image|video)\//i.test(ct)) return json({ error: 'bad_type' }, 415);

  const declared = Number(request.headers.get('content-length') || 0);
  if (!declared) return json({ error: 'length_required' }, 411);

  const isVideo = kind === 'video';
  const limit = isVideo ? mb(env.MAX_VIDEO_MB, 80) : mb(env.MAX_PHOTO_MB, 12);
  if (declared > limit) {
    return json({ error: 'too_large', limitBytes: limit }, 413);
  }

  const key = `m/${id}${SUFFIX[kind]}.${ext}`;

  // A file must be what it says it is. The content-type header is written by the
  // browser from the extension, so "notes.txt" renamed "photo.jpg" used to store
  // fine and then show as an empty tile. 32 bytes settle it without buffering
  // the body: the stream is split, the head is read, the rest goes to R2.
  const sniffed = await sniffBody(request);
  const allowed = {
    photo: ['jpeg', 'png', 'webp', 'heic'],
    thumb: ['jpeg', 'png', 'webp'],
    poster: ['jpeg', 'png'],
    video: ['mp4', 'webm'],
  }[kind] || [];
  if (!allowed.includes(sniffed.type)) {
    if (sniffed.body && sniffed.body.cancel) await sniffed.body.cancel().catch(() => {});
    return json({ error: 'bad_type', sniffed: sniffed.type }, 415);
  }

  // Pixel-flood guard (ASVS 5.2.6). The client resizes to 2048 px on the long
  // edge, so a real upload is far below the ceiling; a crafted 12 MB JPEG that
  // declares 60000 x 60000 is not. Unknown dimensions stay fail-open.
  if (!isVideo && sniffed.size) {
    const pixels = sniffed.size.width * sniffed.size.height;
    const maxPixels = Number(env.MAX_PIXELS) || 50_000_000;
    if (pixels > maxPixels) {
      if (sniffed.body && sniffed.body.cancel) await sniffed.body.cancel().catch(() => {});
      return json({
        error: 'too_many_pixels',
        maxPixels,
        width: sniffed.size.width,
        height: sniffed.size.height,
      }, 413);
    }
  }

  // Coarse abuse guard. Deliberately generous and fail-open: at the party every
  // guest behind the venue's wifi shares one public IP, so a tight per-IP limit
  // would block the room. See docs/SECURITY.md.
  const guarded = await allowUpload(env, request);
  if (!guarded) {
    // A rate limit is not "the album is full for today": say what it is and when
    // to try again, so the guest waits instead of giving up.
    return jsonRetry({ error: 'too_fast', retryAfter: 60 }, 429, 60);
  }

  // Clips are what fill a 10 GB bucket: 650 guests x one 70 MB clip is 45 GB.
  // Photos are cheap, so only videos are budgeted (default 4 GB), fail-open.
  const isVideoMain = kind === 'video';
  if (isVideoMain && !(await videoRoom(env, declared))) {
    return json({ error: 'video_full', limitMb: Number(env.VIDEO_BUDGET_MB) || 4000 }, 507);
  }

  // Test hook: R2 has no way to fill a bucket on demand, so the storage-full
  // answer (507) can only be exercised by asking for it explicitly.
  if (String(env.SIMULATE_STORAGE_FULL || '') === '1') {
    return json({ error: 'storage_full' }, 507);
  }

  // Reserve the guest slot last, then release it on every failed write, so a
  // retry that ends in 412 does not burn the daily allowance (ASVS 5.2.4).
  // Name-based, fail-open, and soft under parallel writes.
  const isMain = kind === 'photo' || kind === 'video';
  let guestReserved = false;
  if (isMain && guest) {
    if (!(await allowGuest(env, guest))) {
      const wait = secondsToUtcMidnight();
      return jsonRetry({ error: 'guest_limit', retryAfter: wait }, 429, wait);
    }
    guestReserved = true;
  }

  try {
    // Ids are visible to every guest in /api/list, so a plain put would let any
    // guest replace another guest's photo. If-None-Match: * is evaluated by R2
    // against the existing key, so a retry of the guest's own upload still lands
    // and a second writer gets 412 Precondition Failed instead of overwriting.
    const stored = await env.BUCKET.put(key, sniffed.body, {
      onlyIf: new Headers({ 'if-none-match': '*' }),
      httpMetadata: { contentType: ct, cacheControl: CACHE_IMMUTABLE },
      customMetadata: {
        guest: guest || 'Guest',
        kind,
        ts: String(Date.now()),
        frame,
      },
    });
    if (!stored) {
      if (guestReserved) await releaseGuest(env, guest);
      return json({ error: 'precondition_failed' }, 412);
    }
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (guestReserved) await releaseGuest(env, guest);
    // R2 refuses the write when the account has no room left. That is not a
    // duplicate id, and telling the guest to try again would be a lie.
    if (/capacity|storage|quota|exceeded|limit/i.test(msg)) {
      return json({ error: 'storage_full' }, 507);
    }
    // two requests with the same id can collide; the client treats 412 as stored
    return json({ error: 'precondition_failed', detail: msg.slice(0, 120) }, 412);
  }

  if (isVideoMain) await addVideoBytes(env, declared);

  return json({ ok: true, key, url: mediaUrl(env, key) });
}

async function handleList(env, url) {
  if (expired(env)) return json({ expired: true }, 410);
  if (!authOk(env, url)) return json({ error: 'bad_code' }, 403);
  if (!(await allowRead(env))) return jsonRetry({ error: 'too_busy' }, 429, 60);

  const cursor = url.searchParams.get('cursor') || undefined;
  // ~60 photos per page (180 objects). The old page held ~300 photos, so a guest
  // opening the album fired 300 Worker requests at once; 650 guests x 300 = 195k
  // requests, double the free 100k/day. One list call per page also uses fewer
  // R2 operations than the previous 5-call loop.
  const PAGE_OBJECTS = 180;
  let res;
  try {
    res = await env.BUCKET.list({
      prefix: 'm/',
      limit: PAGE_OBJECTS,
      cursor,
      include: ['customMetadata'],
    });
  } catch (e) {
    // a cursor saved before the bucket changed comes back as error 10023; the
    // guest just needs a fresh first page instead of a 500
    if (cursor) {
      res = await env.BUCKET.list({ prefix: 'm/', limit: PAGE_OBJECTS, include: ['customMetadata'] });
    } else {
      throw e;
    }
  }

  // Local R2 and some edge cases return 200 with an empty page and no cursor for
  // an unusable cursor, instead of raising 10023. Treat that as stale too, so a
  // guest never sees an empty album while objects exist.
  if (cursor && !res.objects.length) {
    res = await env.BUCKET.list({ prefix: 'm/', limit: PAGE_OBJECTS, include: ['customMetadata'] });
  }
  const objects = res.objects;
  const truncated = Boolean(res.truncated);
  const next = res.cursor;

  const items = groupObjects(objects, env);

  return json({ items, cursor: next && truncated ? next : null, count: items.length });
}
/* ------------------------------------------------------- bundled thumbs */

/**
 * One request, many thumbnails.
 *
 * The album grid used to cost one Worker request per photo (15 per page), so a
 * guest opening the album once fired 15 requests, and 650 guests fired ~10,000
 * in a day — a tenth of the free 100,000/day allowance for nothing but the
 * thumbnails. `<img>` cannot ask for 15 files at once, so this endpoint does it
 * for the browser: it streams the requested thumbnails into ONE
 * `multipart/mixed` response, and the client splits it back into blobs.
 *
 *   GET /api/page?e=CODE&k=m/aaa-t.jpg,m/bbb-t.jpg,...   (max 8)
 *
 * Every part carries `x-key`, so a missing thumbnail simply drops out of the
 * response and the client falls back to a normal `/i/` request for that one.
 *
 * The URL is content-addressed (the keys are in it) and thumbnails never
 * change, so the response is immutable and the browser can keep it for a year —
 * the second visit from the same phone costs zero requests.
 */
// 8, not 15: CPU scales with the bytes copied and the free plan allows only
// 10 ms per invocation. Measured over production traffic (`wrangler tail`,
// 2026-11-16): 1 thumb avg 1.8 ms, 5 avg 4.3, 10 avg 5.5-6.5 with a 14 ms
// cold-start outlier, and a plain /api/list already costs ~4 ms. 8 keeps the
// ceiling out of reach while still turning a 15-photo page (15 requests)
// into 2.
// One archived object costs four subrequests, not two: an R2 get, the Drive
// resumable session, the Drive PUT, and the `synced/` marker write. R2 list
// calls for the scan (synced/, failed/, then m/) are extra, and a cold isolate
// also spends one on the Google token. The free plan allows 50 subrequests per
// invocation, so the batch is derived from a budget instead of guessed: 24 is
// only reachable on Workers Paid.
const SYNC_MAX_PER_RUN = 24;
const SYNC_OBJECT_COST = 4;
const SYNC_SCAN_RESERVE = 10;

/**
 * How many objects one archive run may attempt.
 *
 * The free plan is the default because this project runs on it. A paid account
 * sets `SYNC_SUBREQUEST_BUDGET` (10,000) in the dashboard and gets the full
 * 24 per run; nothing else changes.
 */
export function syncBatchLimit(env) {
  const budget = Number(env && env.SYNC_SUBREQUEST_BUDGET) || 50;
  const fromBudget = Math.floor((budget - SYNC_SCAN_RESERVE) / SYNC_OBJECT_COST);
  const wanted = Number(env && env.SYNC_BATCH) || SYNC_MAX_PER_RUN;
  return Math.max(1, Math.min(SYNC_MAX_PER_RUN, wanted, fromBudget));
}
const BUNDLE_MAX = 8;
// CPU is spent per byte sent, not per item: ~1 ms per 90 KB measured.
// These two constants are the guard rail that keeps one invocation inside
// the free plan's 10 ms ceiling even when thumbnails are unusually large.
const MAX_PART_BYTES = 200 * 1024; // one part bigger than this is not a thumb
// Total budget 620 KB (median CPU measured at 4 ms per bundle on the free plan).
// With 360 px thumbnails and a 200 KB cap per part, one bundle holds a whole page
// of 8 instead of two.
const MAX_TOTAL_BYTES = 620 * 1024; // whole response budget
const KEY_RE = /^m\/[a-z0-9-]{3,40}(-t|-p)?\.[a-z0-9]{1,5}$/;

async function handlePage(env, url) {
  if (expired(env)) return json({ expired: true }, 410);
  if (!authOk(env, url)) return json({ error: 'bad_code' }, 403);
  if (!(await allowRead(env))) return jsonRetry({ error: 'too_busy' }, 429, 60);

  const raw = url.searchParams.get('k') || '';
  if (raw.length > 1400) return json({ error: 'too_many' }, 413);

  const keys = [];
  for (const part of raw.split(',')) {
    const k = part.trim();
    if (!k || !KEY_RE.test(k) || keys.includes(k)) continue;
    keys.push(k);
    if (keys.length >= BUNDLE_MAX) break;
  }
  if (!keys.length) return json({ error: 'no_keys' }, 400);

  const boundary = 'album' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  const enc = new TextEncoder();

  // Handing 15 R2 bodies to a ReadableStream and re-enqueuing every chunk cost
  // 9-21 ms of CPU (measured with `wrangler tail`: avg 14.6 ms), over the free
  // plan's 10 ms ceiling. Concatenating into one Blob and letting the runtime
  // send it costs a fraction of that, so the parts are collected first.
  const parts = [];

  const objects = await Promise.all(
    keys.map((key) => env.BUCKET.get(key).catch(() => null))
  );

  let total = 0;
  for (let i = 0; i < keys.length; i++) {
    const obj = objects[i];
    if (!obj || !obj.body) continue;
    const size = Number(obj.size) || 0;
    if (size > MAX_PART_BYTES) continue; // full-size photo, not a thumbnail
    if (total + size > MAX_TOTAL_BYTES) break; // stay inside the CPU budget
    total += size;
    const type = (obj.httpMetadata && obj.httpMetadata.contentType) || 'image/jpeg';
    parts.push(enc.encode(`--${boundary}\r\ncontent-type: ${type}\r\nx-key: ${keys[i]}\r\n\r\n`));
    parts.push(await obj.arrayBuffer());
    parts.push(enc.encode('\r\n'));
  }
  parts.push(enc.encode(`--${boundary}--\r\n`));

  return new Response(new Blob(parts, { type: `multipart/mixed; boundary=${boundary}` }), {
    headers: {
      'content-type': `multipart/mixed; boundary=${boundary}`,
      'cache-control': CACHE_IMMUTABLE,
      ...cors(),
    },
  });
}

/* ------------------------------------------------------- platform ceilings */

/**
 * How many subrequests can ONE invocation make on this account?
 *
 * The Drive archiver pushes each object with ~4 subrequests (R2 read, token,
 * Drive start, Drive PUT) plus one marker write, and the plan caps subrequests
 * per invocation. Rather than trust a number from the docs, this endpoint makes
 * cheap `head` calls until the platform refuses and reports where it stopped.
 *
 *   GET /api/limits?n=200   (header x-sync-token: SYNC_TOKEN)
 */
async function handleLimits(request, env, url) {
  if (!env.SYNC_TOKEN || !safeEqual(request.headers.get('x-sync-token') || '', env.SYNC_TOKEN)) {
    return json({ error: 'forbidden' }, 403);
  }

  const budget = Math.max(1, Math.min(1000, Number(url.searchParams.get('n')) || 60));
  const mode = url.searchParams.get('mode') || 'r2';

  if (mode === 'fetch') {
    // The Drive leg is fetch(), which has its own per-invocation ceiling — the
    // number that decides how many files one cron run can actually archive.
    const wanted = url.searchParams.get('url') || 'https://www.cloudflare.com/cdn-cgi/trace';
    // a diagnostic that fetches whatever the caller names is an SSRF primitive
    // for whoever holds the token; only the two hosts this tool exists to probe
    const target = /^https:\/\/(www\.)?cloudflare\.com\//.test(wanted)
      ? wanted
      : 'https://www.cloudflare.com/cdn-cgi/trace';
    let attempted = 0;
    let error = '';
    const t0 = Date.now();
    for (let i = 0; i < budget; i++) {
      try {
        const r = await fetch(target, { method: 'GET', headers: { 'cache-control': 'no-store' } });
        await r.text();
        attempted++;
      } catch (e) {
        error = String((e && e.message) || e).slice(0, 160);
        break;
      }
    }
    return json({ mode: 'fetch', attempted, budget, error, ms: Date.now() - t0, target });
  }

  const page = await env.BUCKET.list({ prefix: 'm/', limit: 1 });
  const key = page.objects[0] && page.objects[0].key;
  if (!key) return json({ error: 'empty_bucket' }, 409);

  let attempted = 0;
  let error = '';
  const t0 = Date.now();
  for (let i = 0; i < budget; i++) {
    try {
      const meta = await env.BUCKET.head(key);
      if (!meta) break;
      attempted++;
    } catch (e) {
      error = String((e && e.message) || e).slice(0, 160);
      break;
    }
  }

  return json({ attempted, budget, error, ms: Date.now() - t0, key });
}

async function handleMedia(request, env, rawKey) {
  // media is read-only: anything but GET/HEAD is a mistake, not a write
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }
  const key = decodeURIComponent(rawKey);
  if (!key.startsWith('m/') || key.includes('..')) {
    return new Response('Bad key', { status: 400 });
  }
  // A shared link must stop working on the same date the album closes, even
  // though the object stays in R2 until the hand deletion or lifecycle rule.
  if (expired(env)) return json({ error: 'expired' }, 410);

  const rangeHeader = request.headers.get('range');
  const meta = await env.BUCKET.head(key);
  if (!meta) return new Response('Not found', { status: 404 });
  const size = meta.size;

  const base = new Headers();
  meta.writeHttpMetadata(base);
  base.set('etag', meta.httpEtag);
  base.set('cache-control', CACHE_IMMUTABLE);
  base.set('access-control-allow-origin', '*');
  base.set('accept-ranges', 'bytes');

  // Range support: Safari refuses to play or seek a video without 206 responses,
  // so a clip uploaded from our recorder could not be watched on an iPhone.
  // A malformed or multi-part Range is ignored (RFC 9110 §14.2 allows returning
  // the whole representation) instead of failing a request a player could retry.
  if (rangeHeader) {
    const range = parseRange(rangeHeader, size);
    if (range === 'unsatisfiable') {
      base.set('content-range', `bytes */${size}`);
      return new Response(null, { status: 416, headers: base });
    }
    if (range && range !== 'invalid') {
      const part = await env.BUCKET.get(key, {
        range: { offset: range.start, length: range.end - range.start + 1 },
      });
      if (!part) return new Response('Not found', { status: 404 });

      base.set('content-range', `bytes ${range.start}-${range.end}/${size}`);
      base.set('content-length', String(range.end - range.start + 1));
      const status = request.method === 'HEAD' ? 200 : 206;
      return new Response(request.method === 'HEAD' ? null : part.body, { status, headers: base });
    }
  }

  if (request.method === 'HEAD') {
    base.set('content-length', String(size));
    return new Response(null, { status: 200, headers: base });
  }

  const obj = await env.BUCKET.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  base.set('content-length', String(size));
  return new Response(obj.body, { headers: base });
}







