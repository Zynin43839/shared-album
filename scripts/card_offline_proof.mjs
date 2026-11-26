/** Is the thank-you card tab usable with no network at all? */
import { chromium } from 'playwright-core';

const CHROME = `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1217\\chrome-win64\\chrome.exe`;
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'load' });
await page.waitForTimeout(3000);
const cached = await page.evaluate(async () => {
  const keys = await caches.keys();
  const shell = await caches.open(keys.find((k) => k.includes('shell')) || keys[0]);
  const all = await shell.keys();
  return all.map((r) => new URL(r.url).pathname).filter((p) => p.includes('/art/cards/')).length;
});

await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
await page.waitForTimeout(2000);
await page.locator('.tab[data-tab="card"]').click().catch(() => {});
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 25000 }).catch(() => {});
const card = await page.evaluate(() => ({
  frames: document.querySelectorAll('.cardTpl').length,
  blessings: document.querySelectorAll('.cardMsg').length,
  canvasPainted: (document.querySelector('#cardCanvas')?.toDataURL() || '').length > 5000,
}));

console.log(`card assets in cache: ${cached}`);
console.log('offline card tab:', JSON.stringify(card));
await browser.close();
