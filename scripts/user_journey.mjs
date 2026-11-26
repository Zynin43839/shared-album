/**
 * One guest journey, end to end, against the live album.
 *
 * This is deliberately not a unit test: it does what a guest does, in order, on
 * a phone-sized screen over a throttled link, and keeps a screenshot of every
 * step so a human can look at the result instead of trusting a boolean.
 *
 *   1. open the link with no name        → the gate must explain itself
 *   2. type a full name                  → the camera button unlocks
 *   3. pick a 3.5 MB photo               → review strip shows it
 *   4. upload                            → the album shows it
 *   5. open it, pick a frame             → framed preview
 *   6. download the framed card          → a real PNG arrives
 *   7. open the thank-you card tab       → frame + language, download
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/user_journey.mjs
 *      [--keep]  leave the test photo in the album (default: it is removed)
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import os from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const SHOTS = path.join(process.env.TEMP, 'opencode', 'journey');
mkdirSync(SHOTS, { recursive: true });

const NAME = process.env.GUEST_NAME || 'ทดสอบ เดินเส้น';
const PHOTO = path.join(os.tmpdir(), 'opencode', 'journey-photo.jpg');
const steps = [];
const shot = async (page, name) => {
  const file = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: file });
  return file;
};
const step = (id, what, ok, ms, info = '') => {
  steps.push({ id, what, ok, ms, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(9)} ${what.padEnd(42)} ${String(ms).padStart(6)} ms  ${info}`);
};

// a realistic phone photo: 3000 x 2000, about 3.5 MB
{
  const { execFileSync } = await import('node:child_process');
  execFileSync('python', ['-c', `
import io, pathlib
from PIL import Image
p = pathlib.Path(r"${PHOTO}")
if not p.exists() or p.stat().st_size < 2_000_000:
    im = Image.effect_noise((3000, 2000), 48).convert("RGB")
    im.save(p, "JPEG", quality=92)
print(p.stat().st_size // 1024, "KB")
`], { stdio: 'inherit' });
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  viewport: { width: 360, height: 780 },
  deviceScaleFactor: 2.25,
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
  userAgent:
    'Mozilla/5.0 (Linux; Android 13; SM-A525F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
});
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 90)));

const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: (1600 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
});

// 1 ─ open with no name -----------------------------------------------------
let t = Date.now();
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(1500);
const title = await page.evaluate(() => (document.querySelector('h1')?.textContent || '').trim());
step('1-open', 'หน้าแรกเปิดได้', Boolean(title), Date.now() - t, title);
await shot(page, '1-home');

t = Date.now();
await page.locator('.actions label.btn.primary').click({ force: true }).catch(() => {});
await page.waitForTimeout(700);
const gate = await page.evaluate(() => ({
  focus: document.activeElement?.id || '',
  toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent : '',
}));
step('2-gate', 'แตะถ่ายรูปตอนยังไม่ใส่ชื่อ → บอกเหตุผล', gate.focus === 'guestName' && gate.toast.length > 0, Date.now() - t, gate.toast.slice(0, 40));
await shot(page, '2-gate');

// 2 ─ type a name -----------------------------------------------------------
t = Date.now();
await page.fill('#guestName', NAME);
await page.waitForTimeout(400);
const unlocked = await page.evaluate(() => !document.querySelector('.actions .btn.primary').classList.contains('is-locked'));
step('3-name', 'พิมพ์ชื่อ-นามสกุล → ปุ่มปลดล็อก', unlocked, Date.now() - t, NAME);

// 3 ─ choose a photo --------------------------------------------------------
t = Date.now();
await page.setInputFiles('#capturePhoto', PHOTO);
await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 30000 });
await page.waitForTimeout(1200);
const review = await page.evaluate(() => ({
  thumbs: document.querySelectorAll('#reviewWrap .thumb, #reviewWrap img').length,
  send: !document.querySelector('#reviewSend')?.disabled,
}));
step('4-pick', 'เลือกรูป 3.5 MB → เข้าแถบตรวจก่อนส่ง', review.thumbs > 0 && review.send, Date.now() - t, `${review.thumbs} ภาพในแถบ`);
await shot(page, '3-review');

// 4 ─ upload ----------------------------------------------------------------
t = Date.now();
await page.click('#reviewSend');
const uploaded = await page.evaluate(async (name) => {
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const r = await fetch(`/api/list?e=${new URLSearchParams(location.search).get('e')}`, { cache: 'no-store' });
    const d = await r.json();
    if ((d.items || []).some((i) => i.guest === name)) return true;
    await new Promise((r2) => setTimeout(r2, 1200));
  }
  return false;
}, NAME);
step('5-upload', 'อัปโหลดขึ้นอัลบั้มจริง', uploaded, Date.now() - t);
await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(2500);
await page.fill('#albumSearch', NAME);
await page.click('#albumSearchBtn');
await page.waitForTimeout(2000);
const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
step('6-album', 'ค้นหาชื่อตัวเองเจอรูปที่เพิ่งส่ง', tiles > 0, 0, `${tiles} การ์ด`);
await shot(page, '4-album');

// 5 ─ open + pick a frame ---------------------------------------------------
t = Date.now();
await page.locator('#grid .tile').first().click();
await page.waitForTimeout(1500);
await page.evaluate(() => document.querySelectorAll('#lbFrames .swatch')[1].click());
await page.evaluate(async () => {
  const note = document.querySelector('#lbNote');
  const t0 = performance.now();
  while (performance.now() - t0 < 20000) {
    if (/ตัวอย่างกรอบ:/.test(note.textContent)) return;
    await new Promise((r) => setTimeout(r, 40));
  }
});
const framed = await page.evaluate(() => ({
  note: document.querySelector('#lbNote')?.textContent || '',
  img: !!document.querySelector('#lbBody img.framed'),
}));
step('7-frame', 'เลือกกรอบ → ตัวอย่างขึ้น', /ตัวอย่างกรอบ:/.test(framed.note), Date.now() - t, framed.note.slice(0, 46));
await shot(page, '5-framed');

// 6 ─ download the framed card ---------------------------------------------
t = Date.now();
const [dl] = await Promise.all([
  page.waitForEvent('download', { timeout: 60000 }).catch(() => null),
  page.click('#lbDownload').catch(() => {}),
]);
let size = 0;
if (dl) {
  const p = path.join(SHOTS, 'framed-download.png');
  await dl.saveAs(p);
  const { statSync } = await import('node:fs');
  size = statSync(p).size;
}
step('8-download', 'กดดาวน์โหลด → ได้ไฟล์ PNG', Boolean(dl) && size > 50000, Date.now() - t, `${Math.round(size / 1024)} KB`);

// 7 ─ the card tab ----------------------------------------------------------
t = Date.now();
await page.click('#lbClose').catch(() => {});
await page.click('.tab[data-tab="card"]');
await page.waitForTimeout(3500);
const cardState = await page.evaluate(() => ({
  frames: document.querySelectorAll('.cardTpl').length,
  messagePicker: document.querySelectorAll('#cardMessages .cardMsg').length,
}));
await shot(page, '6-card');
const [cardDl] = await Promise.all([
  page.waitForEvent('download', { timeout: 60000 }).catch(() => null),
  page.click('#cardDownload').catch(() => {}),
]);
let cardSize = 0;
if (cardDl) {
  const p = path.join(SHOTS, 'thankyou-card.png');
  await cardDl.saveAs(p);
  const { statSync } = await import('node:fs');
  cardSize = statSync(p).size;
}
step('9-card', 'การ์ดขอบคุณ: 6 กรอบ + ข้อความเดียว + ดาวน์โหลดได้', cardState.frames === 6 && cardState.messagePicker === 0 && cardSize > 50000, Date.now() - t, `${cardState.frames} กรอบ, ${Math.round(cardSize / 1024)} KB`);

writeFileSync(path.join(SHOTS, 'summary.json'), JSON.stringify({ origin: ORIGIN, name: NAME, steps, errors: errs }, null, 2), 'utf8');
console.log('\nerrors:', errs.length ? errs : 'none');
console.log('screenshots:', SHOTS);
await browser.close();

const pass = steps.filter((s) => s.ok).length;
console.log(`\nRESULT: ${pass === steps.length ? 'PASS' : 'FAIL'} (${pass}/${steps.length})`);
process.exit(pass === steps.length ? 0 : 1);
