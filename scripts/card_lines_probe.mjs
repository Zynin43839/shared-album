/** Per-line centring of the card message in WebKit, with and without webfonts. */
import { chromium, webkit, devices } from 'playwright-core';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'card-engine');

async function probe(name, launcher, opts, blockFonts) {
  const browser = await launcher.launch(opts);
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  if (blockFonts) await ctx.route('**fonts.googleapis.com**', (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.click('.tab[data-tab="card"]');
  await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.fill('#cardName', 'สมชาย ใจดี').catch(() => {});
  await page.waitForTimeout(1200);

  const lines = await page.evaluate(() => {
    const cv = document.querySelector('#cardCanvas');
    const g = cv.getContext('2d');
    const W = cv.width;
    const H = cv.height;
    const d = g.getImageData(0, 0, W, H).data;
    const bands = [];
    let cur = null;
    for (let y = Math.round(H * 0.60); y < Math.round(H * 0.86); y += 1) {
      let min = W;
      let max = -1;
      for (let x = 0; x < W; x += 1) {
        const i = (y * W + x) * 4;
        if (d[i] < 170 && d[i + 1] < 170) {
          if (x < min) min = x;
          if (x > max) max = x;
        }
      }
      if (max < 0) {
        if (cur) { bands.push(cur); cur = null; }
        continue;
      }
      if (!cur) cur = { y0: y, y1: y, min, max };
      else { cur.y1 = y; cur.min = Math.min(cur.min, min); cur.max = Math.max(cur.max, max); }
    }
    if (cur) bands.push(cur);
    return {
      W,
      centre: W / 2,
      bands: bands.map((b) => ({
        y: `${b.y0}-${b.y1}`,
        min: b.min,
        max: b.max,
        width: b.max - b.min,
        centre: Math.round((b.min + b.max) / 2),
        offset: Math.round((b.min + b.max) / 2 - W / 2),
      })),
      font: getComputedStyle(document.querySelector('#cardCanvas')).fontFamily,
    };
  });
  await page.locator('#cardCanvas').screenshot({ path: path.join(OUT, `lines-${name}.png`) });
  writeFileSync(path.join(OUT, `lines-${name}.json`), JSON.stringify(lines, null, 1), 'utf-8');
  await browser.close();
  return lines;
}

const a = await probe('wk-webfont', webkit, { headless: true }, false);
console.log('webkit + webfonts:', JSON.stringify(a, null, 1));
const b = await probe('wk-nofont', webkit, { headless: true }, true);
console.log('webkit + fallback :', JSON.stringify(b, null, 1));
const c = await probe('chr-webfont', chromium, { executablePath: CHROME, headless: true }, false);
console.log('chromium          :', JSON.stringify(c, null, 1));
