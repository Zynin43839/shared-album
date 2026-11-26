/**
 * Render every download frame (v0–v5) with the real code path into one contact
 * sheet, so the set can be judged with eyes instead of by reading drawFrame().
 *
 *   npm run frames:sheet            # local dev server on :8787
 *   BASE_URL=https://… npm run frames:sheet
 *
 * Output: %TEMP%\opencode\frames\frame-*.png and sheet.png
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import os from 'node:os';
import { mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const OUT = path.join(os.tmpdir(), 'opencode', 'frames');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.fill('#guestName', 'ดู กรอบ');
await page.click('.tab[data-tab="album"]');
await page.waitForSelector('#grid .tile', { timeout: 30000 });
await page.waitForTimeout(1500);

// a photo with people reads better than a texture when judging a frame
const idx = Number(process.env.TILE_INDEX || 0);
await page.locator('#grid .tile').nth(idx).click();
await page.waitForTimeout(1500);

const labels = await page.evaluate(() =>
  [...document.querySelectorAll('#lbFrames .swatch')].map((s) => s.getAttribute('aria-label') || '')
);
console.log('frames:', labels);

for (let i = 1; i < labels.length; i += 1) {
  await page.evaluate((n) => document.querySelectorAll('#lbFrames .swatch')[n].click(), i);
  await page.evaluate(async () => {
    const note = document.querySelector('#lbNote');
    const t0 = performance.now();
    while (performance.now() - t0 < 15000) {
      if (/ตัวอย่างกรอบ:/.test(note.textContent)) return;
      await new Promise((r) => setTimeout(r, 40));
    }
  });
  await page.waitForTimeout(300);
  const el = page.locator('#lbBody img').first();
  await el
    .screenshot({ path: path.join(OUT, `frame-${i}-${labels[i].replace(/\s+/g, '_')}.png`) })
    .catch(() => {});
}

console.log('saved to', OUT);
await browser.close();
