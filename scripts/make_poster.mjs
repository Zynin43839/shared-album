/**
 * Build the usage poster (A3 portrait) from live screenshots of the three tabs.
 * Output: docs/print/poster.png (+ poster.pdf) and the intermediate HTML.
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

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

// ── 1. screenshots of the three tabs at phone width ──
const shots = {};
for (const tab of ['shoot', 'album', 'card']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.fill('#guestName', 'สมชาย ใจดี').catch(() => {});
  if (tab !== 'shoot') await page.click(`.tab[data-tab="${tab}"]`).catch(() => {});
  await page.waitForTimeout(tab === 'card' ? 3200 : 2400);
  const file = path.join(OUT, `tab-${tab}.png`);
  await page.screenshot({ path: file, fullPage: true });
  shots[tab] = `tab-${tab}.png`;
  console.log('shot', tab);
  await ctx.close();
}

// ── 2. the poster ──
const qr = existsSync(path.join(ROOT, 'docs', 'qr', 'qr-minimal.png')) ? '../qr/qr-minimal.png' : '';
const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  @page { size: A3 portrait; margin: 0; }
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1240px;height:1754px;background:#fbf8f3;font-family:"Sarabun",sans-serif;color:#3f5233;
       padding:56px 60px 44px;display:flex;flex-direction:column;gap:26px}
  header{text-align:center;border-bottom:2px solid #c0a062;padding-bottom:20px}
  h1{font-size:56px;font-weight:700;letter-spacing:.01em}
  .sub{margin-top:8px;font-size:26px;color:#6b7a5e}
  .cols{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;flex:1}
  .col{background:#fffdf8;border:1px solid rgba(192,160,98,.45);border-radius:18px;padding:18px;display:flex;flex-direction:column}
  .col h2{font-size:27px;font-weight:700;margin-bottom:4px}
  .stepno{display:inline-flex;width:26px;height:26px;border-radius:50%;background:#3f5233;color:#fff;
          font-size:16px;align-items:center;justify-content:center;margin-right:8px;flex:0 0 auto}
  ol{list-style:none;margin:12px 0 14px;display:grid;gap:9px}
  li{display:flex;align-items:flex-start;font-size:19px;line-height:1.5;color:#3f5233}
  li span{color:#4a5a3d}
  img.shot{width:100%;height:1150px;object-fit:cover;object-position:top;border-radius:12px;border:1px solid rgba(192,160,98,.35);display:block}
  footer{display:flex;align-items:center;gap:24px;border-top:2px solid #c0a062;padding-top:18px}
  footer img{width:150px;height:150px;display:block}
  .ftext{font-size:22px;line-height:1.6}
  .ftext b{font-size:26px;display:block;margin-bottom:4px}
</style></head><body>
<header>
  <h1>วิธีใช้งานอัลบั้มของเรา</h1>
  <div class="sub">Demo Couple · วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570</div>
</header>
<div class="cols">
  <div class="col">
    <h2>1 · ถ่ายรูป</h2>
    <ol>
      <li><b class="stepno">1</b><span>ใส่ <b>ชื่อและนามสกุล</b> ของคุณ (ครั้งเดียว)</span></li>
      <li><b class="stepno">2</b><span>แตะ <b>ถ่ายรูป</b> หรือ <b>เลือกจากคลัง</b></span></li>
      <li><b class="stepno">3</b><span>ตรวจในแถบ <b>ตรวจก่อนส่ง</b> แล้วกด <b>อัปโหลด</b></span></li>
    </ol>
    <img class="shot" src="${shots.shoot}">
  </div>
  <div class="col">
    <h2>2 · ภาพความทรงจำ</h2>
    <ol>
      <li><b class="stepno">1</b><span>แตะรูปเพื่อดูเต็มจอ</span></li>
      <li><b class="stepno">2</b><span>กด <b>ดาวน์โหลดภาพที่เลือก</b></span></li>
      <li><b class="stepno">3</b><span>พิมพ์ <b>ชื่อ</b> ในช่องค้นหา แล้วกด <b>ค้นหา</b></span></li>
    </ol>
    <img class="shot" src="${shots.album}">
  </div>
  <div class="col">
    <h2>3 · การ์ดแสดงความขอบคุณ</h2>
    <ol>
      <li><b class="stepno">1</b><span>ใส่ <b>ชื่อแขก</b> ที่จะเขียนบนการ์ด</span></li>
      <li><b class="stepno">2</b><span>เลือก <b>กรอบ 1 ใน 6</b> และ <b>คำอวยพร 1 ใน 6</b></span></li>
      <li><b class="stepno">3</b><span>กด <b>ดาวน์โหลดการ์ด</b> (ไฟล์ PNG)</span></li>
    </ol>
    <img class="shot" src="${shots.card}">
  </div>
</div>
<footer>
  ${qr ? `<img src="${qr}" alt="QR">` : ''}
  <div class="ftext">
    <b>สแกน QR นี้เพื่อเปิดอัลบั้ม</b>
    ถ่ายรูป ส่งเข้าอัลบั้ม แล้วทุกคนในงานเห็นทันที<br>
    ภาพอาจเลื่อนไปอยู่ด้านท้าย · ค้นหาด้วยชื่อของคุณได้ทุกเมื่อ
  </div>
</footer>
</body></html>`;

const file = path.join(OUT, 'poster.html');
writeFileSync(file, html, 'utf8');

const page = await browser.newPage({ viewport: { width: 1240, height: 1754 } });
await page.goto('file://' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1400);
await page.screenshot({ path: path.join(OUT, 'poster.png'), fullPage: true });
await page.pdf({ path: path.join(OUT, 'poster.pdf'), width: '297mm', height: '420mm', printBackground: true });
await browser.close();
console.log('poster:', path.join(OUT, 'poster.png'));
