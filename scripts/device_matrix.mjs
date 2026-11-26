/**
 * Device matrix: open the album as a guest on many phone profiles at once.
 *
 * Playwright ships 207 device descriptors (size, DPR, touch, UA). This runs the
 * screens that a guest actually uses and asserts the things that break on small
 * or old phones: sideways scroll, tap targets too small for an elderly finger,
 * text smaller than readable, and the name gate.
 *
 * Engine note: these are Chromium with device metrics. Layout, typography and
 * hit areas are faithful; Safari-only engine bugs are not — that needs WebKit
 * (`npx playwright install webkit`) or a real device.
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/device_matrix.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const URL_ = `${ORIGIN}/?e=${CODE}`;

// smallest and oldest first: if it survives here, it survives everywhere
const MATRIX = [
  'iPhone SE',
  'iPhone 8',
  'iPhone 12 Mini',
  'Galaxy Z Fold 7 Cover',
  'Galaxy S8',
  'Galaxy A55',
  'Pixel 5',
  'Pixel 8',
  'iPhone 13',
  'iPhone 15 Pro Max',
  'iPad Mini',
];

const MIN_TAP = 40; // CSS px, Apple asks 44; 40 is the floor we accept
const MIN_FONT = 11; // CSS px for secondary text

const fails = [];

async function audit(browser, name) {
  const descriptor = devices[name];
  if (!descriptor) return { name, error: 'unknown descriptor' };

  const ctx = await browser.newContext({ ...descriptor, acceptDownloads: false });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));

  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(900);

  const shoot = await page.evaluate(({ minTap, minFont }) => {
    const vw = window.innerWidth;
    const small = [];
    for (const el of document.querySelectorAll('.btn, .tab, .cardTpl, .cardMsg, #albumSearch')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.height < minTap || r.width < minTap) {
        small.push(`${el.id || el.className}:${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    const tiny = [];
    for (const el of document.querySelectorAll('.hint, .footNote, .howtoList li, .date')) {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs && fs < minFont) tiny.push(`${el.className}:${fs}px`);
    }
    return {
      vw,
      scrollW: document.documentElement.scrollWidth,
      nameLocked: document.querySelector('#capturePhoto')?.disabled === true,
      howto: Boolean(document.querySelector('#tab-shoot .howtoTitle')),
      howtoAlbum: Boolean(document.querySelector('#tab-album .howtoTitle')),
      howtoCard: Boolean(document.querySelector('#tab-card .howtoTitle')),
      small: small.slice(0, 4),
      tiny: tiny.slice(0, 3),
    };
  }, { minTap: MIN_TAP, minFont: MIN_FONT });

  // the album, with search
  await page.locator('.tab[data-tab="album"]').click({ force: true });
  await page.locator('#grid .tile').first().waitFor({ timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(700);
  const album = await page.evaluate(() => ({
    tiles: document.querySelectorAll('#grid .tile').length,
    search: Boolean(document.querySelector('#albumSearchBtn')),
    suggestions: document.querySelectorAll('#guestNames option').length,
    scrollW: document.documentElement.scrollWidth,
    vw: window.innerWidth,
  }));

  // the card tab
  await page.locator('.tab[data-tab="card"]').click({ force: true });
  await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 25000 }).catch(() => {});
  const card = await page.evaluate(() => ({
    frames: document.querySelectorAll('.cardTpl').length,
    messagePicker: document.querySelectorAll('#cardMessages .cardMsg').length,
    scrollW: document.documentElement.scrollWidth,
    vw: window.innerWidth,
  }));

  await ctx.close();

  const wide = [shoot, album, card].some((s) => s.scrollW > s.vw + 1);
  const row = {
    name,
    viewport: `${shoot.vw}px`,
    hScroll: wide ? 'YES' : 'no',
    tap: shoot.small.length ? shoot.small.join(' ') : 'ok',
    font: shoot.tiny.length ? shoot.tiny.join(' ') : 'ok',
    gate: shoot.nameLocked ? 'locked' : 'OPEN',
    howto: shoot.howto && shoot.howtoAlbum && shoot.howtoCard ? 'yes' : 'no',
    album: `${album.tiles} tiles, search ${album.search ? 'yes' : 'NO'}, ${album.suggestions} names`,
    card: `${card.frames} frames / ${card.messagePicker} message pickers`,
    errors: errs.length ? errs[0].slice(0, 40) : 'none',
  };

  if (wide) fails.push(`${name}: horizontal scroll`);
  if (shoot.small.length) fails.push(`${name}: tap target ${shoot.small[0]}`);
  if (shoot.tiny.length) fails.push(`${name}: font ${shoot.tiny[0]}`);
  if (!shoot.nameLocked) fails.push(`${name}: name gate open`);
  if (!shoot.howto) fails.push(`${name}: no how-to`);
  if (!album.search) fails.push(`${name}: no search button`);
  if (card.frames !== 6) fails.push(`${name}: ${card.frames} frames`);
  if (errs.length) fails.push(`${name}: ${errs[0].slice(0, 40)}`);

  return row;
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const rows = [];
for (const name of MATRIX) {
  try {
    rows.push(await audit(browser, name));
  } catch (e) {
    rows.push({ name, error: String(e.message || e).slice(0, 60) });
    fails.push(`${name}: ${String(e.message || e).slice(0, 60)}`);
  }
  process.stdout.write('.');
}
await browser.close();
console.log('\n');

for (const r of rows) {
  if (r.error) console.log(`${r.name.padEnd(22)} ERROR ${r.error}`);
  else {
    console.log(
      `${r.name.padEnd(22)} ${r.viewport.padEnd(7)} scroll:${r.hScroll.padEnd(4)} tap:${r.tap.padEnd(18)} font:${r.font.padEnd(8)} gate:${r.gate} howto:${r.howto}`
    );
    console.log(`${''.padEnd(22)} album: ${r.album} | card: ${r.card} | errors: ${r.errors}`);
  }
}

console.log('');
console.log(fails.length ? `RESULT: FAIL\n - ${fails.join('\n - ')}` : `RESULT: PASS (${rows.length} devices)`);
process.exit(fails.length ? 1 : 0);
