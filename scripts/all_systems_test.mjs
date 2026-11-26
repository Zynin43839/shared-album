/**
 * Whole-system production check: does every image actually render, and does
 * every download reach the guest? Runs on Chromium AND WebKit (iPhone profile).
 *
 * Run: EVENT_CODE=... node scripts/all_systems_test.mjs
 */
import { chromium, webkit, devices } from 'playwright-core';
import path from 'node:path';

const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const IMG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const out = [];
const row = (engine, what, ok, info = '') => {
  out.push({ engine, what, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${engine.padEnd(8)} ${what}${info ? `  [${info}]` : ''}`);
};

async function runEngine(name, launcher, options) {
  const browser = await launcher.launch({ headless: true, ...(name === 'chromium' ? { executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe') } : {}) });
  const ctx = await browser.newContext({ ...options, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  const failed = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 70)));
  page.on('requestfailed', (r) => failed.push(new URL(r.url()).pathname.slice(0, 40)));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${new URL(r.url()).pathname.slice(0, 36)}`); });

  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await page.fill('#guestName', 'ทดสอบ ระบบ');
  await page.waitForTimeout(400);

  // album: do the pictures actually paint?
  await page.click('.tab[data-tab="album"]');
  await page.locator('#grid .tile').first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const album = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('#grid .tile img')];
    return {
      tiles: document.querySelectorAll('#grid .tile').length,
      imgs: imgs.length,
      painted: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      firstSrc: (imgs[0]?.getAttribute('src') || '').slice(0, 22),
    };
  });
  row(name, 'album tiles painted', album.painted > 0, `${album.painted}/${album.imgs} of ${album.tiles} tiles · src ${album.firstSrc}`);

  // plain download from the lightbox
  if (album.tiles > 0) {
    await page.locator('#grid .tile').first().click();
    await page.waitForTimeout(900);
    const [plain] = await Promise.all([
      page.waitForEvent('download', { timeout: 25000 }).catch(() => null),
      page.click('#lbDownload').catch(() => {}),
    ]);
    row(name, 'download original photo', Boolean(plain), plain ? plain.suggestedFilename() : 'no download event');

    // framed download
    await page.locator('#grid .tile').first().click().catch(() => {});
    await page.waitForTimeout(600);
    const frames = await page.locator('#lbFrames .swatch').count().catch(() => 0);
    if (frames > 1) await page.locator('#lbFrames .swatch').nth(1).click().catch(() => {});
    const t0 = Date.now();
    const [framed] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }).catch(() => null),
      page.click('#lbDownload').catch(() => {}),
    ]);
    row(name, 'download photo with frame', Boolean(framed), framed ? `${Date.now() - t0} ms` : 'no download event');
  } else {
    row(name, 'download original photo', false, 'album empty');
    row(name, 'download photo with frame', false, 'album empty');
  }

  // card tab
  await page.click('.tab[data-tab="card"]').catch(() => {});
  await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 30000 }).catch(() => {});
  const cardState = await page.evaluate(() => ({
    frames: document.querySelectorAll('.cardTpl').length,
    painted: (document.querySelector('#cardCanvas')?.toDataURL() || '').length > 5000,
  }));
  row(name, 'card tab paints', cardState.frames === 6 && cardState.painted, `${cardState.frames} frames`);
  const [cardDl] = await Promise.all([
    page.waitForEvent('download', { timeout: 25000 }).catch(() => null),
    page.click('#cardDownload').catch(() => {}),
  ]);
  row(name, 'download the card', Boolean(cardDl), cardDl ? cardDl.suggestedFilename() : 'no download event');

  row(name, 'no page errors', errs.length === 0, errs[0] || 'clean');
  row(name, 'no failed requests', failed.length === 0, failed.slice(0, 3).join(', ') || 'clean');
  await browser.close();
}

await runEngine('chromium', chromium, { viewport: { width: 390, height: 844 } });
await runEngine('webkit', webkit, { ...devices['iPhone 13'] });

const fails = out.filter((r) => !r.ok);
console.log('');
console.log(fails.length ? `RESULT: FAIL (${fails.length}/${out.length})\n - ${fails.map((f) => `${f.engine}: ${f.what}`).join('\n - ')}` : `RESULT: PASS (${out.length}/${out.length})`);
process.exit(fails.length ? 1 : 0);
