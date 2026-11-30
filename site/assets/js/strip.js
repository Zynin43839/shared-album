/**
 * Copy of public/lib/strip.js, served statically so this page can render the same
 * six themes without calling the Worker. scripts/case_site_test.mjs fails if the
 * two files ever differ.
 */
/**
 * The six strip themes, drawn on a canvas so the preview and the download are
 * the same code. Shared by the showroom page and the album's download menu.
 *
 * drawStrip(ctx, theme, imgs, meta) paints into a W x H canvas where W/H come
 * from the caller; everything is expressed as a fraction of W so the same
 * drawing works at 300 px on a card and at 600 px in a download.
 */

const SERIF = '"Show Serif", Georgia, serif';
const SANS = '"Show Sans", system-ui, sans-serif';

function cover(ctx, img, x, y, w, h, filter = 'none') {
  ctx.save();
  ctx.filter = filter;
  const r = Math.max(w / img.width, h / img.height);
  const dw = img.width * r;
  const dh = img.height * r;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function dots(ctx, x, y0, y1, step, colour) {
  ctx.fillStyle = colour;
  for (let y = y0; y <= y1; y += step) {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const STRIP_THEMES = ['booth', 'polaroid', 'negative', 'news', 'khanmak', 'neon'];

export function drawStrip(ctx, theme, imgs, meta = {}, W = 600, H = 1800) {
  const names = meta.names || 'Demo Couple';
  const date = meta.date || '';
  const guest = meta.guest || '';
  const fit = (top, bottom, gap) => Math.floor((H - top - bottom - gap * 3) / 4);
  const draw = DRAW[theme] || DRAW.booth;
  draw({ ctx, imgs, W, H, names, date, guest, fit, cover, dots });
}

const DRAW = {
  booth({ ctx, imgs, W, H, names, date, fit, cover, dots }) {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#22302a';
    ctx.font = `600 ${Math.round(W * 0.05)}px ${SERIF}`;
    ctx.textBaseline = 'top';
    ctx.fillText(names, W * 0.067, H * 0.024);
    ctx.font = `400 ${Math.round(W * 0.028)}px ${SANS}`;
    ctx.fillStyle = '#5a6a60';
    ctx.textAlign = 'right';
    ctx.fillText(date, W - W * 0.067, H * 0.029);
    ctx.textAlign = 'left';

    dots(ctx, W * 0.027, H * 0.06, H * 0.95, H * 0.0145, 'rgba(34,48,42,.35)');
    dots(ctx, W - W * 0.027, H * 0.06, H * 0.95, H * 0.0145, 'rgba(34,48,42,.35)');

    const size = fit(H * 0.06, H * 0.04, W * 0.027);
    imgs.forEach((img, i) => {
      const y = H * 0.06 + i * (size + W * 0.027);
      cover(ctx, img, (W - size) / 2, y, size, size);
      ctx.strokeStyle = 'rgba(34,48,42,.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect((W - size) / 2, y, size, size);
    });
    ctx.fillStyle = '#5a6a60';
    ctx.font = `400 ${Math.round(W * 0.025)}px ${SANS}`;
    ctx.fillText('THE SHARED ALBUM', W * 0.067, H - H * 0.034);
    ctx.textAlign = 'right';
    ctx.fillText(imgs.length + ' / 4', W - W * 0.067, H - H * 0.034);
  },

  polaroid({ ctx, imgs, W, H, cover }) {
    ctx.fillStyle = '#efe9dd';
    ctx.fillRect(0, 0, W, H);
    const caption = ['วันแรกที่เจอกัน', 'หัวเราะทั้งวัน', 'ก่อนเข้าพิธี', 'ขอบคุณที่มา'];
    const size = W * 0.75;
    imgs.forEach((img, i) => {
      const x = W * 0.5;
      const y = H * 0.05 + i * (size * 1.02);
      ctx.save();
      ctx.translate(x, y + size / 2);
      ctx.rotate(((i % 2 ? 1.6 : -1.4) * Math.PI) / 180);
      ctx.shadowColor = 'rgba(40,32,24,.28)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#fffdf9';
      ctx.fillRect(-size / 2 - W * 0.03, -size / 2 - W * 0.03, size + W * 0.06, size + size * 0.22);
      ctx.shadowColor = 'transparent';
      cover(ctx, img, -size / 2, -size / 2, size, size);
      ctx.fillStyle = '#4a4438';
      ctx.font = `italic 400 ${Math.round(W * 0.047)}px ${SERIF}`;
      ctx.textAlign = 'center';
      ctx.fillText(caption[i] || '', 0, size / 2 + size * 0.12);
      ctx.restore();
    });
  },

  negative({ ctx, imgs, W, H, fit, cover }) {
    ctx.fillStyle = '#16120f';
    ctx.fillRect(0, 0, W, H);
    const hole = (x, y) => {
      ctx.fillStyle = '#efe9dd';
      ctx.beginPath();
      ctx.roundRect(x, y, W * 0.03, W * 0.043, 5);
      ctx.fill();
    };
    for (let y = H * 0.02; y < H - H * 0.02; y += H * 0.036) {
      hole(W * 0.02, y);
      hole(W - W * 0.05, y);
    }
    const size = fit(H * 0.05, H * 0.05, W * 0.017);
    imgs.forEach((img, i) => {
      const y = H * 0.05 + i * (size + W * 0.017);
      cover(ctx, img, (W - size) / 2, y, size, size, 'sepia(0.55) contrast(1.15) saturate(0.85)');
      ctx.fillStyle = '#e8a34a';
      ctx.font = `400 ${Math.round(W * 0.03)}px "Courier New", monospace`;
      ctx.fillText(`${11 + i}A`, W * 0.073, y + size + H * 0.016);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8d8577';
      ctx.fillText('KODAK 400', W - W * 0.073, y + size + H * 0.016);
      ctx.textAlign = 'left';
    });
  },

  news({ ctx, imgs, W, H, names, date, cover }) {
    ctx.fillStyle = '#f3ecdc';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1b1a17';
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(W * 0.09)}px ${SERIF}`;
    ctx.fillText('THE DAILY COUPLE', W / 2, H * 0.04);
    ctx.strokeStyle = '#1b1a17';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W * 0.067, H * 0.053);
    ctx.lineTo(W - W * 0.067, H * 0.053);
    ctx.moveTo(W * 0.067, H * 0.059);
    ctx.lineTo(W - W * 0.067, H * 0.059);
    ctx.stroke();
    ctx.font = `400 ${Math.round(W * 0.027)}px ${SANS}`;
    ctx.fillText(`${names} · ${date}`, W / 2, H * 0.068);
    ctx.textAlign = 'left';

    const cap = ['แขกมาถึงแต่เช้า', 'ช่วงเวลาก่อนพิธี', 'เสียงหัวเราะทั้งงาน', 'ภาพสุดท้ายของคืน'];
    const cell = W * 0.42;
    for (let i = 0; i < imgs.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = W * 0.067 + col * (cell + W * 0.027);
      const y = H * 0.09 + row * (cell + H * 0.14);
      cover(ctx, imgs[i], x, y, cell, cell);
      ctx.strokeStyle = '#1b1a17';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cell, cell);
      ctx.fillStyle = '#1b1a17';
      ctx.font = `600 ${Math.round(W * 0.032)}px ${SANS}`;
      ctx.fillText(cap[i] || '', x, y + cell + H * 0.02);
      ctx.fillStyle = '#4b4740';
      for (let l = 0; l < 6; l++) {
        ctx.fillRect(x, y + cell + H * 0.033 + l * H * 0.011, cell * (0.85 - (l % 3) * 0.13), 2.5);
      }
    }
    ctx.fillStyle = '#1b1a17';
    ctx.font = `400 ${Math.round(W * 0.025)}px ${SANS}`;
    ctx.fillText('หน้า 1 · เดอะเดลี่คู่บ่าวสาว', W * 0.067, H - H * 0.022);
  },

  khanmak({ ctx, imgs, W, H, names, date, fit, cover }) {
    ctx.fillStyle = '#fbf1dc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#b98a2e';
    ctx.lineWidth = 3;
    ctx.strokeRect(W * 0.04, H * 0.013, W * 0.92, H * 0.973);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(W * 0.057, H * 0.019, W * 0.886, H * 0.962);
    ctx.fillStyle = '#c9a34a';
    for (let x = W * 0.077; x < W - W * 0.06; x += W * 0.087) {
      for (const y of [H * 0.013, H - H * 0.013]) {
        ctx.beginPath();
        ctx.moveTo(x, y - H * 0.006);
        ctx.lineTo(x + W * 0.015, y);
        ctx.lineTo(x, y + H * 0.006);
        ctx.lineTo(x - W * 0.015, y);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = '#3b2f1d';
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(W * 0.057)}px ${SERIF}`;
    ctx.fillText(names, W / 2, H * 0.047);
    ctx.font = `400 ${Math.round(W * 0.027)}px ${SANS}`;
    ctx.fillStyle = '#7a6a4a';
    ctx.fillText(`ขันหมาก · ${date}`, W / 2, H * 0.062);
    ctx.textAlign = 'left';

    const size = fit(H * 0.078, H * 0.033, W * 0.04);
    const x = (W - size) / 2;
    imgs.forEach((img, i) => {
      const y = H * 0.078 + i * (size + W * 0.04);
      cover(ctx, img, x, y, size, size);
      ctx.strokeStyle = '#b98a2e';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, size, size);
      ctx.strokeStyle = 'rgba(185,138,46,.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 8, y + 8, size - 16, size - 16);
    });
  },

  neon({ ctx, imgs, W, H, names, date, fit, cover }) {
    ctx.fillStyle = '#0a0e17';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(120,200,255,.10)';
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += H * 0.022) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff4f9a';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#ffd7e6';
    ctx.font = `700 ${Math.round(W * 0.077)}px ${SANS}`;
    ctx.fillText(names.toUpperCase(), W / 2, H * 0.043);
    ctx.shadowColor = '#33e1ff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#bff3ff';
    ctx.font = `400 ${Math.round(W * 0.03)}px ${SANS}`;
    ctx.fillText(date, W / 2, H * 0.062);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';

    const size = fit(H * 0.078, H * 0.031, W * 0.033);
    const x = (W - size) / 2;
    imgs.forEach((img, i) => {
      const y = H * 0.078 + i * (size + W * 0.033);
      cover(ctx, img, x, y, size, size);
      ctx.save();
      ctx.shadowColor = i % 2 ? '#33e1ff' : '#ff4f9a';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = i % 2 ? '#33e1ff' : '#ff4f9a';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, size, size);
      ctx.restore();
    });
  },
};
