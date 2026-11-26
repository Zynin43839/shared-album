/**
 * Shape-aware placement: the photo is clipped to the frame's real opening.
 *
 * The opening is found by flood-filling transparency from the centre of the
 * rasterised SVG. If that region is a sensible size, the photo is drawn to fill
 * it and masked by it — so a circular medallion gets a round photo and a
 * scalloped frame gets a scalloped photo. If there is no closed opening (just a
 * flourish), the code falls back to a rectangular inset.
 *
 * Output: docs/screenshots/cards/<id>-shape.png
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'screenshots', 'cards', 'src');
const OUT = path.join(ROOT, 'docs', 'screenshots', 'cards');
mkdirSync(OUT, { recursive: true });

const photoURI = `data:image/jpeg;base64,${readFileSync(path.join(OUT, 'photo.jpg')).toString('base64')}`;

const FRAMES = [
  { id: '294123', name: 'Elegant Frame 8', color: '#c0a062', fit: 'contain' },
  { id: '294104', name: 'Flourish 3', color: '#c0a062', fit: 'contain' },
  { id: '270346', name: 'Aggrandized 32', color: '#c0a062', fit: 'contain' },
  { id: '270320', name: 'Aggrandized 6', color: '#c0a062', fit: 'contain' },
  { id: '263333', name: 'Frame 117', color: '#8a9a7b', fit: 'contain' },
  { id: '338587', name: 'Antique 565', color: '#a9855a', fit: 'cover' },
];

const CARD_W = 1240;
const CARD_H = 1748;

function recolour(id, color) {
  let svg = readFileSync(path.join(SRC, `${id}.svg`), 'utf8');
  svg = svg.replace(/<svg\b([^>]*)>/, (m, attrs) =>
    attrs.includes('fill=') ? m : `<svg${attrs} fill="${color}">`
  );
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
await page.goto('about:blank');

// Build the composed card image entirely in the browser and return a data URL.
async function compose(cfg) {
  return page.evaluate(
    async ({ uri, photoURI, CARD_W, CARD_H, fit }) => {
      const S = 900;

      const load = (src) =>
        new Promise((res, rej) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => res(im);
          im.onerror = rej;
          im.src = src;
        });

      const frameImg = await load(uri);
      const photoImg = await load(photoURI);

      // 1. rasterise the frame
      const fc = document.createElement('canvas');
      fc.width = S;
      fc.height = S;
      const fctx = fc.getContext('2d');
      fctx.drawImage(frameImg, 0, 0, S, S);
      const px = fctx.getImageData(0, 0, S, S).data;
      const clear = (i) => px[i * 4 + 3] <= 12;

      // 2. flood fill transparency from the centre
      const centre = (S >> 1) * S + (S >> 1);
      let hole = null;
      if (clear(centre)) {
        const mask = new Uint8Array(S * S);
        const stack = [centre];
        mask[centre] = 1;
        let count = 0;
        let minX = S, maxX = 0, minY = S, maxY = 0;
        while (stack.length) {
          const p = stack.pop();
          const x = p % S;
          const y = (p / S) | 0;
          count += 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x > 0) { const q = p - 1; if (!mask[q] && clear(q)) { mask[q] = 1; stack.push(q); } }
          if (x < S - 1) { const q = p + 1; if (!mask[q] && clear(q)) { mask[q] = 1; stack.push(q); } }
          if (y > 0) { const q = p - S; if (!mask[q] && clear(q)) { mask[q] = 1; stack.push(q); } }
          if (y < S - 1) { const q = p + S; if (!mask[q] && clear(q)) { mask[q] = 1; stack.push(q); } }
        }
        const coverage = count / (S * S);
        if (coverage > 0.08 && coverage < 0.92) {
          const mc = document.createElement('canvas');
          mc.width = S;
          mc.height = S;
          const mctx = mc.getContext('2d');
          const mdata = mctx.createImageData(S, S);
          for (let i = 0; i < S * S; i += 1) {
            if (mask[i]) {
              mdata.data[i * 4] = 255;
              mdata.data[i * 4 + 1] = 255;
              mdata.data[i * 4 + 2] = 255;
              mdata.data[i * 4 + 3] = 255;
            }
          }
          mctx.putImageData(mdata, 0, 0);
          hole = { canvas: mc, bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }, coverage };
        }
      }

      // 3. where the frame sits on the card
      const box =
        fit === 'contain'
          ? { x: 0, y: (CARD_H - Math.min(CARD_W, CARD_H)) / 2, w: CARD_W, h: Math.min(CARD_W, CARD_H) }
          : { x: 0, y: 0, w: CARD_W, h: CARD_H };

      // 4. photo layer
      const out = document.createElement('canvas');
      out.width = CARD_W;
      out.height = CARD_H;
      const ctx = out.getContext('2d');

      if (hole) {
        const bx = box.x + (hole.bbox.x / S) * box.w;
        const by = box.y + (hole.bbox.y / S) * box.h;
        const bw = (hole.bbox.w / S) * box.w;
        const bh = (hole.bbox.h / S) * box.h;

        const pc = document.createElement('canvas');
        pc.width = Math.round(bw);
        pc.height = Math.round(bh);
        const pctx = pc.getContext('2d');
        const s = Math.max(bw / photoImg.naturalWidth, bh / photoImg.naturalHeight);
        const dw = photoImg.naturalWidth * s;
        const dh = photoImg.naturalHeight * s;
        pctx.drawImage(photoImg, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
        // mask in the hole's own coordinate space
        pctx.globalCompositeOperation = 'destination-in';
        pctx.drawImage(hole.canvas, hole.bbox.x, hole.bbox.y, hole.bbox.w, hole.bbox.h, 0, 0, bw, bh);
        ctx.drawImage(pc, bx, by);
      } else {
        const bw = CARD_W * 0.62;
        const bh = CARD_H * 0.4;
        const bx = (CARD_W - bw) / 2;
        const by = CARD_H * 0.26;
        const s = Math.max(bw / photoImg.naturalWidth, bh / photoImg.naturalHeight);
        const dw = photoImg.naturalWidth * s;
        const dh = photoImg.naturalHeight * s;
        const pc = document.createElement('canvas');
        pc.width = bw;
        pc.height = bh;
        pc.getContext('2d').drawImage(photoImg, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
        ctx.drawImage(pc, bx, by);
      }

      // 5. the frame on top
      ctx.drawImage(frameImg, box.x, box.y, box.w, box.h);

      return {
        png: out.toDataURL('image/png'),
        coverage: hole ? hole.coverage : 0,
        bbox: hole ? hole.bbox : null,
      };
    },
    { uri: cfg.uri, photoURI, CARD_W, CARD_H, fit: cfg.fit }
  );
}

const results = [];
for (const f of FRAMES) {
  const uri = recolour(f.id, f.color);
  const r = await compose({ uri, fit: f.fit });
  const file = path.join(OUT, `${f.id}-shape.png`);
  writeFileSync(file, Buffer.from(r.png.split(',')[1], 'base64'));
  results.push({ ...f, ...r, file });
  const pct = (r.coverage * 100).toFixed(1);
  const bbox = r.bbox ? `${r.bbox.w}×${r.bbox.h}` : 'rect fallback';
  console.log(`${f.id} ${f.name.padEnd(18)} hole ${pct}%  bbox ${bbox}`);
}

// sheet
const cards = results
  .map((r, i) => {
    const b64 = r.png.split(',')[1];
    const note = r.coverage ? `ตัดตามช่อง ${(r.coverage * 100).toFixed(0)}%` : 'ไม่มีช่องปิด → ใช้กรอบสี่เหลี่ยม';
    return `<figure><img src="data:image/png;base64,${b64}"><figcaption><b>${i + 1}. ${r.name}</b><span>${note}</span></figcaption></figure>`;
  })
  .join('');

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Sarabun:wght@400;600&display=swap" rel="stylesheet">
<style>
 *{box-sizing:border-box;margin:0;padding:0}
 body{background:#e9e4da;padding:26px;width:1620px;font-family:"Sarabun",sans-serif}
 h1{font:600 28px "Sarabun";color:#3f5233;margin-bottom:16px}
 .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
 figure{background:#fff;padding:10px;border-radius:10px;box-shadow:0 8px 22px rgba(0,0,0,.1)}
 img{width:100%;display:block}
 figcaption{margin-top:8px;font-size:15px;color:#3f5233}
 figcaption b{display:block;font-size:16px}
 figcaption span{color:#6b7a5e}
</style></head><body>
<h1>วางภาพตามรูปทรงของกรอบ (mask จากช่องโปร่งใสจริง)</h1>
<div class="grid">${cards}</div></body></html>`;

const sheet = path.join(OUT, 'sheet-shape.html');
writeFileSync(sheet, html, 'utf8');
await page.setViewportSize({ width: 1620, height: 1200 });
await page.goto('file://' + sheet.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, 'sheet-shape.png'), fullPage: true });

await browser.close();
console.log('sheet:', path.join(OUT, 'sheet-shape.png'));
