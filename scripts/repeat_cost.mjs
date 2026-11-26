/**
 * What does the album cost on the FIRST open vs the SECOND, with the service
 * worker doing its job (which is how a guest actually uses it)?
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/repeat_cost.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const URL_ = `${ORIGIN}/?e=${CODE}`;
const HOST = new URL(ORIGIN).host;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); // serviceWorker allowed
const page = await ctx.newPage();

let hits = [];
page.on('request', (r) => {
  const u = new URL(r.url());
  if (u.host !== HOST) return;
  if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/i/')) {
    hits.push(u.pathname.startsWith('/api/page') ? 'page' : u.pathname.split('/')[1] + '/' + u.pathname.split('/')[2].slice(0, 18));
  }
});

const cost = async (label) => {
  hits = [];
  await page.click('.tab[data-tab="album"]');
  await page.locator('#grid .tile').first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const byKind = hits.reduce((m, k) => ({ ...m, [k.startsWith('page') ? 'bundle' : k.startsWith('list') ? 'list' : 'image']: (m[k.startsWith('page') ? 'bundle' : k.startsWith('list') ? 'list' : 'image'] || 0) + 1 }), {});
  const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
  const withSrc = await page.evaluate(() => [...document.querySelectorAll('#grid .tile img')].filter((i) => i.getAttribute('src')).length);
  console.log(`${label.padEnd(28)} total ${String(hits.length).padStart(2)} · list ${byKind.list || 0} · bundle ${byKind.bundle || 0} · image ${byKind.image || 0} · tiles ${tiles} · with image ${withSrc}`);
  return hits.length;
};

await page.goto(URL_, { waitUntil: 'load' });
await page.fill('#guestName', 'สมชาย ใจดี');
await page.waitForTimeout(1500);
const first = await cost('1st open (same visit)');

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1200);
const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
const second = await cost('2nd open (after reload)');

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(800);
const third = await cost('3rd open (cached shell)');

console.log('');
console.log(`service worker controlling: ${controlled}`);
console.log(`first ${first} req · second ${second} req · third ${third} req`);
await browser.close();
