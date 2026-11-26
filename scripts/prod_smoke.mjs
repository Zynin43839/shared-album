/**
 * Read-only smoke test against the live album: does it load, do the three tabs
 * work, and does the security policy block anything it should not?
 *
 * Uploads nothing, so it is safe to run against production at any time.
 *
 * Run: node scripts/prod_smoke.mjs
 */
import { chromium, webkit, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const URL_ = `${ORIGIN}/?e=${CODE}`;

const rows = [];
const check = (id, what, ok, info = '') => {
  rows.push(ok === true);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(6)} ${what}${info ? `  [${info}]` : ''}`);
};

async function probe(browser, label, context) {
  const ctx = await browser.newContext(context);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 80)));
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`.slice(0, 100));
    });
  });
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(2500);
  const title = await page.evaluate(() => (document.querySelector('h1')?.textContent || '').trim());
  await page.click('.tab[data-tab="album"]');
  await page.waitForTimeout(3500);
  const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
  // an album with no photos yet is a valid state (right after the purge), so the
  // check is "photos or the empty message", not "at least one photo"
  const empty = await page.evaluate(() => {
    const el = document.querySelector('#albumEmpty');
    return el && !el.hidden ? (el.innerText || '').trim().length : 0;
  });
  await page.click('.tab[data-tab="card"]');
  await page.waitForTimeout(3000);
  const frames = await page.evaluate(() => document.querySelectorAll('.cardTemplates .cardTpl').length);
  const csp = await page.evaluate(() => window.__csp || []);
  check(label, 'loads, album renders, card tab renders, no CSP violation',
    title.length > 0 && (tiles > 0 || empty > 0) && frames >= 6 && csp.length === 0 && errs.length === 0,
    `"${title}", ${tiles} tiles, ${frames} frames, ${csp.length} CSP, ${errs.length} errors` +
      (csp.length ? ` :: ${csp.slice(0, 2).join(' | ')}` : ''));
  await ctx.close();
}

const chrome = await chromium.launch({ executablePath: CHROME, headless: true });
await probe(chrome, 'chrome', { ...devices['iPhone 13'] });
await chrome.close();

const wk = await webkit.launch({ headless: true });
await probe(wk, 'webkit', { ...devices['iPhone 13'] });
await wk.close();

const pass = rows.filter(Boolean).length;
console.log(`\nRESULT: ${pass === rows.length ? 'PASS' : 'FAIL'} (${pass}/${rows.length})`);
process.exit(pass === rows.length ? 0 : 1);
