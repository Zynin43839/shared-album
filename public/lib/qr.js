/**
 * The event QR: the thing the organizer prints and stands on the table.
 *
 * The encoder is vendored (public/vendor/qrcode.js, MIT, Kazuhiko Arase) because
 * the app has no build step and no network at the venue. This module only turns
 * a URL into a quiet-zone canvas and a download.
 */
import { saveBlob } from '/lib/core.js';

const INK = '#22302a';

export function drawQr(canvas, url, { size = 640, quiet = 4 } = {}) {
  if (!window.qrcode) throw new Error('qr encoder missing');
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();

  const count = qr.getModuleCount();
  const cells = count + quiet * 2;
  const scale = Math.max(1, Math.floor(size / cells));
  const px = cells * scale;

  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, px, px);
  ctx.fillStyle = INK;

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!qr.isDark(row, col)) continue;
      ctx.fillRect((col + quiet) * scale, (row + quiet) * scale, scale, scale);
    }
  }
  return { px, modules: count };
}

export function eventUrl(code) {
  const base = location.origin + location.pathname;
  return code ? `${base}?e=${encodeURIComponent(code)}` : base;
}

export function downloadQr(canvas, filename = 'shared-album-qr.png') {
  canvas.toBlob((blob) => {
    if (blob) saveBlob(blob, filename);
  }, 'image/png');
}
