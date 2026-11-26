/**
 * Capture the album-full state. R2 cannot be filled on demand, so this one runs
 * against a local dev server with SIMULATE_STORAGE_FULL=1 — clearly labelled as
 * simulated in the folder README.
 *
 *   npx wrangler dev --port 8797 --local --var SIMULATE_STORAGE_FULL:1
 *   BASE_URL=http://127.0.0.1:8797 node scripts/error_shot_storage.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8797').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const JPG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'errors', '2026-11-19', '08-album-full-simulated.png');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'] });
const page = await ctx.newPage();
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.fill('#guestName', 'ทดสอบ เต็ม');
await page.setInputFiles('#capturePhoto', JPG);
await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);
await page.click('#reviewSend');
await page.waitForTimeout(5000);
await page.evaluate(() => document.querySelector('#queueWrap')?.scrollIntoView({ block: 'center' }));
await page.waitForTimeout(400);
await page.screenshot({ path: OUT });
console.log('saved', OUT);
await browser.close();
