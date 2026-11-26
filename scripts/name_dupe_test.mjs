/**
 * Duplicate-name helper with one-word names.
 *
 * Seeds two photos under "สมชาย", then checks that a third guest typing สมชาย is
 * offered "สมชาย 2" (and never renamed silently), while a unique name is left alone.
 *
 *   BASE_URL=http://127.0.0.1:8804 EVENT_CODE=demo-code node scripts/name_dupe_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8804').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const JPG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');
const fails = [];
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
  if (!ok) fails.push(id);
};

const jpeg = readFileSync(JPG);
for (const n of [1, 2]) {
  const id = `dupe-${Date.now()}-${n}`;
  const url = `${BASE}/api/upload?e=${CODE}&kind=photo&id=${id}&ext=jpg&name=${encodeURIComponent('สมชาย')}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'image/jpeg', 'content-length': String(jpeg.length) },
    body: jpeg,
  });
  if (!r.ok) console.log('seed failed', n, r.status);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);

// a guest who never opens the album types the same one-word name
await page.fill('#guestName', 'สมชาย');
await page.locator('#guestName').blur();
await page.waitForTimeout(1500);

const dupe = await page.evaluate(() => ({
  visible: document.querySelector('#nameDupe')?.hidden === false,
  text: document.querySelector('#nameDupe p')?.textContent.trim() || '',
  action: document.querySelector('#nameDupe button')?.textContent.trim() || '',
  value: document.querySelector('#guestName')?.value,
}));
check('dup1', dupe.visible && /มี/.test(dupe.text), JSON.stringify(dupe));
check('dup2', dupe.action.includes('สมชาย 2'), `action "${dupe.action}"`);
check('dup3', dupe.value === 'สมชาย', `name untouched until the guest agrees: "${dupe.value}"`);

await page.click('#nameDupe button');
await page.waitForTimeout(400);
const after = await page.evaluate(() => ({
  value: document.querySelector('#guestName')?.value,
  stored: localStorage.getItem('guest_name'),
  hidden: document.querySelector('#nameDupe')?.hidden,
}));
check('dup4', after.value === 'สมชาย 2' && after.stored === 'สมชาย 2' && after.hidden === true, JSON.stringify(after));

// a name nobody uses must not be touched
await page.fill('#guestName', 'ปีเตอร์');
await page.locator('#guestName').blur();
await page.waitForTimeout(900);
const unique = await page.evaluate(() => ({
  visible: document.querySelector('#nameDupe')?.hidden === false,
  value: document.querySelector('#guestName')?.value,
}));
check('dup5', unique.visible === false && unique.value === 'ปีเตอร์', JSON.stringify(unique));

await browser.close();
console.log(fails.length ? `\nRESULT: FAIL ${fails.join(', ')}` : '\nRESULT: PASS');
process.exit(fails.length ? 1 : 0);
