/**
 * A 600-photo album on a mid-range phone, measured.
 *
 * Emulation: Pixel 5 profile, Slow 4G (1.6 Mbps / 150 ms) and CPU throttled 4x —
 * the two things that make a cheap Android feel slow. Measures time to the first
 * tile, time to a full page, JS heap, request count, and whether paging to the
 * end stays usable.
 *
 *   BASE_URL=http://127.0.0.1:8798 node scripts/heavy_album_test.mjs [count]
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8798').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const COUNT = Number(process.argv[2] || 600);
const ID_MAX = 9_999_999_999_999;

async function seed() {
  const dir = path.join(os.tmpdir(), 'opencode', 'heavy');
  execFileSync('cmd', ['/c', 'mkdir', dir], { stdio: 'ignore' });
  const jpg = path.join(dir, 'seed.jpg');
  execFileSync('python', ['-c', `
from PIL import Image
Image.effect_noise((320, 240), 30).convert("RGB").save(r"${jpg}", "JPEG", quality=60)
`], { stdio: 'ignore' });
  const fs = await import('node:fs');
  const body = fs.readFileSync(jpg);
  const name = encodeURIComponent('โหลด หนัก');
  let ok = 0;
  for (let i = 0; i < COUNT; i += 1) {
    const id = `${ID_MAX - Date.now() - i}-h${Math.random().toString(16).slice(2, 6)}`;
    const r = await fetch(`${ORIGIN}/api/upload?e=${CODE}&id=${id}&kind=photo&ext=jpg&name=${name}`, {
      method: 'POST', body, headers: { 'content-type': 'image/jpeg' },
    });
    if (r.ok) ok += 1;
    if ((i + 1) % 100 === 0) console.log(`  seeded ${i + 1}/${COUNT}`);
  }
  return ok;
}

let seeded = 0;
if (COUNT > 0) {
  console.log(`seeding ${COUNT} photos…`);
  seeded = await seed();
  console.log(`seeded ${seeded}`);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'] });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 90)));

const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Performance.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
let requests = 0;
page.on('request', (r) => { if (r.url().includes('/api/')) requests += 1; });

const t0 = Date.now();
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.fill('#guestName', 'วัด หนัก');
await page.click('.tab[data-tab="album"]');
await page.waitForSelector('#grid .tile', { timeout: 60000 });
const firstTile = Date.now() - t0;
await page.waitForFunction(() => document.querySelectorAll('#grid .tile').length >= 12, null, { timeout: 60000 }).catch(() => {});
const fullPage = Date.now() - t0;

let total = 0;
let cur = null;
for (let i = 0; i < 40; i += 1) {
  const d = await (await fetch(`${ORIGIN}/api/list?e=${CODE}${cur ? `&cursor=${encodeURIComponent(cur)}` : ''}`)).json();
  total += (d.items || []).length;
  cur = d.cursor;
  if (!cur) break;
}

// page to the end, measuring each step
const tEnd0 = Date.now();
let pages = 0;
for (let i = 0; i < 12; i += 1) {
  const more = await page.evaluate(() => {
    const b = document.querySelector('#moreBtn');
    if (!b || b.hidden || b.disabled) return false;
    b.click();
    return true;
  });
  if (!more) break;
  pages += 1;
  await page.waitForTimeout(1500);
}
const toEnd = Date.now() - tEnd0;

// let lazy images settle before judging: on a throttled link some are still in flight
const tSettle = Date.now();
// lazy images below the fold never load, so wait for the ones that are on screen
await page.waitForFunction(() => [...document.querySelectorAll('#grid .tile img')]
  .filter((i) => i.getBoundingClientRect().top < window.innerHeight)
  .every((i) => i.complete), null, { timeout: 30000 }).catch(() => {});
const settleMs = Date.now() - tSettle;
await page.waitForTimeout(1500);
const metrics = await cdp.send('Performance.getMetrics');
const heap = metrics.metrics.find((m) => m.name === 'JSHeapUsedSize')?.value || 0;
const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
// a failed image is complete with zero width; pending ones are just lazy
const broken = await page.evaluate(() =>
  [...document.querySelectorAll('#grid .tile img')].filter((i) => i.complete && i.naturalWidth === 0).length);

console.log(JSON.stringify({
  album_items: total,
  first_tile_ms: firstTile,
  twelve_tiles_ms: fullPage,
  tiles_rendered: tiles,
  broken_images: broken,
  paging_clicks: pages,
  paging_ms: toEnd,
  settle_ms: settleMs,
  api_requests: requests,
  heap_mb: Math.round(heap / 1048576),
  errors: errs.length,
}, null, 2));

const ok = firstTile < 20000 && fullPage < 30000 && broken === 0 && errs.length === 0 && heap < 150 * 1048576;
console.log(`\nRESULT: ${ok ? 'PASS' : 'FAIL'}`);
await browser.close();
process.exit(ok ? 0 : 1);
