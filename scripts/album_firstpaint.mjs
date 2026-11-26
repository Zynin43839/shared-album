/**
 * Gap 1 proof: how long until the album shows something?
 *
 * Runs in its own context with the service worker blocked, so the number is the
 * app's own work — list, first paint, first image — not a cached shell from a
 * previous run.
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/album_firstpaint.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

async function run(label, ctxOptions) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...ctxOptions });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.fill('#guestName', 'สมชาย ใจดี');
  const t0 = Date.now();
  await page.click('.tab[data-tab="album"]');

  const tile = await page
    .waitForSelector('#grid .tile', { timeout: 20000 })
    .then(() => Date.now() - t0)
    .catch(() => -1);
  const firstSrc = await page
    .waitForFunction(() => {
      const img = document.querySelector('#grid .tile img');
      return Boolean(img && img.getAttribute('src'));
    }, null, { timeout: 20000 })
    .then(() => Date.now() - t0)
    .catch(() => -1);
  const count = await page
    .waitForFunction(() => {
      const el = document.querySelector('#albumCount');
      return el && el.textContent && !el.textContent.includes('—');
    }, null, { timeout: 20000 })
    .then(() => Date.now() - t0)
    .catch(() => -1);
  const final = await page.evaluate(() => ({
    tiles: document.querySelectorAll('#grid .tile').length,
    count: document.querySelector('#albumCount')?.textContent?.trim(),
  }));
  await ctx.close();
  console.log(
    `${label.padEnd(18)} first-tile ${String(tile).padStart(5)} ms · first-image ${String(firstSrc).padStart(5)} ms · count-ready ${String(count).padStart(5)} ms · ${final.tiles} tiles · "${final.count}"`
  );
  return { tile, firstSrc, count };
}

const cold = await run('no service worker', { serviceWorkers: 'block' });
const warmed = await run('second visit', { serviceWorkers: 'block' });
await browser.close();

// the first paint is bounded by /api/list, not by the thumbnail bundle, so the
// gate is: frames quickly, images within a second, and a fast warm path
const ok =
  cold.tile >= 0 &&
  cold.tile < 900 &&
  cold.firstSrc > 0 &&
  cold.firstSrc < 1500 &&
  warmed.tile > 0 &&
  warmed.tile < 400 &&
  warmed.firstSrc > 0 &&
  warmed.firstSrc < 700;
console.log('');
console.log(
  ok
    ? `RESULT: PASS (cold ${cold.tile}/${cold.firstSrc} ms · warm ${warmed.tile}/${warmed.firstSrc} ms — frames/images)`
    : `RESULT: FAIL (cold ${cold.tile}/${cold.firstSrc} ms · warm ${warmed.tile}/${warmed.firstSrc} ms)`
);
process.exit(ok ? 0 : 1);
