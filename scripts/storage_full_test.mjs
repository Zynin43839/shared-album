/**
 * The storage-full answer, fired for real.
 *
 *   npx wrangler dev --port 8797 --local --var SIMULATE_STORAGE_FULL:1
 *   BASE_URL=http://127.0.0.1:8797 node scripts/storage_full_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8797').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const JPG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'] });
const page = await ctx.newPage();
const name = `ทดสอบ เต็ม ${Math.floor(Math.random() * 9000 + 1000)}`;

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1400);
await page.fill('#guestName', name);
await page.setInputFiles('#capturePhoto', JPG);
await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);
await page.click('#reviewSend');
await page.waitForTimeout(6000);

const state = await page.evaluate(() => ({
  toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent : '',
  body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300),
  queue: [...document.querySelectorAll('#queue li')].map((li) => li.textContent.replace(/\s+/g, ' ').slice(0, 40)),
}));

const list = await (await fetch(`${ORIGIN}/api/list?e=${CODE}`)).json();
const items = (list.items || []).filter((it) => it.guest === name).length;

const told = /เต็ม/.test([state.body, state.toast, state.queue.join(' ')].join(' '));
console.log('toast :', state.toast.slice(0, 80));
console.log('queue :', state.queue);
console.log('items :', items);
console.log(`\nRESULT: ${told && items === 0 ? 'PASS' : 'FAIL'} (message ${told}, items ${items})`);
await browser.close();
process.exit(told && items === 0 ? 0 : 1);
