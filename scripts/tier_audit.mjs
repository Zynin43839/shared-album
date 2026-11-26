/**
 * Free-tier audit of the NEW features, plus stability probes.
 *
 * Answers three questions with numbers instead of opinions:
 *   1. how many Worker requests and bytes does each guest action cost now?
 *   2. does anything new leave the free tier (100k requests/day, 10 GB)?
 *   3. do the new paths survive being hammered (search toggling, tab reopen)?
 *
 * Run: BASE_URL=https://... EVENT_CODE=... node scripts/tier_audit.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const URL_ = `${ORIGIN}/?e=${CODE}`;
const HOST = new URL(ORIGIN).host;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();

let worker = 0; // billable Worker requests
let staticBytes = 0; // static assets: free and unlimited, but still bytes on wifi
let staticCount = 0;
let workerBytes = 0;
const perAction = [];

page.on('response', async (r) => {
  const u = new URL(r.url());
  if (u.host !== HOST) return;
  const len = Number(r.headers()['content-length'] || 0);
  const isWorker = u.pathname.startsWith('/api/') || u.pathname.startsWith('/i/');
  if (isWorker) {
    worker += 1;
    workerBytes += len;
  } else {
    staticCount += 1;
    staticBytes += len;
  }
});

const mark = async (label, fn) => {
  const w0 = worker;
  const s0 = staticBytes;
  const t0 = Date.now();
  await fn();
  const ms = Date.now() - t0;
  perAction.push({ label, requests: worker - w0, kb: Math.round((staticBytes - s0) / 1024), ms });
  console.log(`${label.padEnd(30)} worker ${String(worker - w0).padStart(2)} req · static ${String(Math.round((staticBytes - s0) / 1024)).padStart(4)} KB · ${ms} ms`);
};

await page.goto(URL_, { waitUntil: 'load' });
await page.waitForTimeout(800);

await mark('open the link (first time)', async () => {
  await page.fill('#guestName', 'สมชาย ใจดี');
  await page.waitForTimeout(1200); // the duplicate-name check may list once
});

await mark('open the album', async () => {
  await page.click('.tab[data-tab="album"]');
  await page.locator('#grid .tile').first().waitFor({ timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(1200);
});

await mark('search + clear (5 round trips)', async () => {
  for (let i = 0; i < 5; i += 1) {
    await page.fill('#albumSearch', i % 2 ? '' : 'สมชาย');
    await page.click('#albumSearchBtn');
    await page.waitForTimeout(250);
  }
  await page.fill('#albumSearch', '');
  await page.click('#albumSearchBtn');
  await page.waitForTimeout(400);
});

await mark('open the card tab', async () => {
  await page.click('.tab[data-tab="card"]');
  await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(600);
});

await mark('switch frames 6 times', async () => {
  for (let i = 0; i < 6; i += 1) {
    await page.locator('.cardTpl').nth(i).click();
    await page.waitForTimeout(120);
  }
});

await mark('download a card', async () => {
  const d = page.waitForEvent('download', { timeout: 25000 }).catch(() => null);
  await page.click('#cardDownload');
  await d;
});

const state = await page.evaluate(() => ({
  tiles: document.querySelectorAll('#grid .tile').length,
  frames: document.querySelectorAll('.cardTpl').length,
  blessings: document.querySelectorAll('.cardMsg').length,
  imgsWithSrc: [...document.querySelectorAll('#grid .tile img')].filter((i) => i.getAttribute('src')).length,
}));

console.log('');
console.log('state after the run:', JSON.stringify(state));
console.log(
  `TOTAL · worker ${worker} req (${Math.round(workerBytes / 1024)} KB) · static ${staticCount} files (${Math.round(staticBytes / 1024)} KB)`
);

// free tier arithmetic for 650 guests doing the same three actions
const perGuest = perAction
  .filter((a) => ['open the link (first time)', 'open the album', 'open the card tab'].includes(a.label))
  .reduce((n, a) => n + a.requests, 0);
console.log(`per guest (link + album + card) ≈ ${perGuest} worker requests`);
console.log(`650 guests × that = ${perGuest * 650} requests/day vs 100,000 free`);

await browser.close();
