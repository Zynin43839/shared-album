/**
 * Instruction poster, A4 portrait (1240x1754).
 *
 * - labels sit ON the picture, attached to each red box, with a placement pass
 *   that refuses any position that would overlap another box or another label
 * - the QR lives in the empty space at the bottom, large enough to scan
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { mkdirSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'print');
const SAMPLE = path.join(ROOT, 'docs', 'screenshots', 'cards', 'couple.jpg');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const panels = [];

async function capture(tab, file, marks, prepare) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 1, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1300);
  await page.fill('#guestName', 'สมชาย ใจดี').catch(() => {});
  if (tab !== 'shoot') await page.click(`.tab[data-tab="${tab}"]`).catch(() => {});
  if (prepare) await prepare(page);
  await page.waitForTimeout(tab === 'card' ? 3000 : 2000);

  await page.evaluate((t) => {
    const hide = (sel) => { const el = document.querySelector(sel); if (el) el.style.display = 'none'; };
    hide('.cover');
    hide('.tabsBar');
    if (t === 'card') hide('.cardPreview');
  }, tab);
  await page.waitForTimeout(300);

  const coords = [];
  for (const m of marks) {
    const box = await page.locator(m.sel).first().boundingBox().catch(() => null);
    if (box) coords.push({ ...m, x: box.x, y: box.y + (await page.evaluate(() => scrollY)), w: box.width, h: box.height });
  }
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
  await ctx.close();
  console.log(tab, 'marks', coords.length, 'height', h);
  return { file, w: 390, h, coords };
}

panels.push(
  await capture('shoot', 'a-shoot.png', [
    { step: '1', text: 'ใส่ชื่อ–นามสกุล', sel: '#guestName' },
    { step: '2', text: 'แตะถ่ายรูป', sel: '.actions label.btn.primary' },
    { step: '3', text: 'ตรวจรูป แล้วกดอัปโหลด', sel: '#reviewSend' },
  ], async (page) => {
    await page.evaluate(() => document.querySelector('#capturePhoto').removeAttribute('accept'));
    await page.setInputFiles('#capturePhoto', SAMPLE);
    await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1200);
  })
);

panels.push(await capture('album', 'a-album.png', [
  { step: '1', text: 'พิมพ์ชื่อแขก', sel: '#albumSearch' },
  { step: '2', text: 'กดค้นหา', sel: '#albumSearchBtn' },
  { step: '3', text: 'แตะรูปเพื่อดาวน์โหลด', sel: '#grid .tile' },
]));

panels.push(await capture('card', 'a-card.png', [
  { step: '1', text: 'ใส่ชื่อแขก', sel: '#cardName' },
  { step: '2', text: 'เลือกกรอบ', sel: '.cardTpl' },
  { step: '3', text: 'เลือกคำอวยพร', sel: '#cardMessages .cardMsg' },
  { step: '4', text: 'ดาวน์โหลดการ์ด', sel: '#cardDownload' },
]));

// ── layout ──
const W = 1240, H = 1754, PAD = 40, GAP = 18;
const HEAD = 130;
const colW = Math.floor((W - PAD * 2 - GAP * 2) / 3);
const availH = H - PAD * 2 - HEAD - 24; // no band reserved: the QR floats over the empty area
const qr = existsSync(path.join(OUT, 'qr-rj.png')) ? 'qr-rj.png' : '';
const sprig = existsSync(path.join(ROOT, 'public', 'art', 'sprig.webp')) ? '../../public/art/sprig.webp' : '';

const TITLES = ['1 · ถ่ายรูป', '2 · ภาพความทรงจำ', '3 · การ์ดแสดงความขอบคุณ'];

/** put a label next to a box without covering any box or an earlier label */
function placeLabel(box, text, boxes, placed, iw, ih) {
  const lw = Math.round(text.length * 6.6 + 34);
  const lh = 22;
  const cands = [
    { x: box.x + box.w + 5, y: box.y + box.h / 2 - lh / 2 },
    { x: box.x - lw - 5, y: box.y + box.h / 2 - lh / 2 },
    { x: box.x, y: box.y + box.h + 5 },
    { x: box.x, y: box.y - lh - 5 },
    { x: box.x, y: box.y + box.h / 2 - lh / 2 },
  ];
  const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  for (const c of cands) {
    const r = { x: Math.max(0, Math.min(iw - lw, c.x)), y: Math.max(0, Math.min(ih - lh, c.y)), w: lw, h: lh };
    if (boxes.some((b) => hits(r, b))) continue;
    if (placed.some((p) => hits(r, p))) continue;
    placed.push(r);
    return r;
  }
  const r = { x: Math.max(0, box.x), y: Math.max(0, box.y + box.h + 5), w: lw, h: lh };
  placed.push(r);
  return r;
}

