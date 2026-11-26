/** Screenshot the cover on the live site, to see the new thank-you line in place. */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'cover-thanks.png');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'] });
const page = await ctx.newPage();
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
const line = await page.evaluate(() => document.querySelector('.coverThanks')?.textContent.trim() || '');
console.log('line:', line);
await page.screenshot({ path: OUT, clip: { x: 0, y: 0, width: 393, height: 620 } });
console.log('saved', OUT);
await browser.close();
