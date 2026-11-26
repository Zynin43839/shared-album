/**
 * Screenshot the six cards exactly as the browser paints them.
 *
 * The mockups in the repo were rendered by a Node script; this one goes through
 * the real page, so what is captured here is what a guest downloads.
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/card_shots.mjs
 * Out: docs/screenshots/cards/app-<id>.png + app-cardtab.png
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'cards');

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'networkidle' });
await page.locator('.tab[data-tab="card"]').click({ force: true });
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 20000 });
await page.waitForTimeout(500);

// a sample guest, so the thanking line is visible in the delivery shots
if (process.env.GUEST_NAME) {
  await page.fill('#cardName', process.env.GUEST_NAME);
  await page.waitForTimeout(400);
}

await page.screenshot({ path: path.join(OUT, 'app-cardtab.png'), fullPage: true });

const ids = await page.evaluate(() =>
  [...document.querySelectorAll('.cardTpl')].map((b) => b.title)
);
console.log('designs:', ids.join(' | '));

const files = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];
for (let i = 0; i < files.length; i += 1) {
  await page.locator('.cardTpl').nth(i).click();
  await page.waitForTimeout(600);
  const data = await page.evaluate(() => document.querySelector('#cardCanvas').toDataURL('image/png'));
  const file = path.join(OUT, `app-${files[i]}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log('captured', path.basename(file));
}

// the English line on the design that carries the longest one
await page.locator('#cardLang button[data-lang="en"]').click();
await page.locator('.cardTpl').nth(2).click();
await page.locator('.cardMsg').nth(2).click();
await page.waitForTimeout(700);
const en = await page.evaluate(() =>
  document.querySelector('#cardCanvas').toDataURL('image/png')
);
writeFileSync(path.join(OUT, 'app-f3-en.png'), Buffer.from(en.split(',')[1], 'base64'));
console.log('captured app-f3-en.png');

await browser.close();
