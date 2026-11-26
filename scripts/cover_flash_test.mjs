/**
 * Does a refresh still paint a name before the config arrives?
 * First visit: the line must be empty. Second visit: the cached names may show.
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8780').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const OUT = path.join(process.env.TEMP, 'opencode');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });

const slow = async (page) => {
  await page.route('**/api/config*', async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
};

// ── first visit ───────────────────────────────────────────────────────────
const p1 = await ctx.newPage();
await slow(p1);
await p1.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await p1.waitForTimeout(600);
const early = await p1.evaluate(() => document.querySelector('#eventNames').textContent.trim());
await p1.screenshot({ path: path.join(OUT, 'cover-before-config.png') });
await p1.waitForTimeout(4200);
const late = await p1.evaluate(() => document.querySelector('#eventNames').textContent.trim());
console.log(JSON.stringify({ firstVisitEarly: early, firstVisitLate: late }));
await p1.close();

// ── refresh (cache warm) ──────────────────────────────────────────────────
const p2 = await ctx.newPage();
await slow(p2);
await p2.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await p2.waitForTimeout(600);
const cached = await p2.evaluate(() => document.querySelector('#eventNames').textContent.trim());
console.log(JSON.stringify({ refreshEarly: cached }));
await p2.screenshot({ path: path.join(OUT, 'cover-cached.png') });
await browser.close();
