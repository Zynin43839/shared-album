/* Keepsake Studio: live strip configurator.
   The strip drawing comes from strip.js (the same file the album uses), so the
   sample a client sees here is the artefact they will actually receive.

   Every control on this page changes the real renderer: no mockups. A control
   that cannot change the output (an organiser logo, for example) is not shown
   here; it lives in the status block as work in progress.

   Selecting an occasion changes the whole page, not only the strip: the heading,
   the lede and every sample value switch together, or a company party would read
   as a wedding. */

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
  masthead: '',
};

// one product, three occasions. Each preset carries the copy that goes with the
// occasion as well as the strip values, because "เจ้าภาพ" belongs to a wedding and
// "บริษัท" belongs to a company party.
const PRESETS = {
  wedding: {
    theme: 'booth',
    names: 'พิมพ์ชนก & สมชาย',
    date: '14.02.2570',
    footer: 'THE SHARED ALBUM',
    masthead: '',
    title: 'แขกถ่ายภาพด้วยโทรศัพท์ของตน|คุณส่งมอบอัลบั้มและสตริป',
    lede: 'แขกสแกน QR กรอกชื่อ แล้วถ่ายภาพด้วยตนเอง เจ้าภาพได้รับอัลบั้มรวมภาพและสตริปของแขกแต่ละคน ไม่ต้องติดตั้งแอปและไม่ต้องมีทีมประจำหน้างาน',
  },
  birthday: {
    theme: 'neon',
    names: 'นัน · ครบ 30 ปี',
    date: '22.08.2570',
    footer: 'สุขสันต์วันเกิด',
    masthead: '',
    title: 'แขกถ่ายภาพด้วยโทรศัพท์ของตน|เจ้าของวันเกิดได้อัลบั้มและสตริป',
    lede: 'แขกสแกน QR กรอกชื่อ แล้วถ่ายภาพด้วยตนเอง เจ้าของวันเกิดได้รับอัลบั้มรวมภาพและสตริปของแขกแต่ละคน ไม่ต้องติดตั้งแอปและไม่ต้องมีทีมประจำหน้างาน',
  },
  party: {
    theme: 'news',
    names: 'ปาร์ตี้ประจำปี ACME',
    date: '05.12.2570',
    footer: 'บริษัท ACME จำกัด',
    masthead: 'THE ACME DAILY',
    title: 'แขกถ่ายภาพด้วยโทรศัพท์ของตน|บริษัทได้อัลบั้มและสตริป',
    lede: 'แขกสแกน QR กรอกชื่อ แล้วถ่ายภาพด้วยตนเอง บริษัทได้รับอัลบั้มรวมภาพและสตริปสำหรับพนักงานเพื่อใช้เป็นของที่ระลึก ไม่ต้องติดตั้งแอปและไม่ต้องมีทีมประจำหน้างาน',
  },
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
    {
      names: state.names,
      date: state.date,
      guest: '',
      footer: state.footer,
      masthead: state.masthead,
    },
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
    $('#hint').textContent = 'ดาวน์โหลดตัวอย่างแล้ว ส่งไฟล์ให้ลูกค้าพิจารณาได้';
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
    ? 'เมื่อแก้ไขช่องใด ตัวอย่างจะเปลี่ยนทันที'
    : 'ธีมนี้ไม่มีแถบท้ายสตริป ระบบจะใช้ข้อความมาตรฐานของธีม';
}

function syncChips(presetName) {
  for (const chip of document.querySelectorAll('.chip')) {
    const on = chip.dataset.preset === presetName;
    chip.classList.toggle('is-on', on);
    chip.setAttribute('aria-pressed', String(on));
  }
}

function syncCopy(preset) {
  const title = preset.title.split('|');
  $('#heroTitle').innerHTML = title.join('<br>');
  $('#heroLede').textContent = preset.lede;
}

function applyPreset(name) {
  const preset = PRESETS[name];
  if (!preset) return;
  Object.assign(state, {
    theme: preset.theme,
    names: preset.names,
    date: preset.date,
    footer: preset.footer,
    masthead: preset.masthead,
  });
  $('#names').value = preset.names;
  $('#date').value = preset.date;
  $('#theme').value = preset.theme;
  $('#footer').value = preset.footer;
  syncCopy(preset);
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

const MAIL = 'oranut43939@gmail.com';

// A mailto: link does nothing on a machine with no default mail client, which is
// most desktops. The panel shows the address so the visitor can always copy it,
// and offers the Gmail web composer as the path that works in a browser. The
// mailto href stays on every link, so the page still works without JavaScript.
function bindQuote() {
  const dlg = $('#quoteDialog');
  if (!dlg || typeof dlg.showModal !== 'function') return;

  const gmail = $('#quoteGmail');
  const mailto = $('#quoteMailto');
  const status = $('#quoteStatus');

  const open = (subject) => {
    const su = encodeURIComponent(subject || 'ขอใบเสนอราคา Keepsake Studio');
    gmail.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${MAIL}&su=${su}`;
    mailto.href = `mailto:${MAIL}?subject=${su}`;
    status.textContent = '';
    dlg.showModal();
  };

  for (const link of document.querySelectorAll('.js-quote')) {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      open(link.dataset.subject);
    });
  }

  $('#quoteCopy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(MAIL);
      status.textContent = `คัดลอก ${MAIL} แล้ว`;
    } catch {
      status.textContent = 'คัดลอกอัตโนมัติไม่ได้ กรุณาเลือกข้อความด้านบนแล้วคัดลอกเอง';
    }
  });

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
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
  bindQuote();
  applyPreset('wedding');
  redraw();
}

boot().catch(() => {
  const hint = $('#hint');
  hint.classList.add('is-warn');
  hint.textContent = 'ไม่สามารถโหลดภาพตัวอย่างได้ กรุณารีเฟรชหน้า';
});
