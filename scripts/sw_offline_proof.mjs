/**
 * Decisive SW test: after one online visit, cut the network and reload.
 * If tiles and images still appear, the service worker really serves the shell,
 * the list and the thumbnail bundles from Cache Storage.
 */
import { chromium } from 'playwright-core';

const CHROME = `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1217\\chrome-win64\\chrome.exe`;
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const URL_ = `${ORIGIN}/?e=${CODE}`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();

await page.goto(URL_, { waitUntil: 'load' });
await page.fill('#guestName', 'สมชาย ใจดี');
await page.click('.tab[data-tab="album"]');
await page.locator('#grid .tile').first().waitFor({ timeout: 30000 }).catch(() => {});
await page.waitForTimeout(3000);
const online = await page.evaluate(() => ({
  tiles: document.querySelectorAll('#grid .tile').length,
  withSrc: [...document.querySelectorAll('#grid .tile img')].filter((i) => i.getAttribute('src')).length,
}));

// one more visit so the worker is in control and everything is cached
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.locator('.tab[data-tab="album"]').click();
await page.waitForTimeout(2500);

await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
await page.waitForTimeout(2500);
const shellLoaded = await page.evaluate(() => Boolean(document.querySelector('.tab[data-tab="album"]')));
await page.locator('.tab[data-tab="album"]').click().catch(() => {});
await page.waitForTimeout(3500);
const offline = await page.evaluate(() => ({
  tiles: document.querySelectorAll('#grid .tile').length,
  withSrc: [...document.querySelectorAll('#grid .tile img')].filter((i) => i.getAttribute('src')).length,
  toast: document.querySelector('#toast')?.textContent?.trim() || '',
}));

console.log('online :', JSON.stringify(online));
console.log('offline shell loaded:', shellLoaded);
console.log('offline:', JSON.stringify(offline));
await browser.close();
