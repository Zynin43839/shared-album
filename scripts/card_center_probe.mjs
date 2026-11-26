/**
 * Is the card text centred in WebKit (Safari's engine)?
 *
 * Draws the card in Chromium and WebKit, screenshots the canvas, and measures the
 * ink bounds of the message block against the canvas centre.
 */
import { chromium, webkit, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'card-engine');

async function run(name, launcher, opts) {
  const browser = await launcher.launch(opts);
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.fill('#guestName', 'ทดสอบ การ์ด').catch(() => {});
  await page.click('.tab[data-tab="card"]');
  await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.fill('#cardName', 'สมชาย ใจดี').catch(() => {});
  await page.waitForTimeout(1200);

  const m = await page.evaluate(() => {
    const cv = document.querySelector('#cardCanvas');
    const ctx2 = cv.getContext('2d');
    const { width: W, height: H } = cv;
    const d = ctx2.getImageData(0, 0, W, H).data;
    // message block sits between the photo and the name line
    const from = Math.round(H * 0.52);
    const to = Math.round(H * 0.78);
    let minX = W, maxX = -1;
    const rows = [];
    for (let y = from; y < to; y += 1) {
      let rowMin = W, rowMax = -1;
      for (let x = 0; x < W; x += 1) {
        const i = (y * W + x) * 4;
        if (d[i] < 180 && d[i + 1] < 180) {
          if (x < rowMin) rowMin = x;
          if (x > rowMax) rowMax = x;
        }
      }
      if (rowMax >= 0) {
        if (rowMin < minX) minX = rowMin;
        if (rowMax > maxX) maxX = rowMax;
        rows.push({ y, min: rowMin, max: rowMax });
      }
    }
    return {
      W,
      H,
      ink: { minX, maxX, center: Math.round((minX + maxX) / 2), width: maxX - minX },
      canvasCenter: Math.round(W / 2),
      offset: Math.round((minX + maxX) / 2 - W / 2),
      rowCount: rows.length,
    };
  });

  await page.locator('#cardCanvas').screenshot({ path: path.join(OUT, `card-${name}.png`) });
  await browser.close();
  return m;
}

const chrome = await run('chromium', chromium, { executablePath: CHROME, headless: true });
console.log('chromium:', JSON.stringify(chrome));

const wk = await run('webkit', webkit, { headless: true });
console.log('webkit  :', JSON.stringify(wk));

console.log('\ncanvas centre', chrome.canvasCenter, '| chromium offset', chrome.offset, '| webkit offset', wk.offset);
