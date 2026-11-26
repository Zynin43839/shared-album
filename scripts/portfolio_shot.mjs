/** Look at the fork: cover and card on a phone. */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'portfolio');
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:8810/?e=demo-code', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await page.screenshot({ path: path.join(OUT, 'cover.png'), clip: { x: 0, y: 0, width: 393, height: 620 } });
await page.fill('#guestName', 'Demo Guest');
await page.click('.tab[data-tab="card"]');
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2000);
await page.fill('#cardName', 'คุณตัวอย่าง');
await page.waitForTimeout(1200);
await page.locator('#cardCanvas').screenshot({ path: path.join(OUT, 'card.png') }).catch(() => {});
const state = await page.evaluate(() => ({
  title: document.querySelector('#eventNames')?.textContent.trim(),
  cover: document.querySelector('.coverThanks')?.textContent.replace(/\u200b/g, '').slice(0, 40),
  color: getComputedStyle(document.documentElement).getPropertyValue('--green').trim(),
  font: getComputedStyle(document.querySelector('.names')).fontFamily,
}));
console.log(JSON.stringify(state));
await browser.close();
