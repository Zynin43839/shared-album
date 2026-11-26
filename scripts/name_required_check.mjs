/** Production check: one name unlocks the camera, an empty field does not. */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = 'https://shared-album.shared-album.workers.dev';
const CODE = 'demo-2027';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);

const read = () =>
  page.evaluate(() => ({
    gate: document.querySelector('#nameGate')?.hidden === false ? document.querySelector('#nameGate').textContent.trim() : '',
    locked: document.querySelector('#capturePhoto')?.disabled,
    label: document.querySelector('#tab-shoot .card .field span')?.textContent.trim(),
    placeholder: document.querySelector('#guestName')?.getAttribute('placeholder'),
  }));

const empty = await read();
await page.fill('#guestName', 'สมชาย');
await page.waitForTimeout(400);
const one = await read();
await page.fill('#guestName', 'สมชาย ใจดี');
await page.waitForTimeout(400);
const full = await read();

console.log('empty:', JSON.stringify(empty));
console.log('one  :', JSON.stringify(one));
console.log('full :', JSON.stringify(full));

const ok =
  empty.gate.length > 0 && empty.locked === true &&
  one.gate === '' && one.locked === false &&
  full.gate === '' && full.locked === false &&
  one.label === 'ชื่อ';

console.log(`\nRESULT: ${ok ? 'PASS' : 'FAIL'}`);
await browser.close();
process.exit(ok ? 0 : 1);
