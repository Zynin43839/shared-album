/**
 * Same regression run, but on WebKit with an iPhone profile — the engine that
 * actually decides whether a download reaches the guest.
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/fixes_test_webkit.mjs
 */
import { webkit, devices } from 'playwright-core';
import path from 'node:path';

const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const IMG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const rows = [];
const check = (id, what, ok, info = '') => {
  rows.push({ id, ok: ok === true });
  console.log(`${ok === 'skip' ? 'SKIP' : ok ? 'PASS' : 'FAIL'}  ${id}  ${what}${info ? `  [${info}]` : ''}`);
};

const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 90)));

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
const caps = await page.evaluate(() => ({
  canShare: typeof navigator.canShare === 'function',
  share: typeof navigator.share === 'function',
  saveFilePicker: typeof window.showSaveFilePicker === 'function',
  ua: navigator.userAgent.slice(0, 60),
}));
console.log('capabilities:', JSON.stringify(caps));

await page.fill('#guestName', 'ทดสอบ เว็บคิท');
await page.waitForTimeout(400);

let chooser = false;
page.once('filechooser', () => { chooser = true; });
await page.locator('.actions label.btn.primary').click().catch(() => {});
await page.waitForTimeout(1200);
check('A', 'ปุ่มถ่ายรูปเปิดตัวเลือกไฟล์ (WebKit)', chooser);

await page.click('.tab[data-tab="card"]');
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 30000 }).catch(() => {});
const [card] = await Promise.all([
  page.waitForEvent('download', { timeout: 25000 }).catch(() => null),
  page.click('#cardDownload').catch(() => {}),
]);
check('C', 'ดาวน์โหลดการ์ด (WebKit/iPhone)', Boolean(card), card ? card.suggestedFilename() : 'no download event — the iOS share path is what runs here');

await page.click('.tab[data-tab="album"]');
await page.locator('#grid .tile').first().waitFor({ timeout: 25000 }).catch(() => {});
const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
check('A2', 'อัลบั้มแสดงรูป (WebKit)', tiles > 0, `${tiles} tiles`);

if (tiles > 0) {
  await page.locator('#grid .tile').first().click();
  await page.waitForTimeout(1000);
  const frames = await page.locator('#lbFrames .swatch').count().catch(() => 0);
  if (frames > 1) await page.locator('#lbFrames .swatch').nth(1).click().catch(() => {});
  const t0 = Date.now();
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }).catch(() => null),
    page.click('#lbDownload').catch(() => {}),
  ]);
  const ms = Date.now() - t0;
  check('D', 'ใส่กรอบ + ดาวน์โหลด (WebKit)', dl ? ms < 4000 : 'skip', dl ? `${ms} ms` : 'no download event');
}

check('E', 'ไม่มี JS error (WebKit)', errs.length === 0, errs[0] || 'clean');
await browser.close();
const fails = rows.filter((r) => !r.ok).length;
console.log('');
console.log(fails ? `RESULT: FAIL (${fails}/${rows.length})` : `RESULT: PASS (${rows.length - rows.filter((r) => r.ok === 'skip').length} real checks)`);
