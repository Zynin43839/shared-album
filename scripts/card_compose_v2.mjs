/**
 * Six cards: couple artwork from the invitation + six thank-you lines.
 *
 * Placement rules learned from the first pass:
 *   • the couple must be big enough to recognise — fill the frame opening
 *   • rectangular openings use "contain" with equal margins, so the card is
 *     symmetric instead of lopsided
 *   • shaped openings (circle, heart) use "cover" anchored to the top, so faces
 *     are never cut by the shape's lower curve
 *   • the tall antique frame keeps a centred printed photo with the same margin
 *     on all four sides, and the text strips share one width
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'screenshots', 'cards', 'src');
const OUT = path.join(ROOT, 'docs', 'screenshots', 'cards');

const coupleURI = `data:image/jpeg;base64,${readFileSync(path.join(OUT, 'couple.jpg')).toString('base64')}`;
const CARD_W = 1240;
const CARD_H = 1748;

const CARDS = [
  { id: '270320', name: 'Aggrandized 6', color: '#c0a062', layout: 'block',
    names: 'Demo Couple', date: 'วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570',
    msg: 'ขอบคุณที่มาแบ่งปันวันสำคัญของเรา', who: '— คุณสมชาย' },
  { id: '338587', name: 'Antique 565', color: '#a9855a', layout: 'full',
    names: 'Rujira & Couple', date: '14 February 2027',
    msg: 'Every photo you took made the day mean more.', who: '— Khun Somchai' },
  { id: '294123', name: 'Elegant Frame 8', color: '#c0a062', layout: 'block',
    names: 'Demo Couple', date: 'วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570',
    msg: 'ดีใจที่คุณอยู่ตรงนั้น ในวันที่เราเริ่มต้นชีวิตด้วยกัน', who: '— คุณสมชาย' },
  { id: '270346', name: 'Aggrandized 32', color: '#c0a062', layout: 'block',
    names: 'Rujira & Couple', date: '14 February 2027',
    msg: 'Thank you for looking after each other all evening.', who: '— Khun Somchai' },
  { id: '263333', name: 'Frame 117', color: '#8a9a7b', layout: 'block',
    names: 'Demo Couple', date: 'วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570',
    msg: 'ขอขอบคุณจากใจจริง สำหรับการมาร่วมงานและคำอวยพร', who: '— คุณสมชาย' },
  { id: '294104', name: 'Flourish 3', color: '#c0a062', layout: 'block',
    names: 'Rujira & Couple', date: '14 February 2027',
    msg: 'This picture is complete because you are in it.', who: '— Khun Somchai' },
];

function recolour(id, color) {
  let svg = readFileSync(path.join(SRC, `${id}.svg`), 'utf8');
  svg = svg.replace(/<svg\b([^>]*)>/, (m, a) => (a.includes('fill=') ? m : `<svg${a} fill="${color}">`));
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 1200 } });
await page.goto('about:blank');

async function compose(card) {
  return page.evaluate(
    async ({ uri, coupleURI, card, CARD_W, CARD_H }) => {
      const load = (src) =>
        new Promise((res, rej) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => res(im);
          im.onerror = rej;
          im.src = src;
        });

      const frame = await load(uri);
      const photo = await load(coupleURI);
      const S = 900;

      // ---- opening + its shape
      const fc = document.createElement('canvas');
      fc.width = S;
      fc.height = S;
      fc.getContext('2d').drawImage(frame, 0, 0, S, S);
      const fpx = fc.getContext('2d').getImageData(0, 0, S, S).data;
      const clear = (i) => fpx[i * 4 + 3] <= 12;
      const centre = (S >> 1) * S + (S >> 1);

      let hole = null;
      if (clear(centre)) {
        const mask = new Uint8Array(S * S);
        const stack = [centre];
        mask[centre] = 1;
        let area = 0, minX = S, maxX = 0, minY = S, maxY = 0;
        while (stack.length) {
          const p = stack.pop();
          const x = p % S, y = (p / S) | 0;
          area += 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x > 0 && !mask[p - 1] && clear(p - 1)) { mask[p - 1] = 1; stack.push(p - 1); }
          if (x < S - 1 && !mask[p + 1] && clear(p + 1)) { mask[p + 1] = 1; stack.push(p + 1); }
          if (y > 0 && !mask[p - S] && clear(p - S)) { mask[p - S] = 1; stack.push(p - S); }
          if (y < S - 1 && !mask[p + S] && clear(p + S)) { mask[p + S] = 1; stack.push(p + S); }
        }
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const fill = area / (bw * bh); // ~1.0 rectangle, ~0.78 circle, ~0.7 heart
        if (area / (S * S) > 0.08 && area / (S * S) < 0.85) {
          const mc = document.createElement('canvas');
          mc.width = S;
          mc.height = S;
          const mctx = mc.getContext('2d');
          const md = mctx.createImageData(S, S);
          for (let i = 0; i < S * S; i += 1) {
            if (mask[i]) { md.data[i * 4] = 255; md.data[i * 4 + 1] = 255; md.data[i * 4 + 2] = 255; md.data[i * 4 + 3] = 255; }
          }
          mctx.putImageData(md, 0, 0);
          hole = { canvas: mc, bbox: { x: minX, y: minY, w: bw, h: bh }, rectangular: fill > 0.92 };
        }
      }

      const out = document.createElement('canvas');
      out.width = CARD_W;
      out.height = CARD_H;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#fbf8f3';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      const full = card.layout === 'full';
      const ART = full ? CARD_H : 1180;
      const ART_Y = full ? 0 : 250;

      const art = document.createElement('canvas');
      art.width = CARD_W;
      art.height = ART;
      const actx = art.getContext('2d');

      /** draw the photo inside a rect: 'contain' (equal margins) or 'cover' (fill, top-anchored) */
      const drawPhoto = (x, y, w, h, mode, pad = 0) => {
        const pw = w - pad * 2;
        const ph = h - pad * 2;
        const s =
          mode === 'contain'
            ? Math.min(pw / photo.naturalWidth, ph / photo.naturalHeight)
            : Math.max(pw / photo.naturalWidth, ph / photo.naturalHeight);
        const dw = photo.naturalWidth * s;
        const dh = photo.naturalHeight * s;
        const dx = x + pad + (pw - dw) / 2;
        // cover with a slight upward bias keeps faces away from the bottom curve
        const dy = mode === 'contain' ? y + pad + (ph - dh) / 2 : y + pad + (ph - dh) * 0.25;
        actx.save();
        actx.beginPath();
        actx.rect(x + pad, y + pad, pw, ph);
        actx.clip();
        actx.drawImage(photo, dx, dy, dw, dh);
        actx.restore();
      };

      if (full) {
        // one centred printed photo: same margin on all four sides
        const bh = 640;
        const bw = Math.round(bh * (photo.naturalWidth / photo.naturalHeight));
        const bx = (CARD_W - bw) / 2;
        const by = 432;
        actx.save();
        actx.fillStyle = '#ffffff';
        actx.shadowColor = 'rgba(63,82,51,0.18)';
        actx.shadowBlur = 22;
        actx.shadowOffsetY = 8;
        actx.fillRect(bx - 16, by - 16, bw + 32, bh + 32);
        actx.restore();
        drawPhoto(bx, by, bw, bh, 'contain', 6);
      } else if (hole) {
        const bx = (hole.bbox.x / S) * CARD_W;
        const by = (hole.bbox.y / S) * ART;
        const bw = (hole.bbox.w / S) * CARD_W;
        const bh = (hole.bbox.h / S) * ART;

        const pc = document.createElement('canvas');
        pc.width = Math.round(bw);
        pc.height = Math.round(bh);
        const pctx = pc.getContext('2d');
        const pad = hole.rectangular ? Math.min(bw, bh) * 0.03 : 0;
        const s = hole.rectangular
          ? Math.min((bw - pad * 2) / photo.naturalWidth, (bh - pad * 2) / photo.naturalHeight)
          : Math.max(bw / photo.naturalWidth, bh / photo.naturalHeight);
        const dw = photo.naturalWidth * s;
        const dh = photo.naturalHeight * s;
        const dx = (bw - dw) / 2;
        const dy = hole.rectangular ? (bh - dh) / 2 : (bh - dh) * 0.25;
        pctx.drawImage(photo, dx, dy, dw, dh);
        pctx.globalCompositeOperation = 'destination-in';
        pctx.drawImage(hole.canvas, hole.bbox.x, hole.bbox.y, hole.bbox.w, hole.bbox.h, 0, 0, bw, bh);
        actx.drawImage(pc, bx, by);
      } else {
        // flourish: centred photo, equal margins
        const bw = CARD_W * 0.62;
        const bh = bw * 1.15;
        const bx = (CARD_W - bw) / 2;
        const by = (ART - bh) / 2;
        drawPhoto(bx, by, bw, bh, 'contain', 0);
      }

      actx.drawImage(frame, 0, 0, CARD_W, ART);
      ctx.drawImage(art, 0, ART_Y);

      // ---- typography (symmetric blocks)
      ctx.textAlign = 'center';
      const thai = /[\u0E00-\u0E7F]/.test(card.names);
      const titleFont = thai
        ? '600 48px "Sarabun", "Noto Sans Thai", sans-serif'
        : '600 56px "Cormorant Garamond", Georgia, serif';

      const titleY = full ? 300 : 118;
      ctx.fillStyle = '#3f5233';
      ctx.font = titleFont;
      ctx.fillText(card.names, CARD_W / 2, titleY);
      ctx.fillStyle = '#6b7a5e';
      ctx.font = '400 25px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.fillText(card.date, CARD_W / 2, titleY + 58);

      const msgY = full ? 1138 : ART_Y + ART + 90;
      ctx.fillStyle = '#3f5233';
      ctx.font = '400 34px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.fillText(card.msg, CARD_W / 2, msgY);
      ctx.fillStyle = '#6b7a5e';
      ctx.font = '600 27px "Sarabun", "Noto Sans Thai", sans-serif';
      ctx.fillText(card.who, CARD_W / 2, msgY + 56);

      return out.toDataURL('image/png');
    },
    { uri: recolour(card.id, card.color), coupleURI, card, CARD_W, CARD_H }
  );
}

