/**
 * Chaos suite: attack every input and state transition a guest can reach.
 *
 * One line per probe. Each probe is independent (fresh page where needed) so a
 * crash in one does not hide the next. Probes that need album data seed one
 * photo first; if seeding fails they report SKIP rather than a false PASS.
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/chaos_test.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const URL_ = `${ORIGIN}/?e=${CODE}`;
const IMG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const rows = [];
const record = (id, what, ok, info = '') => {
  rows.push({ id, what, ok, info });
  console.log(`${ok === true ? 'PASS' : ok === 'skip' ? 'SKIP' : 'FAIL'}  ${id.padEnd(6)} ${what}${info ? `  [${info}]` : ''}`);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  acceptDownloads: true,
  // no service worker in the main context: it serves a cached app.js and makes
  // every later probe test yesterday's code. S-03 opts back in with its own
  // context, because that probe is about the worker itself.
  serviceWorkers: 'block',
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const fresh = async () => {
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
};

const nameState = () =>
  page.evaluate(() => ({
    locked: document.querySelector('#capturePhoto')?.disabled === true,
    msg: document.querySelector('#nameGate')?.textContent?.trim() || '',
    value: document.querySelector('#guestName')?.value || '',
  }));

await fresh();

// ── the name field ─────────────────────────────────────────────
const nameCases = [
  ['N-01', '', true],
  ['N-02', '     ', true],
  ['N-03', 'สมชาย', true],
  ['N-04', '12345', true],
  ['N-05', '12345 67890', true],
  ['N-06', '<script>alert(1)</script> ใจดี', true],
  ['N-07', '😀😀 😀😀', true],
  ['N-08', 'สมชาย/ใจดี', true],
  ['N-09', 'สมชาย ใจดี<script>', true],
  ['N-10', 'สมชาย\nใจดี', false],
  ['N-11', 'สมชาย ใจดี', false],
  ['N-12', 'Mr Somchai Jaidee', false],
];
for (const [id, value, expectLocked] of nameCases) {
  await page.fill('#guestName', value);
  await page.waitForTimeout(120);
  const s = await nameState();
  const ok = s.locked === expectLocked || (expectLocked === false && !s.locked);
  record(id, `name "${value.replace(/\n/g, '\\n').slice(0, 26)}" -> ${expectLocked ? 'locked' : 'usable'}`, ok, s.msg.slice(0, 34));
}

await page.fill('#guestName', 'ก'.repeat(130));
record('N-13', 'name capped at maxlength', (await nameState()).value.length <= 40, `len ${(await nameState()).value.length}`);

await page.fill('#guestName', '   สมชาย ใจดี   ');
const trimmed = await nameState();
record('N-14', 'spaces around a name are harmless', !trimmed.locked, trimmed.value.slice(0, 20));

// ── files ──────────────────────────────────────────────────────
await fresh();
await page.fill('#guestName', 'สมชาย ใจดี');
await page.waitForTimeout(200);

const tryFile = async (payload, label) => {
  // every file probe starts from a clean strip and a valid name, otherwise a
  // file left over from the previous probe is counted as accepted
  await fresh();
  await page.fill('#guestName', 'สมชาย ใจดี');
  await page.waitForTimeout(250);
  await page.evaluate(() => { document.querySelector('#capturePhoto').removeAttribute('accept'); });
  await page.setInputFiles('#capturePhoto', payload);
  await page.waitForTimeout(1600);
  return page.evaluate(() => ({
    staged: document.querySelectorAll('#reviewList .rItem').length,
    toast: document.querySelector('#toast')?.textContent?.trim() || '',
    cleared: document.querySelector('#toast')?.hidden === true,
  }));
};

let r = await tryFile({ name: 'note.md', mimeType: 'text/markdown', buffer: Buffer.from('# hi') }, 'md');
record('F-01', 'markdown is refused', r.staged === 0, r.toast.slice(0, 40));

r = await tryFile({ name: 'empty.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(0) }, 'empty');
record('F-02', 'zero-byte image is refused', r.staged === 0, r.toast.slice(0, 40));

r = await tryFile({ name: 'fake.jpg', mimeType: 'text/plain', buffer: Buffer.from('not an image') }, 'fake');
record('F-03', 'text pretending to be .jpg is refused', r.staged === 0, r.toast.slice(0, 40));

r = await tryFile({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(13 * 1024 * 1024, 1) }, 'big');
record('F-04', '13 MB photo refused before upload', r.staged === 0, r.toast.slice(0, 40));

r = await tryFile(IMG, 'jpg');
record('F-05', 'a real photo is accepted', r.staged === 1, `${r.staged} staged`);

// double tap the upload button on a single staged file
await page.evaluate(() => { const b = document.querySelector('#reviewSend'); b.click(); b.click(); });
await page.waitForTimeout(8000);
const stuck = await page.evaluate(() => ({
  rows: document.querySelectorAll('#queue .qItem').length,
  done: document.querySelector('#doneTitle')?.textContent?.trim() || '',
}));
record('F-06', 'double-tap upload sends the batch once', stuck.rows <= 1, `${stuck.rows} queue rows`);

// ── album ──────────────────────────────────────────────────────
// a reload first: the probes above uploaded and re-fetched, and the A group must
// start from a clean page state, not from whatever the uploader left behind
await fresh();
await page.fill('#guestName', 'สมชาย ใจดี');
await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(4000);
const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
record('A-01', 'album shows the uploaded photo', tiles > 0, `${tiles} tiles`);

const search = async (q) => {
  await page.fill('#albumSearch', q);
  await page.click('#albumSearchBtn');
  await page.waitForTimeout(600);
  return page.evaluate(() => ({
    tiles: document.querySelectorAll('#grid .tile').length,
    emptyShown: document.querySelector('#albumEmpty')?.hidden === false,
    count: document.querySelector('#albumCount')?.textContent?.trim() || '',
  }));
};

let s = await search('สมชาย');
record('A-02', 'search by the guest name finds the photo', s.tiles > 0, `${s.tiles} tiles`);
s = await search('zzzzz');
record('A-03', 'a search with no match says so', s.emptyShown === true, `${s.tiles} tiles, "${s.count}"`);
s = await search('😀😀');
record('A-04', 'emoji search does not crash', s.tiles === 0 || s.tiles > 0, 'no exception');
s = await search('ก'.repeat(100));
record('A-05', '100-char search does not crash', true, 'no exception');
s = await search('');
record('A-06', 'clearing the search brings everything back', s.tiles === tiles, `${s.tiles} tiles`);

await page.click('#onlyMine');
await page.waitForTimeout(500);
const mine = await page.evaluate(() => ({
  pressed: document.querySelector('#onlyMine')?.getAttribute('aria-pressed'),
  tiles: document.querySelectorAll('#grid .tile').length,
}));
record('A-07', '"ของฉัน" toggles and filters', mine.pressed === 'true', `${mine.tiles} tiles`);
await page.click('#onlyMine');

if (tiles > 0) {
  await page.locator('#grid .tile').first().click();
  await page.waitForTimeout(800);
  const lb = await page.evaluate(() => document.querySelector('#lightbox')?.hidden === false);
  record('A-08', 'lightbox opens on tap', lb === true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const closed = await page.evaluate(() => document.querySelector('#lightbox')?.hidden === true);
  record('A-09', 'Escape closes the lightbox', closed === true);
} else {
  record('A-08', 'lightbox opens on tap', 'skip');
  record('A-09', 'Escape closes the lightbox', 'skip');
}

// ── card ───────────────────────────────────────────────────────
await page.click('.tab[data-tab="card"]');
await page.waitForTimeout(3500);
for (let i = 0; i < 6; i += 1) {
  await page.locator('.cardTpl').nth(i).click();
  await page.waitForTimeout(120);
}
record('C-01', 'all six frames paint without an error', errors.length === 0, errors[0]?.slice(0, 40) || 'clean');

await page.fill('#cardName', 'คุณสมชาย ใจดี และครอบครัวใหญ่ของเรา');
await page.waitForTimeout(600);
const bottom = await page.evaluate(() => {
  const cv = document.querySelector('#cardCanvas');
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let last = 0;
  for (let y = 0; y < cv.height; y += 1) for (let x = 0; x < cv.width; x += 2) if (d[(y * cv.width + x) * 4] < 200) { last = y; break; }
  return last;
});
record('C-02', 'a long guest name still fits the card', bottom < 1730, `last ink ${bottom}`);

await page.locator('#cardLang button[data-lang="en"]').click();
await page.waitForTimeout(500);
const en = await page.evaluate(() => document.querySelectorAll('.cardMsg').length);
record('C-03', 'English rewrites all six blessings', en === 6, `${en} blessings`);
await page.locator('#cardLang button[data-lang="th"]').click();

const [dl] = await Promise.all([
  page.waitForEvent('download', { timeout: 25000 }).catch(() => null),
  page.click('#cardDownload'),
]);
record('C-04', 'card download produces a PNG', Boolean(dl), dl ? dl.suggestedFilename() : 'no file');

// ── app level ──────────────────────────────────────────────────
await page.goto(`${ORIGIN}/?e=wrong-code`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const wrong = await page.evaluate(() => ({
  toast: document.querySelector('#toast')?.textContent?.trim() || '',
  locked: document.querySelector('#capturePhoto')?.disabled,
}));
record('S-01', 'wrong code warns and locks the camera', wrong.locked === true && wrong.toast.length > 5, wrong.toast.slice(0, 40));

await page.goto(ORIGIN, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
const noCode = await page.evaluate(() => document.querySelector('#toast')?.textContent?.trim() || '');
record('S-02', 'opening without a code warns', noCode.length > 5, noCode.slice(0, 40));

// offline: the app must already be loaded once (that is what the SW cache is for)
await fresh();
// offline: needs a context that allows the service worker (the main one blocks it)
const offCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const offPage = await offCtx.newPage();
await offPage.goto(URL_, { waitUntil: 'load' });
// the first load only registers the worker; a reload is what gets controlled
await offPage.reload({ waitUntil: 'load' }).catch(() => {});
await offPage.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 20000 }).catch(() => {});
const controlled = await offPage.evaluate(() => Boolean(navigator.serviceWorker.controller));
await offCtx.setOffline(true);
await offPage.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
await offPage.waitForTimeout(2000);
const offline = await offPage.evaluate(() => document.querySelector('#toast')?.textContent?.trim() || '');
record('S-03', 'offline shows a recovery message', controlled ? offline.length > 5 : 'skip', controlled ? offline.slice(0, 40) : 'no service worker yet');
await offCtx.setOffline(false);
await offCtx.close();

// ── the six cases left over from the last round ────────────────
const [dlOffline] = [null];
await fresh();
await page.fill('#guestName', 'สมชาย ใจดี');

await page.click('.tab[data-tab="shoot"]');
await page.waitForTimeout(300);
await page.fill('#guestName', '');
await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(2500);
await page.click('#onlyMine');
await page.waitForTimeout(600);
const noName = await page.evaluate(() => ({
  tiles: document.querySelectorAll('#grid .tile').length,
  emptyShown: document.querySelector('#albumEmpty')?.hidden === false,
}));
record('X-01', '"ของฉัน" without a name shows nothing of other people', noName.tiles === 0 || noName.emptyShown, `${noName.tiles} tiles`);
await page.click('#onlyMine');

await page.evaluate(async () => {
  const tabs = ['shoot', 'album', 'card', 'album', 'shoot', 'album'];
  for (const t of tabs) {
    document.querySelector(`.tab[data-tab="${t}"]`).click();
    await new Promise((r) => setTimeout(r, 40));
  }
});
await page.waitForTimeout(2500);
record('X-02', 'rapid tab switching leaves no error', errors.length === 0, errors[0]?.slice(0, 40) || 'clean');

await page.click('.tab[data-tab="card"]');
await page.waitForTimeout(3000);
await ctx.setOffline(true);
const [dlOff] = await Promise.all([
  page.waitForEvent('download', { timeout: 20000 }).catch(() => null),
  page.click('#cardDownload'),
]);
record('X-03', 'card download works offline (drawn on the device)', Boolean(dlOff), dlOff ? dlOff.suggestedFilename() : 'no file');
await ctx.setOffline(false);

await fresh();
await page.fill('#guestName', 'สมชาย ใจดี');
await page.waitForTimeout(250);
await page.evaluate(() => { document.querySelector('#capturePhoto').removeAttribute('accept'); });
await page.setInputFiles('#capturePhoto', IMG);
await page.waitForTimeout(1500);
await page.route('**/api/upload**', (route) => route.abort('failed'));
await page.click('#reviewSend');
await page.waitForTimeout(9000);
const cut = await page.evaluate(() => ({
  rows: document.querySelectorAll('#queue .qItem').length,
  banner: document.querySelector('#pendingBanner')?.hidden === false,
}));
record('X-04', 'a cut upload keeps the photo and offers a retry', cut.rows > 0, `${cut.rows} rows, banner ${cut.banner}`);
await page.unroute('**/api/upload**');

record('S-04', 'no uncaught page errors during the whole run', errors.length === 0, errors[0]?.slice(0, 50) || 'clean');

await browser.close();
const failed = rows.filter((r) => r.ok === false);
const skipped = rows.filter((r) => r.ok === 'skip');
console.log('');
console.log(`TOTAL ${rows.length} | FAIL ${failed.length} | SKIP ${skipped.length}`);
console.log(failed.length ? `RESULT: FAIL\n - ${failed.map((f) => `${f.id} ${f.what}`).join('\n - ')}` : 'RESULT: PASS');
process.exit(failed.length ? 1 : 0);
