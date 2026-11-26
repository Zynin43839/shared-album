/** Verify the three fixes on a local dev server. */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8802').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const JPG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');
const fails = [];
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
  if (!ok) fails.push(id);
};

const heic = path.join(process.env.TEMP || '.', 'opencode', 'ux-fake.heic');
const head = Buffer.alloc(32);
head.writeUInt32BE(24, 0);
head.write('ftypheic', 4, 'ascii');
head.write('heicmif1', 12, 'ascii');
writeFileSync(heic, Buffer.concat([head, Buffer.alloc(64 * 1024, 0x21)]));

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.fill('#guestName', 'ทดสอบ ระบบ');

await page.setInputFiles('#capturePhoto', heic);
await page.waitForTimeout(2500);
const afterHeic = await page.evaluate(() => ({
  items: document.querySelectorAll('#reviewList li').length,
  review: !document.querySelector('#reviewWrap')?.hidden,
  toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent.trim() : '',
}));
check('heic-refused-at-pick', afterHeic.items === 0 && /เปิดไม่ได้/.test(afterHeic.toast), JSON.stringify(afterHeic));

await page.setInputFiles('#capturePhoto', JPG);
await page.waitForTimeout(2500);
const afterJpg = await page.evaluate(() => ({
  items: document.querySelectorAll('#reviewList li').length,
  review: !document.querySelector('#reviewWrap')?.hidden,
}));
check('real-photo-staged', afterJpg.items === 1 && afterJpg.review, JSON.stringify(afterJpg));

await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(1200);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
const tab = await page.evaluate(() => document.querySelector('.tab.active')?.dataset.tab);
check('tab-remembered', tab === 'album', `active tab ${tab}`);

const toastBottom = await page.evaluate(() => {
  const el = document.querySelector('#toast');
  el.hidden = false;
  el.textContent = 'ทดสอบตำแหน่ง';
  const r = el.getBoundingClientRect();
  return Math.round(window.innerHeight - r.bottom);
});
check('toast-clear-of-dates', toastBottom >= 60, `toast bottom offset ${toastBottom}px`);

console.log(fails.length ? `RESULT: FAIL ${fails.join(', ')}` : 'RESULT: PASS');
await browser.close();
process.exit(fails.length ? 1 : 0);
