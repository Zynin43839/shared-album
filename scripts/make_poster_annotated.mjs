/**
 * Annotated poster: boxes are drawn over the real UI elements, with the step
 * text next to each box (owner's request). Coordinates come from the live page,
 * so the boxes land exactly on the controls.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'print');
mkdirSync(OUT, { recursive: true });

const TABS = [
  {
    tab: 'shoot',
    title: '1 · ถ่ายรูป',
    file: 'ann-shoot.png',
    marks: [
      { sel: '#guestName', step: '1', text: 'ใส่ชื่อ–นามสกุล' },
      { sel: '.actions label.btn.primary', step: '2', text: 'แตะถ่ายรูป' },
      { sel: '.actions button#recBtn', step: '3', text: 'หรืออัดวิดีโอ' },
    ],
  },
  {
    tab: 'album',
    title: '2 · ภาพความทรงจำ',
    file: 'ann-album.png',
    marks: [
      { sel: '#albumSearch', step: '1', text: 'พิมพ์ชื่อแขก' },
      { sel: '#albumSearchBtn', step: '2', text: 'กดค้นหา' },
      { sel: '#grid .tile', step: '3', text: 'แตะรูปเพื่อดาวน์โหลด' },
    ],
  },
  {
    tab: 'card',
    title: '3 · การ์ดแสดงความขอบคุณ',
    file: 'ann-card.png',
    marks: [
      { sel: '#cardName', step: '1', text: 'ใส่ชื่อแขก' },
      { sel: '.cardTpl', step: '2', text: 'เลือกกรอบ' },
      { sel: '#cardMessages .cardMsg', step: '3', text: 'เลือกคำอวยพร' },
      { sel: '#cardDownload', step: '4', text: 'ดาวน์โหลดการ์ด' },
    ],
  },
];

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const panels = [];

for (const t of TABS) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 2400 }, deviceScaleFactor: 1, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.fill('#guestName', 'สมชาย ใจดี').catch(() => {});
  if (t.tab !== 'shoot') await page.click(`.tab[data-tab="${t.tab}"]`).catch(() => {});
  await page.waitForTimeout(t.tab === 'card' ? 3200 : 2400);

  const marks = [];
  for (const m of t.marks) {
    const box = await page.locator(m.sel).first().boundingBox().catch(() => null);
    if (box) marks.push({ ...m, x: box.x, y: box.y, w: box.width, h: box.height });
  }
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const file = path.join(OUT, t.file);
  await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width: 390, height } });
  panels.push({ ...t, marks, imgW: 390, imgH: height });
  console.log(t.tab, 'marks:', marks.length, 'height', height);
  await ctx.close();
}

const qr = existsSync(path.join(ROOT, 'docs', 'qr', 'qr-minimal.png')) ? '../qr/qr-minimal.png' : '';
const COLS = 3;
const PAGE_W = 1240;
const PAD = 44;
const GAP = 22;
const colW = Math.floor((PAGE_W - PAD * 2 - GAP * (COLS - 1)) / COLS);
const IMG_W = colW - 20;
const MAX_IMG_H = 980;

const panelHtml = panels
  .map((p) => {
    const scale = IMG_W / p.imgW;
    const shownH = Math.min(p.imgH * scale, MAX_IMG_H);
    const boxes = p.marks
      .map((m) => {
        const x = m.x * scale;
        const y = m.y * scale;
        const w = m.w * scale;
        const h = m.h * scale;
        const labelAbove = y > 34;
        const ly = labelAbove ? y - 26 : y + h + 4;
        return `<div class="hot" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>
      <div class="lbl" style="left:${Math.max(0, x - 4)}px;top:${ly}px"><b>${m.step}</b> ${m.text}</div>`;
      })
      .join('');
    return `<div class="col">
    <h2>${p.title}</h2>
    <div class="shot" style="height:${shownH}px">
      <img src="${p.file}" style="width:${IMG_W}px">
      ${boxes}
    </div>
  </div>`;
  })
  .join('');

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:${PAGE_W}px;background:#fbf8f3;font-family:"Sarabun",sans-serif;color:#3f5233;padding:${PAD}px}
  header{text-align:center;border-bottom:2px solid #c0a062;padding-bottom:16px;margin-bottom:20px}
  h1{font-size:50px;font-weight:700}
  .sub{margin-top:6px;font-size:23px;color:#6b7a5e}
  .cols{display:grid;grid-template-columns:repeat(${COLS},${colW}px);gap:${GAP}px}
  .col{background:#fffdf8;border:1px solid rgba(192,160,98,.45);border-radius:16px;padding:10px}
  .col h2{font-size:22px;font-weight:700;margin:2px 0 8px 2px}
  .shot{position:relative;overflow:hidden;border-radius:10px;border:1px solid rgba(192,160,98,.35)}
  .shot img{display:block}
  .hot{position:absolute;border:3px solid #c0392b;border-radius:8px;box-shadow:0 0 0 2px rgba(255,255,255,.55)}
  .lbl{position:absolute;background:#fffdf8;border:1px solid #c0392b;border-radius:6px;
       padding:2px 7px;font-size:13px;line-height:1.35;white-space:nowrap;color:#3f5233;max-width:250px}
  .lbl b{display:inline-flex;width:16px;height:16px;border-radius:50%;background:#c0392b;color:#fff;
         font-size:10px;align-items:center;justify-content:center;margin-right:4px}
  footer{display:flex;align-items:center;gap:20px;border-top:2px solid #c0a062;padding-top:14px;margin-top:18px}
  footer img{width:120px;height:120px}
  .ftext{font-size:19px;line-height:1.55}
  .ftext b{font-size:23px;display:block;margin-bottom:3px}
</style></head><body>
<header>
  <h1>วิธีใช้งานอัลบั้มของเรา</h1>
  <div class="sub">Demo Couple · วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570</div>
</header>
<div class="cols">${panelHtml}</div>
<footer>
  ${qr ? `<img src="${qr}" alt="QR">` : ''}
  <div class="ftext"><b>สแกน QR นี้เพื่อเปิดอัลบั้ม</b>
  กรอบสีแดงคือจุดที่ต้องแตะ · ทำตามเลข 1-2-3 ในแต่ละแท็บ<br>
  ภาพอาจเลื่อนไปอยู่ด้านท้าย · ค้นหาด้วยชื่อของคุณได้ทุกเมื่อ</div>
</footer>
</body></html>`;

const file = path.join(OUT, 'poster-annotated.html');
writeFileSync(file, html, 'utf8');

const page = await browser.newPage({ viewport: { width: PAGE_W, height: 1800 } });
await page.goto('file://' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(OUT, 'poster-annotated.png'), fullPage: true });
await page.pdf({ path: path.join(OUT, 'poster-annotated.pdf'), width: '297mm', height: '420mm', printBackground: true });
await browser.close();
console.log('poster:', path.join(OUT, 'poster-annotated.png'));
