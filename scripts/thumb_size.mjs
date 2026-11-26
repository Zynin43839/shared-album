/**
 * How big is a thumbnail now, and how many fit in one bundle?
 *
 * Uploads one real photo through the UI, records the bytes sent for the thumb,
 * then asks the bundle endpoint for a page and counts how many thumbnails came
 * back in how many requests.
 *
 * Run: BASE_URL=http://127.0.0.1:8787 EVENT_CODE=... node scripts/thumb_size.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const IMG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();

const uploads = [];
page.on('request', (r) => {
  const u = new URL(r.url());
  if (!u.pathname.startsWith('/api/upload')) return;
  const len = Number(r.headers()['content-length'] || 0);
  uploads.push({ kind: u.searchParams.get('kind'), ext: u.searchParams.get('ext'), bytes: len });
});

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.fill('#guestName', 'ทดสอบ ขนาด');
await page.evaluate(() => document.querySelector('#capturePhoto').removeAttribute('accept'));
await page.setInputFiles('#capturePhoto', IMG);
await page.waitForTimeout(2500);
await page.click('#reviewSend');
await page.waitForTimeout(9000);

console.log('uploads seen:');
for (const u of uploads) console.log(`  ${u.kind.padEnd(6)} ${u.ext.padEnd(4)} ${Math.round(u.bytes / 1024)} KB`);

// now ask the album what a bundle costs
let bundles = 0;
let images = 0;
page.on('request', (r) => {
  const u = new URL(r.url());
  if (u.pathname === '/api/page') bundles += 1;
  if (u.pathname.startsWith('/i/')) images += 1;
});

await page.click('.tab[data-tab="album"]');
await page.locator('#grid .tile').first().waitFor({ timeout: 30000 }).catch(() => {});
await page.waitForTimeout(3000);

const state = await page.evaluate(() => ({
  tiles: document.querySelectorAll('#grid .tile').length,
  withSrc: [...document.querySelectorAll('#grid .tile img')].filter((i) => i.getAttribute('src')).length,
}));

console.log('');
console.log(`album: ${state.tiles} tiles, ${state.withSrc} with an image, ${bundles} bundle request(s), ${images} individual image request(s)`);
await browser.close();
