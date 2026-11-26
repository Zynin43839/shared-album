/**
 * Stored-XSS check: a guest name is data, never markup.
 *
 * Uploads a photo whose guest name is an <img onerror> payload, then opens the
 * album in Chromium and asserts three things: the payload never executed, the
 * badge shows the literal string, and no element was created from it.
 *
 *   BASE_URL=http://127.0.0.1:8795 EVENT_CODE=demo-code node scripts/security_xss_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8795').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const JPEG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');
const PAYLOAD = '<img src=x onerror="window.__xss=1"> รูปทดสอบ';

const id = `xss-${Date.now()}`;
const url = `${BASE}/api/upload?e=${CODE}&kind=photo&id=${id}&ext=jpg&name=${encodeURIComponent(PAYLOAD)}`;
const up = await fetch(url, {
  method: 'POST',
  headers: { 'content-type': 'image/jpeg', 'content-length': String(readFileSync(JPEG).length) },
  body: readFileSync(JPEG),
});
const stored = await up.json().catch(() => ({}));

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
let dialogs = 0;
page.on('dialog', async (d) => { dialogs += 1; await d.dismiss(); });

await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(3500);

const state = await page.evaluate(() => {
  const badges = [...document.querySelectorAll('#grid .badge')];
  const hit = badges.find((b) => b.textContent.includes('<img'));
  return {
    flag: window.__xss === undefined ? 'undefined' : String(window.__xss),
    badgeText: hit ? hit.textContent.trim().slice(0, 60) : '',
    injected: document.querySelectorAll('#grid img[src="x"]').length,
    asText: Boolean(hit),
  };
});
await browser.close();

const pass =
  up.status === 200 &&
  state.flag === 'undefined' &&
  state.injected === 0 &&
  state.asText &&
  dialogs === 0;

console.log(
  `${pass ? 'PASS' : 'FAIL'}  XSS1  a guest name is rendered as text` +
    `  [status ${up.status}, flag ${state.flag}, injected ${state.injected}, text ${state.asText}, dialogs ${dialogs}]`
);
if (!pass) {
  console.log('      stored:', JSON.stringify(stored).slice(0, 120));
  console.log('      badge :', JSON.stringify(state.badgeText));
}
console.log(`\nRESULT: ${pass ? 'PASS' : 'FAIL'} (1/1)`);
process.exit(pass ? 0 : 1);
