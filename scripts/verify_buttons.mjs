/** Verify the two things the owner says are broken on production. */
import { chromium } from 'playwright-core';

const CHROME = `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1217\\chrome-win64\\chrome.exe`;
const URL_ = `${(process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '')}/?e=${process.env.EVENT_CODE || 'demo-2027'}`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 80)));

await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.fill('#guestName', 'สมชาย ใจดี');
await page.waitForTimeout(300);

// 1) the camera button must open a file chooser
let chooser = false;
page.once('filechooser', () => { chooser = true; });
await page.locator('.actions label.btn.primary').click().catch(() => {});
await page.waitForTimeout(1200);

// 2) the card download must produce a file
await page.click('.tab[data-tab="card"]').catch(() => {});
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 25000 }).catch(() => {});
const [dl] = await Promise.all([
  page.waitForEvent('download', { timeout: 25000 }).catch(() => null),
  page.click('#cardDownload').catch(() => {}),
]);

console.log('pageerrors:', errs.length ? errs.slice(0, 2) : 'none');
console.log('capture opens file chooser:', chooser);
console.log('card download:', dl ? dl.suggestedFilename() : 'NO FILE');
await browser.close();