const cols = panels
  .map((p, i) => {
    const scale = Math.min((colW - 16) / p.w, availH / p.h);
    const iw = Math.round(p.w * scale);
    const ih = Math.round(p.h * scale);
    const boxes = p.coords.map((m) => ({ x: m.x * scale, y: m.y * scale, w: m.w * scale, h: m.h * scale }));
    const placed = [];
    const marks = p.coords
      .map((m, k) => {
        const b = boxes[k];
        const lr = placeLabel(b, m.text, boxes, placed, iw, ih);
        return `<i class="hot" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"></i>
      <b class="lbl" style="left:${lr.x}px;top:${lr.y}px">${m.step} · ${m.text}</b>`;
      })
      .join('');
    return `<div class="col">
      <h2>${TITLES[i]}</h2>
      <div class="shot" style="width:${iw}px;height:${ih}px">${marks}<img src="${p.file}" style="width:${iw}px"></div>
    </div>`;
  })
  .join('');

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;background:#fbf8f3;font-family:"Sarabun",sans-serif;color:#3f5233;padding:${PAD}px;position:relative}
header{height:${HEAD}px;text-align:center;border-bottom:2px solid #c0a062}
h1{font-size:46px;font-weight:700;line-height:1.25}
.sub{margin-top:4px;font-size:21px;color:#6b7a5e}
.cols{display:grid;grid-template-columns:repeat(3,${colW}px);gap:${GAP}px;margin-top:14px}
.col{background:#fffdf8;border:1px solid rgba(192,160,98,.45);border-radius:14px;padding:8px}
.col h2{font-size:19px;font-weight:700;margin:2px 0 6px 2px}
.shot{position:relative;overflow:hidden;border-radius:8px;border:1px solid rgba(192,160,98,.35)}
.shot img{display:block}
.hot{position:absolute;border:3px solid #c0392b;border-radius:7px}
.row{display:flex;gap:8px;align-items:flex-start}
.gutter{position:relative;flex:1 1 auto;min-width:0}
.gitem{position:absolute;left:0;right:0;font-size:13px;line-height:1.25;font-weight:600;color:#c0392b}
.gitem i{display:inline-flex;width:16px;height:16px;border-radius:50%;background:#c0392b;color:#fff;font-style:normal;
         font-size:10px;align-items:center;justify-content:center;margin-right:4px;vertical-align:middle}
.qrBlock{position:absolute;left:${PAD}px;bottom:${PAD}px;width:${colW * 2 + GAP}px;height:236px;
         display:flex;align-items:center;justify-content:center;gap:24px;background:#fffdf8;
         border:1px solid rgba(192,160,98,.55);border-radius:14px;box-shadow:0 4px 14px rgba(63,82,51,.08)}
.qrBlock img.qr{width:210px;height:210px;object-fit:contain}
.qrBlock .sprig{width:52px;opacity:.55}
.qrText b{display:block;font-size:24px;margin-bottom:4px}
.qrText{font-size:17px;line-height:1.55;color:#3f5233}
</style></head><body>
<header><h1>วิธีใช้งานอัลบั้มของเรา</h1>
<div class="sub">Demo Couple · วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570</div></header>
<div class="cols">${cols}</div>
<div class="qrBlock">
  ${sprig ? `<img class="sprig" src="${sprig}" alt="">` : ''}
  ${qr ? `<img class="qr" src="${qr}" alt="QR">` : ''}
  <div class="qrText"><b>สแกนเพื่อเปิดอัลบั้ม</b>
  ถ่ายรูป ส่งเข้าอัลบั้ม แล้วทุกคนในงานเห็นทันที<br>
  ภาพอาจเลื่อนไปอยู่ด้านท้าย · ค้นหาด้วยชื่อของคุณได้ทุกเมื่อ</div>
  ${sprig ? `<img class="sprig" src="${sprig}" alt="">` : ''}
</div>
</body></html>`;

const file = path.join(OUT, 'poster-a4.html');
writeFileSync(file, html, 'utf8');

const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto('file://' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(OUT, 'poster-a4.png') });
await page.pdf({ path: path.join(OUT, 'poster-a4.pdf'), width: '210mm', height: '297mm', printBackground: true });

const overlaps = await page.evaluate(() => {
  const rects = [...document.querySelectorAll('.lbl, .hot')].map((el) => el.getBoundingClientRect());
  let n = 0;
  for (let i = 0; i < rects.length; i += 1)
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i], b = rects[j];
      if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) n += 1;
    }
  return n;
});
await browser.close();
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
copyFileSync(path.join(OUT, 'poster-a4.png'), path.join(OUT, `poster-a4-${stamp}.png`));
console.log('overlapping pairs:', overlaps);
console.log('poster:', path.join(OUT, 'poster-a4.png'));
