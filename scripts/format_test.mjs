/**
 * Real-format checks: a genuine HEIC converts and uploads; an iPhone .mov clip
 * is refused with a clear message (Chromium cannot play HEVC).
 *
 *   BASE_URL=http://127.0.0.1:8796 node scripts/format_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import os from 'node:os';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8796').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const HEIC = path.join(os.tmpdir(), 'opencode', 'heic', 'sample1.heic');

const rows = [];
const check = (id, what, ok, info = '') => {
  rows.push(ok === true);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(9)} ${what}${info ? `  [${info}]` : ''}`);
};

const ID_MAX = 9_999_999_999_999;
async function countGuest(name) {
  let cursor = null;
  let n = 0;
  for (let i = 0; i < 15; i += 1) {
    const url = `${ORIGIN}/api/list?e=${CODE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const d = await (await fetch(url)).json();
    n += (d.items || []).filter((it) => it.guest === name).length;
    cursor = d.cursor;
    if (!cursor) break;
  }
  return n;
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

// ── real HEIC ─────────────────────────────────────────────────────────────
{
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  const name = `ทดสอบ ฮีกจริง ${Math.floor(Math.random() * 9000 + 1000)}`;
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 80)));
  try {
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1300);
    await page.fill('#guestName', name);
    await page.setInputFiles('#capturePhoto', HEIC);
    await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.click('#reviewSend').catch(() => {});
    await page.waitForTimeout(9000);
    const items = await countGuest(name);
    let kind = '';
    if (items) {
      const list = await (await fetch(`${ORIGIN}/api/list?e=${CODE}`)).json();
      const mine = (list.items || []).find((it) => it.guest === name);
      const head = await fetch(ORIGIN + mine.url);
      const bytes = new Uint8Array(await head.arrayBuffer()).slice(0, 3);
      kind = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' ');
    }
    check('HEIC-REAL', 'a real HEIC is converted and stored as JPEG',
      items === 1 && kind.startsWith('ff d8 ff'), `items ${items}, first bytes ${kind || 'n/a'}, errors ${errs.length}`);
  } catch (e) {
    check('HEIC-REAL', 'a real HEIC is converted and stored as JPEG', false, String(e).slice(0, 90));
  }
  await ctx.close();
}

// ── .mov clip ─────────────────────────────────────────────────────────────
{
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  const name = `ทดสอบ คลิป mov ${Math.floor(Math.random() * 9000 + 1000)}`;
  try {
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1300);
    await page.fill('#guestName', name);
    const mov = path.join(os.tmpdir(), 'opencode', 'codecs', 'iphone.mov');
    const head = Buffer.alloc(224);
    head.writeUInt32BE(20, 0);
    head.write('ftypqt  ', 4, 'ascii');
    const fs = await import('node:fs');
    fs.mkdirSync(path.dirname(mov), { recursive: true });
    fs.writeFileSync(mov, Buffer.concat([head, Buffer.alloc(200 * 1024)]));

    await page.setInputFiles('#captureVideo', mov).catch(() => {});
    await page.waitForTimeout(2500);
    const review = await page.evaluate(() => !document.querySelector('#reviewWrap')?.hidden);
    if (review) {
      await page.click('#reviewSend').catch(() => {});
      await page.waitForTimeout(5000);
    }
    const items = await countGuest(name);
    const told = await page.evaluate(() => /iPhone|\.mov|Android/.test(document.body.innerText));
    check('MOV', 'an iPhone .mov clip is refused, not stored unplayable',
      items === 0 && (told || !review), `review ${review}, items ${items}, message ${told}`);
  } catch (e) {
    check('MOV', 'an iPhone .mov clip is refused, not stored unplayable', false, String(e).slice(0, 90));
  }
  await ctx.close();
}

await browser.close();
const pass = rows.filter(Boolean).length;
console.log(`\nRESULT: ${pass === rows.length ? 'PASS' : 'FAIL'} (${pass}/${rows.length})`);
process.exit(pass === rows.length ? 0 : 1);
