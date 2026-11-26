/**
 * Final pass for the three tricky frames: masked photo + typography.
 *
 * The art (frame + masked photo) is placed in a square block with paper bands
 * above and below, so the names and the thank-you line never sit on the
 * ornament. This is the layout the real card would use.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'screenshots', 'cards', 'src');
const OUT = path.join(ROOT, 'docs', 'screenshots', 'cards');

const photoURI = `data:image/jpeg;base64,${readFileSync(path.join(OUT, 'photo.jpg')).toString('base64')}`;
const CARD_W = 1240;
const CARD_H = 1748;
const ART = 1180;          // the framed block
const ART_Y = 250;         // paper band above
const NAMES = 'Demo Couple';
const DATE = 'วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570';
const MSG = 'ขอบคุณที่ร่วมเป็นส่วนหนึ่งในวันสำคัญของเรา';
const WHO = '— คุณสมชาย';

const FRAMES = [
  { id: '263333', name: 'Frame 117 (วงกลม)', color: '#8a9a7b' },
  { id: '270346', name: 'Aggrandized 32 (หยัก)', color: '#c0a062' },
  { id: '294104', name: 'Flourish 3 (ลายม้วน)', color: '#c0a062' },
];

function recolour(id, color) {
  let svg = readFileSync(path.join(SRC, `${id}.svg`), 'utf8');
  svg = svg.replace(/<svg\b([^>]*)>/, (m, a) => (a.includes('fill=') ? m : `<svg${a} fill="${color}">`));
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 1200 } });
await page.goto('about:blank');

async function render({ uri }) {
  return page.evaluate(
    async ({ uri, photoURI, CARD_W, CARD_H, ART, ART_Y, NAMES, DATE, MSG, WHO }) => {
      const load = (src) =>
        new Promise((res, rej) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => res(im);
          im.onerror = rej;
          im.src = src;
        });
      const frame = await load(uri);
      const photo = await load(photoURI);

      const S = 900;
      const fc = document.createElement('canvas');
      fc.width = S;
      fc.height = S;
      const fctx = fc.getContext('2d');
      fctx.drawImage(frame, 0, 0, S, S);
      const px = fctx.getImageData(0, 0, S, S).data;
      const clear = (i) => px[i * 4 + 3] <= 12;

      // flood fill the opening
      const centre = (S >> 1) * S + (S >> 1);
      let hole = null;
      if (clear(centre)) {
        const mask = new Uint8Array(S * S);
        const stack = [centre];
        mask[centre] = 1;
        let n = 0, minX = S, maxX = 0, minY = S, maxY = 0;
        while (stack.length) {
          const p = stack.pop(), x = p % S, y = (p / S) | 0;
          n += 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x > 0 && !mask[p - 1] && clear(p - 1)) { mask[p - 1] = 1; stack.push(p - 1); }
          if (x < S - 1 && !mask[p + 1] && clear(p + 1)) { mask[p + 1] = 1; stack.push(p + 1); }
          if (y > 0 && !mask[p - S] && clear(p - S)) { mask[p - S] = 1; stack.push(p - S); }
          if (y < S - 1 && !mask[p + S] && clear(p + S)) { mask[p + S] = 1; stack.push(p + S); }
        }
        const cov = n / (S * S);
        if (cov > 0.08 && cov < 0.9) {
          const mc = document.createElement('canvas');
          mc.width = S;
          mc.height = S;
          const mctx = mc.getContext('2d');
          const md = mctx.createImageData(S, S);
          for (let i = 0; i < S * S; i += 1) {
            if (mask[i]) { md.data[i * 4] = 255; md.data[i * 4 + 1] = 255; md.data[i * 4 + 2] = 255; md.data[i * 4 + 3] = 255; }
          }
          mctx.putImageData(md, 0, 0);
          hole = { canvas: mc, bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
        }
      }

      const out = document.createElement('canvas');
      out.width = CARD_W;
      out.height = CARD_H;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#fbf8f3';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // art block, centred
      const ax = (CARD_W - ART) / 2;
      const art = document.createElement('canvas');
      art.width = ART;
      art.height = ART;
      const actx = art.getContext('2d');

      if (hole) {
        const bx = (hole.bbox.x / S) * ART, by = (hole.bbox.y / S) * ART;
        const bw = (hole.bbox.w / S) * ART, bh = (hole.bbox.h / S) * ART;
        const pc = document.createElement('canvas');
        pc.width = Math.round(bw);
        pc.height = Math.round(bh);
        const pctx = pc.getContext('2d');
        const s = Math.max(bw / photo.naturalWidth, bh / photo.naturalHeight);
        const dw = photo.naturalWidth * s, dh = photo.naturalHeight * s;
        pctx.drawImage(photo, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
        pctx.globalCompositeOperation = 'destination-in';
        pctx.drawImage(hole.canvas, hole.bbox.x, hole.bbox.y, hole.bbox.w, hole.bbox.h, 0, 0, bw, bh);
        actx.drawImage(pc, bx, by);
      } else {
        // no closed opening: a clean inset block of photo
        const bw = ART * 0.62, bh = ART * 0.62;
        const bx = (ART - bw) / 2, by = (ART - bh) / 2;
        const s = Math.max(bw / photo.naturalWidth, bh / photo.naturalHeight);
        const dw = photo.naturalWidth * s, dh = photo.naturalHeight * s;
        const pc = document.createElement('canvas');
        pc.width = bw; pc.height = bh;
        pc.getContext('2d').drawImage(photo, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
        actx.drawImage(pc, bx, by);
      }

      actx.drawImage(frame, 0, 0, ART, ART);
      ctx.drawImage(art, ax, ART_Y);

      // typography in the paper bands
      ctx.textAlign = 'center';
      ctx.fillStyle = '#3f5233';
      ctx.font = '600 52px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(NAMES, CARD_W / 2, 120);
      ctx.fillStyle = '#6b7a5e';
      ctx.font = '400 26px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.fillText(DATE, CARD_W / 2, 176);

      ctx.fillStyle = '#3f5233';
      ctx.font = '400 36px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.fillText(MSG, CARD_W / 2, ART_Y + ART + 90);
      ctx.fillStyle = '#6b7a5e';
      ctx.font = '600 28px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.fillText(WHO, CARD_W / 2, ART_Y + ART + 148);

      return out.toDataURL('image/png');
    },
    { uri, photoURI, CARD_W, CARD_H, ART, ART_Y, NAMES, DATE, MSG, WHO }
  );
}

const results = [];
for (const f of FRAMES) {
  const png = await render({ uri: recolour(f.id, f.color) });
  writeFileSync(path.join(OUT, `${f.id}-final.png`), Buffer.from(png.split(',')[1], 'base64'));
  results.push({ ...f, png });
  console.log('rendered', f.id, f.name);
}

const cards = results
  .map((r, i) => `<figure><img src="${r.png}"><figcaption><b>${i + 1}. ${r.name}</b><span>ตัดภาพตามรูปทรง + ข้อความในขอบกระดาษ</span></figcaption></figure>`)
  .join('');

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Sarabun:wght@400;600&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box;margin:0;padding:0}
body{background:#e9e4da;padding:26px;width:1320px;font-family:"Sarabun",sans-serif}
h1{font:600 27px "Sarabun";color:#3f5233;margin-bottom:14px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
figure{background:#fff;padding:10px;border-radius:10px;box-shadow:0 8px 22px rgba(0,0,0,.1)}
img{width:100%;display:block}
figcaption{margin-top:8px;font-size:15px;color:#3f5233}figcaption b{display:block}
figcaption span{color:#6b7a5e}</style></head><body>
<h1>3 กรอบที่เคย "ใช้ไม่ได้" — ตอนนี้ตัดภาพตามทรงได้แล้ว</h1>
<div class="grid">${cards}</div></body></html>`;

const file = path.join(OUT, 'sheet-final.html');
writeFileSync(file, html, 'utf8');
await page.setViewportSize({ width: 1320, height: 1200 });
await page.goto('file://' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, 'sheet-final.png'), fullPage: true });

await browser.close();
console.log('sheet:', path.join(OUT, 'sheet-final.png'));
