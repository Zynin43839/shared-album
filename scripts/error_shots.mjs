/**
 * Screenshot every error state the live site can produce without writing data.
 *
 *   node scripts/error_shots.mjs
 *
 * Output: docs/screenshots/errors/<n>-<state>.png (plus a contact sheet built by
 * the Python helper).
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import os from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'errors');
mkdirSync(OUT, { recursive: true });
const TMP = path.join(os.tmpdir(), 'opencode', 'errorshots');
mkdirSync(TMP, { recursive: true });

// an undecodable HEIC and an iPhone-style .mov: both are refused client-side,
// so nothing reaches the album
const heic = path.join(TMP, 'fake.heic');
const head = Buffer.alloc(32);
head.writeUInt32BE(24, 0);
head.write('ftypheic', 4, 'ascii');
head.write('heicmif1', 12, 'ascii');
writeFileSync(heic, Buffer.concat([head, Buffer.alloc(48 * 1024, 0x22)]));
const mov = path.join(TMP, 'clip.mov');
const qt = Buffer.alloc(24);
qt.writeUInt32BE(20, 0);
qt.write('ftypqt  ', 4, 'ascii');
writeFileSync(mov, Buffer.concat([qt, Buffer.alloc(120 * 1024, 0x33)]));

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const shots = [];

async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file });
  shots.push(name);
  console.log('saved', name);
}

const mobile = { ...devices['Pixel 5'] };

// 1. wrong event code
{
  const ctx = await browser.newContext(mobile);
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=wrong-code-123`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await shot(page, '1-wrong-code');
  await ctx.close();
}

// 2. no code at all
{
  const ctx = await browser.newContext(mobile);
  const page = await ctx.newPage();
  await page.goto(ORIGIN, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await shot(page, '2-no-code');
  await ctx.close();
}

// 3. tapping the camera with no name
{
  const ctx = await browser.newContext(mobile);
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.fill('#guestName', '');
  await page.locator('.actions label.btn.primary').click({ force: true }).catch(() => {});
  await page.waitForTimeout(700);
  await shot(page, '3-name-required');
  await ctx.close();
}

// 4. an undecodable HEIC
{
  const ctx = await browser.newContext(mobile);
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.fill('#guestName', 'ทดสอบ รูปแบบ');
  await page.setInputFiles('#capturePhoto', heic);
  await page.waitForTimeout(1200);
  await page.click('#reviewSend').catch(() => {});
  await page.waitForTimeout(4000);
  await shot(page, '4-heic-refused');
  await ctx.close();
}

// 5. an iPhone .mov clip
{
  const ctx = await browser.newContext(mobile);
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.fill('#guestName', 'ทดสอบ คลิป');
  await page.setInputFiles('#captureVideo', mov).catch(() => {});
  await page.waitForTimeout(2500);
  await page.click('#reviewSend').catch(() => {});
  await page.waitForTimeout(4000);
  await shot(page, '5-mov-refused');
  await ctx.close();
}

// 6. search that matches nobody
{
  const ctx = await browser.newContext(mobile);
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.click('.tab[data-tab="album"]');
  await page.waitForTimeout(1800);
  await page.fill('#albumSearch', 'ไม่มีชื่อนี้ในงาน');
  await page.click('#albumSearchBtn');
  await page.waitForTimeout(3000);
  await page.locator('#albumEmpty').scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(700);
  await shot(page, '6-search-empty');
  await ctx.close();
}

// 7. the album cannot be loaded (request dies, network up)
{
  // no service worker: otherwise the cached list answers and hides the failure
  const ctx = await browser.newContext({ ...mobile, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.route('**/api/list*', (route) => route.abort('failed'));
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.click('.tab[data-tab="album"]');
  await page.waitForTimeout(2500);
  await shot(page, '7-album-load-failed');
  await ctx.close();
}

await browser.close();
console.log(`\n${shots.length} screenshots in docs/screenshots/errors`);
