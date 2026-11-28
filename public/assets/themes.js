/* Showroom page: renders the six strip themes on cards, with a real download.
   The drawing itself lives in /lib/strip.js so the album can use the same code. */
import { drawStrip, STRIP_THEMES } from '/lib/strip.js';

const W = 600;
const H = 1800;
const PHOTOS = [1, 2, 3, 4].map((i) => `/art/demo/album/photo-${i}.jpg`);
const META = { names: 'Demo Couple', date: '14.02.2570' };

const cards = [...document.querySelectorAll('.card')];

async function boot() {
  const imgs = await Promise.all(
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

  cards.forEach((card) => {
    const theme = STRIP_THEMES.includes(card.dataset.theme) ? card.dataset.theme : 'booth';
    const cv = card.querySelector('canvas');
    const ctx = cv.getContext('2d');
    ctx.save();
    ctx.scale(cv.width / W, cv.height / H);
    drawStrip(ctx, theme, imgs, META, W, H);
    ctx.restore();

    const btn = card.querySelector('.dl');
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const label = btn.textContent;
      btn.textContent = 'กำลังสร้างไฟล์…';
      try {
        const out = document.createElement('canvas');
        out.width = W;
        out.height = H;
        drawStrip(out.getContext('2d'), theme, imgs, META, W, H);
        const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
        if (!blob) throw new Error('no blob');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `shared-album-theme-${theme}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      } catch {
        btn.textContent = 'สร้างไฟล์ไม่สำเร็จ';
      } finally {
        btn.disabled = false;
        setTimeout(() => {
          btn.textContent = label;
        }, 1200);
      }
    });
  });
}

boot().catch(() => {
  const note = document.querySelector('.lede');
  if (note) note.textContent = 'โหลดตัวอย่างไม่สำเร็จ ลองรีเฟรชอีกครั้ง';
});
