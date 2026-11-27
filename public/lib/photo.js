/**
 * Turning what the phone picked into what the album stores.
 *
 * A photo loses its metadata and is scaled to the size the album shows; a HEIC
 * becomes a JPEG through a 3 MB module that is imported only when a guest
 * actually picks one. Nothing here touches the network or the DOM, so the
 * upload queue can call it in any order it likes.
 */
import { MB, extOf } from '/util.js';
import { state } from '/lib/core.js';

export async function loadBitmap(file) {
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

export async function convertHeic(file) {
  if (!heicModule) heicModule = import('/vendor/heic-to.js');
  const { heicTo } = await heicModule;
  const blob = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 });
  if (!blob || !blob.size) throw new Error('heic empty');
  const name = String(file.name || 'photo.heic').replace(/\.[^.]+$/, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg' });
}

export async function prepPhoto(file) {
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

export async function prepVideo(file) {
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
