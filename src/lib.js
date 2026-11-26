/**
 * Pure helpers for the album Worker.
 *
 * Kept separate from `worker.js` so they can be unit-tested without Cloudflare
 * bindings (see tests/lib.test.mjs). Nothing here touches `env` except
 * `mediaUrl`, which only reads a string.
 */

export const VIDEO_EXT = new Set(['mp4', 'mov', 'm4v', 'webm', '3gp', 'avi', 'mkv']);
export const SUFFIX = { photo: '', thumb: '-t', video: '', poster: '-p' };

/** Split `m/<id>[-t|-p].<ext>` into its parts. Returns null for a broken key. */
export function parseKey(key) {
  if (typeof key !== 'string' || !key.startsWith('m/')) return null;
  const name = key.slice(2);
  const dot = name.lastIndexOf('.');
  if (dot < 1) return null;

  let base = name.slice(0, dot);
  const ext = name.slice(dot + 1).toLowerCase();
  if (!ext) return null;

  let variant = 'main';
  if (base.endsWith('-t')) {
    variant = 'thumb';
    base = base.slice(0, -2);
  } else if (base.endsWith('-p')) {
    variant = 'poster';
    base = base.slice(0, -2);
  }

  if (!base) return null;
  return { id: base, variant, ext };
}

/** Where the browser should fetch this object from. */
export function mediaUrl(env, key) {
  const base = String((env && env.PUBLIC_MEDIA_BASE) || '').replace(/\/+$/, '');
  return base ? `${base}/${key}` : `/i/${key}`;
}

/**
 * The reverse of `mediaUrl`: `/i/m/abc-t.jpg` -> `m/abc-t.jpg`.
 *
 * Returns '' when the URL does not point at this Worker's own media route
 * (a custom media domain, a blob:, a data: URL). The album bundle can only
 * read keys from its own bucket, so callers must treat '' as "not bundleable"
 * and fall back to a normal request.
 */
export function keyFromUrl(url) {
  const s = String(url || '');
  if (!s.startsWith('/i/')) return '';
  const key = s.slice(3);
  if (!key.startsWith('m/') || key.includes('..')) return '';
  return key;
}

/**
 * Parse a Range header against a known object size.
 *
 * Returns:
 *   { start, end }   a satisfiable byte range (both inclusive)
 *   'invalid'        malformed header
 *   'unsatisfiable'  range outside the object (answer 416)
 *   null             no header
 */
export function parseRange(header, size) {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m) return 'invalid';

  const hasStart = m[1] !== '';
  const hasEnd = m[2] !== '';
  if (!hasStart && !hasEnd) return 'invalid';

  let start;
  let end;

  if (!hasStart) {
    // "bytes=-500" -> the last 500 bytes
    const suffix = Number(m[2]);
    if (suffix <= 0) return 'unsatisfiable';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = hasEnd ? Number(m[2]) : size - 1;
    if (hasEnd && end < start) return 'invalid';
    if (end >= size) end = size - 1;
  }

  if (start >= size || start > end) return 'unsatisfiable';
  return { start, end };
}

/**
 * Read pixel dimensions from the first bytes of an image.
 *
 * Covers JPEG (SOF markers), PNG (IHDR) and WebP (VP8X, VP8, VP8L). Returns
 * null when the format is unknown or the header was not inside the probe, and
 * the caller must treat null as "cannot judge", never as "too large".
 */
export function imageSize(bytes) {
  if (!bytes || bytes.length < 12) return null;
  const b = bytes;

  // PNG: 89 50 4E 47 0D 0A 1A 0A, then IHDR length/type, width and height.
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b.length >= 24) {
    if (String.fromCharCode(b[12], b[13], b[14], b[15]) !== 'IHDR') return null;
    const w = (b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0;
    const h = (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0;
    return w && h ? { width: w, height: h } : null;
  }

  // JPEG: walk the marker chain to a Start Of Frame segment.
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const marker = b[i + 1];
      if (marker === 0xd8 || marker === 0xd9) { i += 2; continue; }
      const len = (b[i + 2] << 8) | b[i + 3];
      if (len < 2) return null;
      const isSof = marker >= 0xc0 && marker <= 0xcf &&
        marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) {
        const h = (b[i + 5] << 8) | b[i + 6];
        const w = (b[i + 7] << 8) | b[i + 8];
        return w && h ? { width: w, height: h } : null;
      }
      i += 2 + len;
    }
    return null;
  }

  // WebP: RIFF....WEBP
  if (String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF' &&
      String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP') {
    const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (chunk === 'VP8X' && b.length >= 30) {
      const w = 1 + (b[24] | b[25] << 8 | b[26] << 16);
      const h = 1 + (b[27] | b[28] << 8 | b[29] << 16);
      return { width: w, height: h };
    }
    if (chunk === 'VP8 ' && b.length >= 30) {
      // Lossy: frame tag at 20, then 14-bit width and height at 26 and 28.
      const w = (b[26] | b[27] << 8) & 0x3fff;
      const h = (b[28] | b[29] << 8) & 0x3fff;
      return w && h ? { width: w, height: h } : null;
    }
    if (chunk === 'VP8L' && b.length >= 25) {
      const bits = b[21] | b[22] << 8 | b[23] << 16 | b[24] << 24;
      const w = 1 + (bits & 0x3fff);
      const h = 1 + ((bits >> 14) & 0x3fff);
      return { width: w, height: h };
    }
  }
  return null;
}

/** Group a page of R2 objects into album items, newest first. */
export function groupObjects(objects, env) {
  const map = new Map();

  for (const o of objects) {
    const p = parseKey(o.key);
    if (!p) continue;

    let item = map.get(p.id);
    if (!item) {
      const metaTs = Number(o.customMetadata && o.customMetadata.ts);
      item = {
        id: p.id,
        // ids are timestamp-inverted so that R2's ascending key order yields
        // newest-first; the real upload time therefore comes from metadata
        ts: (Number.isFinite(metaTs) && metaTs > 0 ? metaTs : 0)
          || Number(o.uploaded)
          || Number(String(p.id).split('-')[0])
          || 0,
        guest: '',
        type: 'photo',
        size: 0,
        frame: '',
      };
      map.set(p.id, item);
    }

    if (p.variant === 'thumb') item.thumb = o.key;
    else if (p.variant === 'poster') item.poster = o.key;
    else {
      item.file = o.key;
      item.size = o.size || 0;
      item.type = VIDEO_EXT.has(p.ext) ? 'video' : 'photo';
    }

    const g = o.customMetadata && o.customMetadata.guest;
    if (g && !item.guest) item.guest = g;
    const f = o.customMetadata && o.customMetadata.frame;
    if (f && !item.frame) item.frame = f;
  }

  return [...map.values()]
    .filter((it) => it.file)
    .sort((a, b) => b.ts - a.ts)    .map((it) => ({
      id: it.id,
      ts: it.ts,
      guest: it.guest || 'Guest',
      type: it.type,
      size: it.size,
      frame: it.frame || '',
      url: mediaUrl(env, it.file),
      thumb: it.thumb
        ? mediaUrl(env, it.thumb)
        : it.type === 'video'
          ? (it.poster ? mediaUrl(env, it.poster) : '')
          : mediaUrl(env, it.file),
    }));
}
