/**
 * Thank-you cards: six frames, one message, two languages.
 * A guest picks a frame, picks ไทย/English, types a name, and downloads.
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/card_test.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { statSync, readFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const URL_ = `${ORIGIN}/?e=${CODE}`;
const HOST = new URL(ORIGIN).host;

const fails = [];
const check = (n, ok, i = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${i ? `  [${i}]` : ''}`);
  if (!ok) fails.push(n);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
const page = await ctx.newPage();

let workerRequests = 0;
page.on('request', (r) => {
  const u = new URL(r.url());
  if (u.host !== HOST) return;
  if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/i/')) workerRequests += 1;
});

const cardAssetsLoaded = () =>
  page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => new URL(e.name).pathname)
      .filter((p) => p.startsWith('/art/cards/')).length
  );

const canvasSize = () => page.evaluate(() => document.querySelector('#cardCanvas').toDataURL().length);

/** Lowest row that carries ink; proves nothing is clipped off the bottom. */
const inkBottom = () =>
  page.evaluate(() => {
    const cv = document.querySelector('#cardCanvas');
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let last = 0;
    for (let y = 0; y < cv.height; y += 1) {
      for (let x = 0; x < cv.width; x += 2) {
        if (d[(y * cv.width + x) * 4] < 200) {
          last = y;
          break;
        }
      }
    }
    return last;
  });

await page.goto(URL_, { waitUntil: 'networkidle' });
// one ornament is warmed during idle time on purpose (the first framed preview
// used to wait for it); the other five must still wait for the tab
const warmed = await cardAssetsLoaded();
check('at most one card asset is warmed before the tab opens', warmed <= 1, `${warmed} asset(s)`);

workerRequests = 0;
await page.locator('.tab[data-tab="card"]').click({ force: true });
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 20000 });
await page.waitForTimeout(400);
check('card tab opens without touching the API or the photo proxy', workerRequests === 0, `${workerRequests} requests`);
check('ornaments and couple are static assets', (await cardAssetsLoaded()) >= 7, `${await cardAssetsLoaded()} assets`);

const frames = page.locator('.cardTpl');
const frameCount = await frames.count();
const frameNames = await page.evaluate(() => [...document.querySelectorAll('.cardTpl')].map((b) => b.title));
check('six frames', frameCount === 6, `${frameCount} frames`);
check(
  'frames are numbered, not named after their shape',
  frameNames.join('|') === 'กรอบแบบที่ 1|กรอบแบบที่ 2|กรอบแบบที่ 3|กรอบแบบที่ 4|กรอบแบบที่ 5|กรอบแบบที่ 6',
  frameNames.join(', ')
);

const inked = await page.evaluate(() =>
  [...document.querySelectorAll('.cardTpl canvas')].map((cv) => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] < 210 && d[i + 1] < 210) n += 1;
    }
    return n;
  })
);
check('every mockup actually draws its ornament', inked.every((n) => n > 200), inked.join(', '));

// the couple chose one message; the guest may not pick or edit wording
const picker = await page.evaluate(() => ({
  boxes: document.querySelectorAll('#cardMessages').length,
  buttons: document.querySelectorAll('.cardMsg').length,
  text: document.querySelectorAll('#cardMsg, #cardText, textarea').length,
}));
check('no blessing picker is offered', picker.boxes === 0 && picker.buttons === 0, JSON.stringify(picker));
check('the thank-you text is not editable by the guest', picker.text === 0, 'no text field');
check('no photo picker on the card tab', (await page.locator('#cardPickAlbum, #cardFile, #cardReset').count()) === 0, 'no pickers');

const beforeFrame = await canvasSize();
await frames.nth(3).click();
await page.waitForTimeout(700);
check('choosing a frame repaints the card', (await canvasSize()) !== beforeFrame, `${beforeFrame} -> ${await canvasSize()}`);

const previewInk = await page.evaluate(() => {
  const cv = document.querySelector('#cardCanvas');
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let pale = 0;
  let n = 0;
  for (let i = 0; i < d.length; i += 400) {
    n += 1;
    if (d[i] < 235 && d[i + 1] < 235) pale += 1;
  }
  return (pale / n).toFixed(3);
});
check('the preview shows the couple, not an empty frame', Number(previewInk) > 0.05, `${previewInk} inked`);

// the same message in English must replace the Thai wording
const beforeEn = await canvasSize();
await page.locator('#cardLang button[data-lang="en"]').click();
await page.waitForTimeout(700);
const lang = await page.evaluate(() => localStorage.getItem('card_lang'));
check('the English toggle repaints the same message', lang === 'en' && (await canvasSize()) !== beforeEn, `lang ${lang}`);

await frames.nth(2).click();
await page.waitForTimeout(700);
const bottomEn = await inkBottom();
check('the English message fits inside the card', bottomEn > 1400 && bottomEn < 1730, `last ink row ${bottomEn}`);

// the guest name is the one free field, and it may not push anything off the card
const beforeName = await canvasSize();
await page.fill('#cardName', 'คุณสมชาย ใจดีมาก และครอบครัว');
await page.waitForTimeout(600);
const bottomName = await inkBottom();
check('the guest name prints without clipping', (await canvasSize()) !== beforeName && bottomName < 1730, `last ink row ${bottomName}`);

// frame and language are remembered on the device
await page.reload({ waitUntil: 'networkidle' });
await page.locator('.tab[data-tab="card"]').click({ force: true });
await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 20000 });
await page.waitForTimeout(500);
const remembered = await page.evaluate(() => ({
  frame: localStorage.getItem('card_frame'),
  lang: localStorage.getItem('card_lang'),
  checked: document.querySelector('.cardTpl[aria-checked="true"]')?.title,
}));
check(
  'frame and language are remembered after a reload',
  remembered.frame === 'f3' && remembered.checked === 'กรอบแบบที่ 3' && remembered.lang === 'en',
  JSON.stringify(remembered)
);

// download straight away: nothing to pick, nothing to type
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 25000 }).catch(() => null),
  page.locator('#cardDownload').click(),
]);
if (download) {
  const name = download.suggestedFilename();
  const target = path.join(process.env.TEMP || '.', 'opencode', name);
  await download.saveAs(target);
  const kb = Math.round(statSync(target).size / 1024);
  const buf = readFileSync(target);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  check('download works without picking anything', name.endsWith('.png') && kb > 20, `${name} ${kb} KB`);
  check('downloaded card is 1240x1748', w === 1240 && h === 1748, `${w}x${h}`);
} else {
  check('download works without picking anything', false, 'no download event');
  check('downloaded card is 1240x1748', false, 'no file');
}

// the rest of the app still works; an empty album is a valid state
await page.locator('.tab[data-tab="album"]').click({ force: true });
await page.waitForTimeout(2500);
const album = await page.evaluate(() => ({
  tiles: document.querySelectorAll('#grid .tile').length,
  empty: document.querySelector('#albumEmpty')?.hidden === false,
}));
check('album tab still renders', album.tiles > 0 || album.empty, JSON.stringify(album));
await page.locator('.tab[data-tab="shoot"]').click({ force: true });
await page.waitForTimeout(300);
check('shoot tab still renders', await page.locator('#tab-shoot').isVisible());

console.log('');
console.log(fails.length ? `RESULT: FAIL ${fails.join(', ')}` : 'RESULT: PASS');
await browser.close();
process.exit(fails.length ? 1 : 0);
