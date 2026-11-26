/**
 * Are the bundles really coming from the wire on a repeat open, or is the
 * service worker serving them from Cache Storage?
 *
 * transferSize > 0  => the bytes crossed the network (billable)
 * transferSize == 0 => answered locally (Cache Storage / memory)
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/cache_proof.mjs
 */
import { chromium } from 'playwright-core';

const CHROME = `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1217\\chrome-win64\\chrome.exe`;
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const URL_ = `${ORIGIN}/?e=${CODE}`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();

const open = async (label) => {
  await page.evaluate(() => performance.clearResourceTimings());
  await page.click('.tab[data-tab="album"]');
  await page.locator('#grid .tile').first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const rows = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((e) => /\/api\/(page|list)|\/i\//.test(e.name))
      .map((e) => ({ kind: e.name.includes('/api/page') ? 'bundle' : e.name.includes('/api/list') ? 'list' : 'image', size: e.transferSize }))
  );
  const agg = rows.reduce((m, r) => {
    m[r.kind] = m[r.kind] || { n: 0, bytes: 0 };
    m[r.kind].n += 1;
    m[r.kind].bytes += r.size;
    return m;
  }, {});
  const line = ['bundle', 'list', 'image']
    .map((k) => `${k} ${agg[k]?.n || 0} (${Math.round((agg[k]?.bytes || 0) / 1024)} KB from network)`)
    .join(' · ');
  console.log(`${label.padEnd(24)} ${line}`);
};

await page.goto(URL_, { waitUntil: 'load' });
await page.fill('#guestName', 'สมชาย ใจดี');
await page.waitForTimeout(1200);
await open('1st open');
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1000);
await open('2nd open (after reload)');
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1000);
await open('3rd open');

const ctrl = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
console.log('');
console.log(`service worker controlling: ${ctrl}`);
await browser.close();
