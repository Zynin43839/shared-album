/**
 * Render the single card message in both languages, for review.
 *
 *   BASE_URL=http://127.0.0.1:8795 EVENT_CODE=demo-code node scripts/card_copy_shots.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'card-copy');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.fill('#guestName', 'ทดสอบ การ์ด');
await page.click('.tab[data-tab="card"]');
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);
await page.fill('#cardName', 'สมชาย ใจดี').catch(() => {});

for (const [i, lang] of ['th', 'en'].entries()) {
  await page.click(`#cardLang button[data-lang="${lang}"]`);
  await page.waitForTimeout(1200);
  const shot = path.join(OUT, `card-${lang}.png`);
  await page.locator('#cardCanvas').screenshot({ path: shot }).catch(() => {});
  console.log(`${lang}:`, shot);
}

const message = await page.evaluate(() => document.querySelector('.coverThanks')?.textContent.trim() || '');
console.log('cover:', message.slice(0, 60));
await browser.close();
