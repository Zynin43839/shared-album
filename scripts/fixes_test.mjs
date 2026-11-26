/**
 * Automated regression tests for the four defects fixed today.
 *
 * A. the camera button must open the file chooser (bindUi used to throw)
 * B. staging a photo must show the review strip and the upload button must send it
 * C. the thank-you card must download a PNG
 * D. the framed download must finish quickly (full-resolution compose was seconds)
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/fixes_test.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const IMG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const rows = [];
const check = (id, what, ok, info = '') => {
  rows.push({ id, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${what}${info ? `  [${info}]` : ''}`);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 90)));

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.fill('#guestName', 'ทดสอบ แก้บั๊ก');
await page.waitForTimeout(300);

// A. camera button
let chooser = false;
page.once('filechooser', () => { chooser = true; });
await page.locator('.actions label.btn.primary').click().catch(() => {});
await page.waitForTimeout(1000);
check('A', 'ปุ่มถ่ายรูปเปิดตัวเลือกไฟล์ได้', chooser);

// B. staging + upload
await page.evaluate(() => document.querySelector('#capturePhoto').removeAttribute('accept'));
await page.setInputFiles('#capturePhoto', IMG);
await page.waitForTimeout(2200);
const staged = await page.evaluate(() => document.querySelectorAll('#reviewList .rItem').length);
const sendLabel = await page.evaluate(() => document.querySelector('#reviewSend')?.textContent?.trim() || '');
check('B1', 'รูปเข้าคิว "ตรวจก่อนส่ง"', staged === 1, `${staged} staged · ${sendLabel}`);

if (staged > 0) {
  await page.click('#reviewSend');
  await page.waitForTimeout(9000);
  const done = await page.evaluate(() => ({
    title: document.querySelector('#doneTitle')?.textContent?.trim() || '',
    queue: document.querySelectorAll('#queue .qItem').length,
  }));
  check('B2', 'กดอัปโหลดแล้วส่งสำเร็จ', done.title.length > 0 || done.queue > 0, `${done.title} / ${done.queue} rows`);
}

// C. card download
await page.click('.tab[data-tab="card"]');
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 25000 }).catch(() => {});
const [card] = await Promise.all([
  page.waitForEvent('download', { timeout: 25000 }).catch(() => null),
  page.click('#cardDownload').catch(() => {}),
]);
check('C', 'ดาวน์โหลดการ์ดได้', Boolean(card), card ? card.suggestedFilename() : 'no file');

// D. framed download speed
await page.click('.tab[data-tab="album"]');
await page.locator('#grid .tile').first().waitFor({ timeout: 25000 }).catch(() => {});
const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
if (tiles === 0) {
  check('D', 'ดาวน์โหลดภาพพร้อมกรอบ (วัดเวลา)', false, 'no photo in the album');
} else {
  await page.locator('#grid .tile').first().click();
  await page.waitForTimeout(900);
  const frames = await page.locator('#lbFrames .swatch').count().catch(() => 0);
  if (frames > 1) await page.locator('#lbFrames .swatch').nth(1).click().catch(() => {});
  const t0 = Date.now();
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }).catch(() => null),
    page.click('#lbDownload').catch(() => {}),
  ]);
  const ms = Date.now() - t0;
  check('D', 'ดาวน์โหลดภาพพร้อมกรอบ และเสร็จภายใน 4 วินาที', Boolean(dl) && ms < 4000, `${dl ? dl.suggestedFilename() : 'no file'} · ${ms} ms`);
}

check('E', 'ไม่มี JS error ตลอดการทดสอบ', errs.length === 0, errs[0] || 'clean');

await browser.close();
const fails = rows.filter((r) => !r.ok).length;
console.log('');
console.log(fails ? `RESULT: FAIL (${fails}/${rows.length})` : `RESULT: PASS (${rows.length}/${rows.length})`);
process.exit(fails ? 1 : 0);
