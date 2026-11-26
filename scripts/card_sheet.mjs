/**
 * Build a readable 3×2 contact sheet from the six card previews, so the designs
 * can be compared side by side instead of opening six files.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const DIR = path.join(process.cwd(), 'docs', 'screenshots', 'cards');

const ITEMS = [
  { f: '270320.png', no: '1', name: 'Aggrandized 6', note: 'ทองเต็ม · แนะนำ' },
  { f: '338587.png', no: '2', name: 'Antique 565', note: 'โบราณเต็มใบ' },
  { f: '294123.png', no: '3', name: 'Elegant Frame 8', note: 'เรียบหรู' },
  { f: '270346.png', no: '4', name: 'Aggrandized 32', note: 'ต้องขยับรูปเข้า 40px' },
  { f: '294104.png', no: '5', name: 'Flourish 3', note: 'ไม่ใช่กรอบ (ลายม้วน)' },
  { f: '263333.png', no: '6', name: 'Frame 117', note: 'ไม่ใช่กรอบ (ดวงตรากลม)' },
];

const cards = ITEMS.map((it) => {
  const b64 = readFileSync(path.join(DIR, it.f)).toString('base64');
  return `
    <figure>
      <img src="data:image/png;base64,${b64}">
      <figcaption><b>${it.no}. ${it.name}</b><span>${it.note}</span></figcaption>
    </figure>`;
}).join('');

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#e9e4da;padding:28px;width:1620px}
  h1{font:600 30px "Sarabun",sans-serif;color:#3f5233;margin-bottom:6px}
  p.sub{font:400 18px "Sarabun",sans-serif;color:#6b7a5e;margin-bottom:22px}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
  figure{background:#fff;padding:12px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.10)}
  img{width:100%;height:auto;display:block;border:1px solid #eee}
  figcaption{margin-top:10px;font:400 16px/1.5 "Sarabun",sans-serif;color:#3f5233}
  figcaption b{display:block;font-weight:600;font-size:17px}
  figcaption span{color:#6b7a5e}
</style></head><body>
<h1>การ์ดขอบคุณ — 6 แบบจากกรอบ Openclipart (Public Domain)</h1>
<p class="sub">เรนเดอร์จริง 1240×1748 · ข้อความ/รูปเป็นตัวอย่าง · ขนาดย่อเพื่อดูเทียบ</p>
<div class="grid">${cards}</div>
</body></html>`;

const file = path.join(DIR, 'sheet.html');
writeFileSync(file, html, 'utf8');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1620, height: 1200 }, deviceScaleFactor: 1 });
await page.goto('file://' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(DIR, 'sheet.png'), fullPage: true });
await browser.close();
console.log('sheet:', path.join(DIR, 'sheet.png'));
