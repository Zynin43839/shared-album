/** Proof that the album is empty and the three tabs still render. */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'after-purge');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto('https://shared-album.shared-album.workers.dev/?e=demo-2027', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(2500);
const state = await page.evaluate(() => ({
  tiles: document.querySelectorAll('#grid .tile').length,
  empty: document.querySelector('#albumEmpty')?.innerText.trim().slice(0, 80),
  count: document.querySelector('#albumCount')?.textContent.trim(),
  until: document.querySelector('#albumUntil')?.textContent.trim(),
}));
console.log(JSON.stringify(state));
await page.screenshot({ path: path.join(OUT, 'album-empty.png'), fullPage: false });
await page.locator('#albumEmpty').scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT, 'album-empty-state.png') });
await page.click('.tab[data-tab="card"]');
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(OUT, 'card-tab.png'), fullPage: false });
await browser.close();
