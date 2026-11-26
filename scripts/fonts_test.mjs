/**
 * Self-hosted fonts: the page must load every family from /fonts and never
 * contact fonts.googleapis.com or fonts.gstatic.com.
 *
 *   BASE_URL=http://127.0.0.1:8788 EVENT_CODE=demo-code node scripts/fonts_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8788').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const fails = [];
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
  if (!ok) fails.push(id);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();

const thirdParty = [];
const csp = [];
page.on('request', (r) => {
  if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) thirdParty.push(r.url());
});
page.on('console', (m) => {
  if (/Content Security Policy/i.test(m.text())) csp.push(m.text());
});

const css = await page.request.get(`${BASE}/fonts/fonts.css`);
check('F01', css.status() === 200, `fonts.css ${css.status()}`);

await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  await Promise.all([
    document.fonts.load('16px "IBM Plex Sans Thai"', 'ก'),
    document.fonts.load('600 16px "Fraunces"', 'A'),
    document.fonts.load('600 16px "Noto Serif Thai"', 'ก'),
  ]);
  await document.fonts.ready;
});
await page.waitForTimeout(1200);

const info = await page.evaluate(() => ({
  plex: document.fonts.check('16px "IBM Plex Sans Thai"', 'ก'),
  fraunces: document.fonts.check('600 16px "Fraunces"', 'A'),
  serifThai: document.fonts.check('600 16px "Noto Serif Thai"', 'ก'),
  bodyFamily: getComputedStyle(document.body).fontFamily,
  headFamily: getComputedStyle(document.querySelector('#eventNames') || document.body).fontFamily,
  status: document.fonts.status,
}));

check('F02', info.plex, 'IBM Plex Sans Thai loaded');
check('F03', info.fraunces, 'Fraunces loaded');
check('F04', info.serifThai, 'Noto Serif Thai loaded');
check('F05', info.bodyFamily.includes('IBM Plex Sans Thai'), info.bodyFamily);
check('F06', info.headFamily.includes('Fraunces'), info.headFamily);
check('F07', thirdParty.length === 0, `third-party font requests: ${thirdParty.length}`);
check('F08', csp.length === 0, `CSP violations: ${csp.length}`);
check('F09', info.status === 'loaded', `font status ${info.status}`);

await browser.close();
if (fails.length) {
  console.log(`\nRESULT: FAIL (${fails.length}) ${fails.join(', ')}`);
  process.exit(1);
}
console.log('\nRESULT: PASS');
