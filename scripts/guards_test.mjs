/**
 * Guards and guidance, in two phases because they need differently tuned servers:
 *
 *   phase rate   server started with UPLOAD_MAX:2   → the 429 tells the guest to wait
 *                npx wrangler dev --port 8790 --local --var UPLOAD_MAX:2 --var UPLOAD_WINDOW_S:600
 *                node scripts/guards_test.mjs rate
 *
 *   phase ui     server started with a normal cap and a tiny video budget
 *                npx wrangler dev --port 8791 --local --var VIDEO_BUDGET_MB:1
 *                BASE_URL=http://127.0.0.1:8791 node scripts/guards_test.mjs ui
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8790').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const PHASE = process.argv[2] || 'all';
const JPG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const rows = [];
const check = (id, what, ok, info = '') => {
  rows.push(ok === true);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(6)} ${what}${info ? `  [${info}]` : ''}`);
};

const ID_MAX = 9_999_999_999_999;
const newId = () => `${ID_MAX - Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

async function upload(bytes, ctype, ext, kind) {
  const id = newId();
  const url = `${ORIGIN}/api/upload?e=${CODE}&id=${id}&kind=${kind}&ext=${ext}&name=${encodeURIComponent('ทดสอบ การ์ด')}`;
  const r = await fetch(url, { method: 'POST', body: bytes, headers: { 'content-type': ctype } });
  return { status: r.status, retryAfter: r.headers.get('retry-after'), body: await r.text() };
}

if (PHASE === 'rate' || PHASE === 'all') {
  const jpg = readFileSync(JPG);
  const codes = [];
  let last = null;
  for (let i = 0; i < 3; i += 1) {
    last = await upload(jpg, 'image/jpeg', 'jpg', 'photo');
    codes.push(last.status);
  }
  check('RATE', 'third upload over the cap is 429 + too_fast + retry-after',
    codes[2] === 429 && /too_fast/.test(last.body) && Number(last.retryAfter) > 0,
    `${codes.join('/')} retry-after ${last.retryAfter}`);
}

if (PHASE === 'ui' || PHASE === 'all') {
  // ── B. video budget ─────────────────────────────────────────────────────
  const head = Buffer.alloc(224);
  head.writeUInt32BE(24, 0);
  head.write('ftypisom', 4, 'ascii');
  const clip = Buffer.concat([head, Buffer.alloc(600 * 1024)]);
  const first = await upload(clip, 'video/mp4', 'mp4', 'video');
  const second = await upload(clip, 'video/mp4', 'mp4', 'video');
  check('VIDEO', 'budget spent after the first clip',
    first.status === 200 && second.status === 507 && /video_full/.test(second.body),
    `${first.status} then ${second.status}`);

  // ── C/D. in-app browser notice ──────────────────────────────────────────
  const banner = async (ua) => {
    const browser = await chromium.launch({ executablePath: CHROME, headless: true });
    const ctx = await browser.newContext({ ...devices['iPhone 13'], userAgent: ua });
    const page = await ctx.newPage();
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1300);
    const state = await page.evaluate(() => {
      const el = document.querySelector('#inAppNotice');
      return { hidden: el ? el.hidden : true, text: el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 50) : '' };
    });
    await browser.close();
    return state;
  };
  const line = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Line/13.19.0';
  const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const a = await banner(line);
  const b = await banner(safari);
  check('INAPP', 'notice shows in LINE, hidden in Safari',
    a.hidden === false && b.hidden === true,
    `line hidden=${a.hidden} | safari hidden=${b.hidden}`);

  // ── E. search reaches a photo on a later page ───────────────────────────
  const p1 = await (await fetch(`${ORIGIN}/api/list?e=${CODE}`)).json();
  const firstIds = new Set((p1.items || []).map((i) => i.id));
  let cursor = p1.cursor;
  let older = null;
  for (let i = 0; i < 6 && cursor && !older; i += 1) {
    const page = await (await fetch(`${ORIGIN}/api/list?e=${CODE}&cursor=${encodeURIComponent(cursor)}`)).json();
    const hit = (page.items || []).find((it) => !firstIds.has(it.id) && it.guest);
    if (hit) older = hit.guest;
    cursor = page.cursor;
  }
  if (!older) {
    check('SEARCH', 'search reaches a photo on a later page', 'skip', 'album has one page');
  } else {
    const browser = await chromium.launch({ executablePath: CHROME, headless: true });
    const ctx = await browser.newContext({ ...devices['Pixel 5'] });
    const page = await ctx.newPage();
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await page.click('.tab[data-tab="album"]');
    await page.waitForTimeout(1500);
    await page.fill('#albumSearch', older);
    await page.click('#albumSearchBtn');
    await page.waitForTimeout(7000);
    const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
    check('SEARCH', 'search reaches a photo on a later page', tiles > 0, `guest "${older}" → ${tiles} tiles`);
    await browser.close();
  }
}

const pass = rows.filter(Boolean).length;
console.log(`\nRESULT: ${pass === rows.length ? 'PASS' : 'FAIL'} (${pass}/${rows.length})`);
process.exit(pass === rows.length ? 0 : 1);
