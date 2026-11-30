/* Keepsake Studio: live strip configurator.
   The strip drawing comes from strip.js (the same file the album uses), so the
   sample a client sees here is the artefact they will actually receive.

   Every control on this page changes the real renderer: no mockups. A control
   that cannot change the output (an organiser logo, for example) is not shown
   here; it lives in the status block as work in progress. */

import { drawStrip, STRIP_FOOTER_THEMES } from './strip.js';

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
};

// one product, three preset occasions: the occasion only changes the theme and
// the sample text, never the flow
const PRESETS = {
  wedding: { theme: 'booth', names: 'พิมพ์ชนก & สมชาย', date: '14.02.2570', footer: 'THE SHARED ALBUM' },
  birthday: { theme: 'neon', names: 'HAPPY BIRTHDAY NAN', date: '22.08.2570', footer: 'NAN TURNS 30' },
  party: { theme: 'news', names: 'ACME ANNUAL PARTY', date: '05.12.2570', footer: 'ACME CO., LTD.' },
};

let photos = [];

function paint(target) {
  const w = target.canvas.width;
  const h = target.canvas.height;
  target.save();
  target.scale(w / W, h / H);
  drawStrip(
    target,
    state.theme,
    photos,
    { names: state.names, date: state.date, guest: '', footer: state.footer },
    W,
    H
  );
  target.restore();
}

function redraw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  paint(ctx);
}

function download() {
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  paint(out.getContext('2d'));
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
    $('#hint').textContent = 'ดาวน์โหลดตัวอย่างแล้ว ลองส่งให้ลูกค้าดูได้เลย';
  }, 'image/png');
}

// two themes have no footer slot; the field says so instead of silently doing
// nothing, which is the whole reason this field used to be a lie
function syncFooterField() {
  const input = $('#footer');
  const hint = $('#hint');
  const supported = STRIP_FOOTER_THEMES.includes(state.theme);
  input.disabled = !supported;
  hint.classList.toggle('is-warn', !supported);
  hint.textContent = supported
    ? 'แก้ช่องไหน ตัวอย่างเปลี่ยนทันที'
    : 'ธีมนี้ไม่มีแถบท้าย ระบบใช้ข้อความมาตรฐานของธีม';
}

function syncChips(presetName) {
  for (const chip of document.querySelectorAll('.chip')) {
    const on = chip.dataset.preset === presetName;
    chip.classList.toggle('is-on', on);
    chip.setAttribute('aria-pressed', String(on));
  }
}

function applyPreset(name) {
  const preset = PRESETS[name];
  if (!preset) return;
  Object.assign(state, preset);
  $('#names').value = preset.names;
  $('#date').value = preset.date;
  $('#theme').value = preset.theme;
  $('#footer').value = preset.footer;
  syncChips(name);
  syncFooterField();
  redraw();
}

function bind() {
  $('#names').addEventListener('input', (e) => {
    state.names = e.target.value.trim() || 'Demo Couple';
    syncChips(null);
    redraw();
  });
  $('#date').addEventListener('input', (e) => {
    state.date = e.target.value.trim();
    syncChips(null);
    redraw();
  });
  $('#footer').addEventListener('input', (e) => {
    state.footer = e.target.value.trim();
    syncChips(null);
    redraw();
  });
  $('#theme').addEventListener('change', (e) => {
    state.theme = e.target.value;
    syncChips(null);
    syncFooterField();
    redraw();
  });
  $('#download').addEventListener('click', download);
  for (const chip of document.querySelectorAll('.chip')) {
    chip.addEventListener('click', () => applyPreset(chip.dataset.preset));
  }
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
  syncFooterField();
  redraw();
}

boot().catch(() => {
  const hint = $('#hint');
  hint.classList.add('is-warn');
  hint.textContent = 'โหลดภาพตัวอย่างไม่สำเร็จ ลองรีเฟรช';
});