const results = [];
for (const c of CARDS) {
  const png = await compose(c);
  writeFileSync(path.join(OUT, `${c.id}-v2.png`), Buffer.from(png.split(',')[1], 'base64'));
  results.push({ ...c, png });
  console.log('rendered', c.id, c.name);
}

const figures = results
  .map((r, i) => `<figure><img src="${r.png}"><figcaption><b>${i + 1}. ${r.name}</b><span>${r.msg}</span></figcaption></figure>`)
  .join('');

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Sarabun:wght@400;600&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box;margin:0;padding:0}
body{background:#e6e1d7;padding:24px;width:1560px;font-family:"Sarabun",sans-serif}
h1{font:600 26px "Sarabun";color:#3f5233;margin-bottom:14px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
figure{background:#fff;padding:9px;border-radius:10px;box-shadow:0 8px 22px rgba(0,0,0,.1)}
img{width:100%;display:block}
figcaption{margin-top:7px;font-size:14px;color:#3f5233}figcaption b{display:block;font-size:15px}
figcaption span{color:#6b7a5e}</style></head><body>
<h1>6 การ์ด v2 — รูปใหญ่ขึ้น อยู่กลาง และระยะขอบเท่ากัน</h1>
<div class="grid">${figures}</div></body></html>`;

const file = path.join(OUT, 'sheet-v2.html');
writeFileSync(file, html, 'utf8');

await page.setViewportSize({ width: 1560, height: 1200 });
await page.goto('file://' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, 'sheet-v2.png'), fullPage: true });

await browser.close();
console.log('sheet:', path.join(OUT, 'sheet-v2.png'));
