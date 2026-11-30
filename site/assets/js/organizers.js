/* Keepsake Studio: live strip configurator.
   The strip drawing comes from strip.js (the same file the album uses), so the
   sample a client sees here is the artefact they will actually receive. */

import { drawStrip } from './strip.js';

const W = 600;
const H = 1800;
const PHOTOS = [1, 2, 3, 4].map((i) => `/assets/img/demo/photo-${i}.jpg`);

const $ = (s) => document.querySelector(s);
const canvas = $('#strip');
const ctx = canvas.getContext('2d');

const state = {
  names: 'Demo Couple',
  date: '14.02.2570',
  theme: 'booth',
  footer: 'THE SHARED ALBUM',
  logo: null,
};

let photos = [];

function renderLogo(target, x, y, maxH) {
  if (!state.logo) return;
  const r = Math.min(maxH / state.logo.height, (maxH * 3) / state.logo.width);
  const w = state.logo.width * r;
  const h = state.logo.height * r;
  target.save();
  target.globalAlpha = 0.9;
  target.drawImage(state.logo, x - w / 2, y - h / 2, w, h);
  target.restore();
}

function paint(target, scale) {
  const w = target.canvas.width;
  const h = target.canvas.height;
  target.save();
  target.scale(w / W, h / H);
  drawStrip(
    target,
    state.theme,
    photos,
    { names: state.names, date: state.date, guest: state.footer },
    W,
    H
  );
  // the client's mark sits under the header, centred in the strip's margin
  renderLogo(target, w / 2 / (w / W), H * 0.105, H * 0.045);
  target.restore();
  void scale;
}

function redraw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  paint(ctx, 0.5);
}

function download() {
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  paint(out.getContext('2d'), 1);
  out.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keepsake-studio-${state.theme}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $('#hint').textContent = 'ดาวน์โหลดตัวอย่างแล้ว — ส่งให้ลูกค้าดูได้เลย';
  }, 'image/png');
}

function bind() {
  $('#names').addEventListener('input', (e) => {
    state.names = e.target.value.trim() || 'Demo Couple';
    redraw();
  });
  $('#date').addEventListener('input', (e) => {
    state.date = e.target.value.trim();
    redraw();
  });
  $('#footer').addEventListener('input', (e) => {
    state.footer = e.target.value.trim();
    redraw();
  });
  $('#theme').addEventListener('change', (e) => {
    state.theme = e.target.value;
    redraw();
  });
  $('#logo').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      state.logo = null;
      redraw();
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.logo = img;
      URL.revokeObjectURL(url);
      redraw();
      $('#hint').textContent = 'ใส่โลโก้บนสตริปแล้ว — ดาวน์โหลดเพื่อดูของจริง';
    };
    img.onerror = () => {
      $('#hint').textContent = 'ไฟล์นี้ใช้ไม่ได้ ลอง PNG โปร่งใส';
    };
    img.src = url;
  });
  $('#download').addEventListener('click', download);
}

async function boot() {
  photos = await Promise.all(
    PHOTOS.map(
      (src) =>
        new Promise((res, rej) => {
          const im = new Image();
          im.onload = () => res(im);
          im.onerror = rej;
          im.src = src;
        })
    )
  );
  if (document.fonts) await document.fonts.ready;
  bind();
  redraw();
}

boot().catch(() => {
  $('#hint').textContent = 'โหลดภาพตัวอย่างไม่สำเร็จ ลองรีเฟรช';
});
