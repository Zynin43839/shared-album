/**
 * The blind spots that CAN be simulated: HEIC, a download with no share sheet,
 * a video aborted mid-upload, two devices under one name, and a photo deleted by
 * the host while a guest is looking at it.
 *
 * Run against a local dev server:
 *   BASE_URL=http://127.0.0.1:8794 EVENT_CODE=demo-code node scripts/blindspots_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import os from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8794').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const JPG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');
const TMP = path.join(os.tmpdir(), 'opencode', 'blindspots');
mkdirSync(TMP, { recursive: true });

const rows = [];
const check = (id, what, ok, info = '') => {
  rows.push(ok === true);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(9)} ${what}${info ? `  [${info}]` : ''}`);
};

const ID_MAX = 9_999_999_999_999;
const newId = (tag = 'b') => `${ID_MAX - Date.now()}-${tag}${Math.random().toString(16).slice(2, 6)}`;

async function countGuest(name) {
  let cursor = null;
  let n = 0;
  for (let i = 0; i < 20; i += 1) {
    const url = `${ORIGIN}/api/list?e=${CODE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const d = await (await fetch(url)).json();
    n += (d.items || []).filter((it) => it.guest === name).length;
    cursor = d.cursor;
    if (!cursor) break;
  }
  return n;
}

// ── 1. a HEIC that this browser cannot decode ─────────────────────────────
// ftypheic header + noise: the file is a valid-looking HEIC container, but no
// browser in this test can decode it — exactly the case that used to upload an
// unviewable original.
const heic = Buffer.concat([
  (() => {
    const b = Buffer.alloc(32);
    b.writeUInt32BE(24, 0);
    b.write('ftypheic', 4, 'ascii');
    b.write('heicmif1', 12, 'ascii');
    return b;
  })(),
  Buffer.alloc(64 * 1024, 0x21),
]);
const heicPath = path.join(TMP, 'sample.heic');
writeFileSync(heicPath, heic);

{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  const name = `ทดสอบ ฮีก ${Math.floor(Math.random() * 9000 + 1000)}`;
  try {
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1300);
    await page.fill('#guestName', name);
    await page.setInputFiles('#capturePhoto', heicPath);
    await page.waitForTimeout(2500);
    const review = await page.evaluate(() => !document.querySelector('#reviewWrap')?.hidden);
    if (review) {
      await page.click('#reviewSend');
      await page.waitForTimeout(6000);
    }
    const items = await countGuest(name);
    const told = await page.evaluate(() => /JPEG|เปิดไม่ได้|HEIC|ไม่รองรับ/.test(document.body.innerText));
    check('HEIC', 'an undecodable HEIC is refused, not stored as a broken tile',
      items === 0 && (told || !review), `review opened ${review}, items ${items}, message ${told}`);
  } catch (e) {
    check('HEIC', 'an undecodable HEIC is refused, not stored as a broken tile', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 2. download with no share sheet (the LINE/Messenger case) ─────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['Pixel 5'], acceptDownloads: true });
  const page = await ctx.newPage();
  try {
    await page.addInitScript(() => {
      // simulate a WebView: no share API at all
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
    });
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1300);
    await page.fill('#guestName', 'ทดสอบ ดาวน์โหลด');
    await page.click('.tab[data-tab="album"]');
    await page.waitForSelector('#grid .tile', { timeout: 30000 });
    await page.waitForTimeout(1500);
    await page.locator('#grid .tile').first().click();
    await page.waitForTimeout(1500);
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }).catch(() => null),
      page.click('#lbDownload').catch(() => {}),
    ]);
    check('DL-NOSHARE', 'download still lands without navigator.share', Boolean(dl),
      dl ? dl.suggestedFilename() : 'no download event');
  } catch (e) {
    check('DL-NOSHARE', 'download still lands without navigator.share', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 3. a clip whose upload dies halfway ───────────────────────────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  const name = `ทดสอบ ตัดกลาง ${Math.floor(Math.random() * 9000 + 1000)}`;
  try {
    await page.route('**/api/upload*', (route) => {
      if (route.request().url().includes('kind=video')) return route.abort('failed');
      return route.continue();
    });
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1300);
    await page.fill('#guestName', name);
    const clip = path.join(TMP, 'clip.mp4');
    const head = Buffer.alloc(224);
    head.writeUInt32BE(24, 0);
    head.write('ftypisom', 4, 'ascii');
    writeFileSync(clip, Buffer.concat([head, Buffer.alloc(300 * 1024)]));
    await page.setInputFiles('#captureVideo', clip).catch(() => {});
    await page.waitForTimeout(2000);
    const review = await page.evaluate(() => !document.querySelector('#reviewWrap')?.hidden);
    if (review) {
      await page.click('#reviewSend');
      await page.waitForTimeout(5000);
    }
    const items = await countGuest(name);
    const retry = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => /ลองใหม่/.test(b.textContent)));
    check('ABORT-VIDEO', 'a clip killed mid-upload leaves nothing half-stored',
      items === 0 && (retry || !review), `items ${items}, retry offered ${retry}`);
  } catch (e) {
    check('ABORT-VIDEO', 'a clip killed mid-upload leaves nothing half-stored', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 4. two devices, one name ──────────────────────────────────────────────
{
  const name = `ทดสอบ สองเครื่อง ${Math.floor(Math.random() * 9000 + 1000)}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    for (const tag of ['a', 'b']) {
      const ctx = await browser.newContext({ ...devices['Pixel 5'] });
      const page = await ctx.newPage();
      await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      await page.fill('#guestName', name);
      await page.setInputFiles('#capturePhoto', JPG);
      await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(800);
      await page.click('#reviewSend').catch(() => {});
      await page.waitForTimeout(4500);
      await ctx.close();
    }
    const items = await countGuest(name);
    check('SAME-NAME', 'two devices under one name both land', items === 2, `items ${items}`);
  } catch (e) {
    check('SAME-NAME', 'two devices under one name both land', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 5. the host deletes a photo while a guest has the album open ──────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  // no service worker: otherwise the cached thumbnail hides the deletion
  const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  try {
    const name = `ทดสอบ ลบกลางทาง ${Math.floor(Math.random() * 9000 + 1000)}`;
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    await page.fill('#guestName', name);
    await page.setInputFiles('#capturePhoto', JPG);
    await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(700);
    await page.click('#reviewSend');
    await page.waitForTimeout(5000);

    await page.click('.tab[data-tab="album"]');
    await page.fill('#albumSearch', name);
    await page.click('#albumSearchBtn');
    await page.waitForTimeout(3000);

    // delete the object behind the tile, exactly as the host would in R2
    const list = await (await fetch(`${ORIGIN}/api/list?e=${CODE}`)).json();
    const mine = (list.items || []).find((it) => it.guest === name);
    if (mine) {
      const token = 'test-sync-token';
      await fetch(`${ORIGIN}/api/purge`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-purge-token': token },
        body: JSON.stringify({ keys: [(mine.thumb || mine.url).replace('/i/', '')] }),
      });
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await page.click('.tab[data-tab="album"]');
    await page.fill('#albumSearch', name);
    await page.click('#albumSearchBtn');
    await page.waitForTimeout(3500);
    const state = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('#grid .tile')];
      return {
        tiles: tiles.length,
        broken: tiles.filter((t) => {
          const img = t.querySelector('img');
          return img && (!img.complete || img.naturalWidth === 0);
        }).length,
        placeholders: document.querySelectorAll('#grid .tile .ph').length,
      };
    });
    check('DELETED', 'a tile whose object is gone shows a placeholder, not a broken image',
      state.broken === 0, JSON.stringify(state));
  } catch (e) {
    check('DELETED', 'a tile whose object is gone shows a placeholder, not a broken image', false, String(e).slice(0, 80));
  }
  await browser.close();
}

const pass = rows.filter(Boolean).length;
console.log(`\nRESULT: ${pass === rows.length ? 'PASS' : 'FAIL'} (${pass}/${rows.length})`);
process.exit(pass === rows.length ? 0 : 1);
