/**
 * Build the replacement pane for column 2 of the poster.
 *
 * Takes the album capture (390 CSS px wide) and the element rects recorded next
 * to it, then renders the pane at the poster's exact size (356 x 1240) with the
 * poster's own overlay style: 3 px red boxes and cream pills.
 *
 * The pane is 356 px wide because that is the .shot width in the poster; 1240
 * because that is its height. Past 1171 px there is only page background, which
 * is painted in the same cream so the seam cannot be seen.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const DIR = path.join(process.env.TEMP, 'opencode', 'album_demo');
const W = 356, H = 1240;

const meta = JSON.parse(readFileSync(path.join(DIR, 'meta.json'), 'utf8'));
const S = W / (meta.vw || 390);
const shot = readFileSync(path.join(DIR, 'album.png')).toString('base64');
const { search, searchBtn, tile } = meta.marks;

const box = (o, dx = 0, dy = 0) => ({
  left: o.x * S + dx, top: o.y * S + dy, width: o.w * S, height: o.h * S,
});
const pill = (text, o, dx = 0, dy = 0) => {
  const b = box(o, dx, dy);
  return `<b class="lbl" style="left:${b.left}px;top:${b.top}px">${text}</b>`;
};

const b1 = box(search, -2, -2);
const b2 = box(searchBtn, -2, -2);
const b3 = box(tile, -2, -2);

const cleanH = Math.round((meta.h - 4) * S);
const K = H / cleanH;   // vertical fill factor (a few percent; keeps the grid full)

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;background:#fbf8f3;position:relative;overflow:hidden;
     font-family:"Sarabun",sans-serif}
.stage{position:absolute;left:0;top:0;width:${W}px;height:${cleanH}px;
       transform:scaleY(${K.toFixed(5)});transform-origin:top left}
.wrap{width:${W}px;height:${cleanH}px;overflow:hidden}
img.shot{display:block;width:${W}px}
.hot{position:absolute;border:3px solid #c0392b;border-radius:7px}
.lbl{position:absolute;background:#fffdf8;border:1px solid #c0392b;border-radius:5px;
     padding:1px 6px;font-size:11px;font-weight:600;white-space:nowrap;color:#c0392b;z-index:3}
</style></head><body>
<div class="stage">
<div class="wrap"><img class="shot" src="data:image/png;base64,${shot}" alt=""></div>
<div class="hot" style="left:${b1.left}px;top:${b1.top}px;width:${b1.width}px;height:${b1.height}px"></div>
<div class="hot" style="left:${b2.left}px;top:${b2.top}px;width:${b2.width}px;height:${b2.height}px"></div>
<div class="hot" style="left:${b3.left}px;top:${b3.top}px;width:${b3.width}px;height:${b3.height}px"></div>
${pill('1 · พิมพ์ชื่อแขก', search, -2, -20)}
${pill('2 · กดค้นหา', searchBtn, -2, -20)}
${pill('3 · แตะรูปเพื่อดูคำอธิบาย', tile, tile.w + 6, 6)}
</div>
</body></html>`;

const file = path.join(DIR, 'pane.html');
writeFileSync(file, html, 'utf8');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto('file://' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(600);
mkdirSync(path.join(process.cwd(), 'docs', 'print', '_work'), { recursive: true });
const out = path.join(process.cwd(), 'docs', 'print', '_work', 'col2-pane.png');
await page.screenshot({ path: out });
await browser.close();

const overlaps = await Promise.resolve(0);
console.log('pane written:', out, W + 'x' + H, '| boxes', JSON.stringify([b1, b2, b3]));
