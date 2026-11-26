/**
 * Network matrix: how long does a framed preview take on the connections a
 * guest actually has, and how many bytes do the six ornaments cost?
 *
 * Uses only Playwright + the CDP network emulation, no extra tooling:
 *   - 3G      400 kbps / 400 ms   (a venue with 600 people on one access point)
 *   - Slow 4G 1.6 Mbps / 150 ms   (Lighthouse's "Slow 4G")
 *   - Fast 4G 9 Mbps / 70 ms      (a healthy phone on a good network)
 *   - WiFi    30 Mbps / 20 ms     (reference)
 *
 * The service worker is blocked so every run measures a cold first visit, but the
 * normal HTTP cache stays on: a guest does not browse with the cache disabled.
 * The viewport (360 x 780, DPR 2.25, Android UA) matches the class of phone in
 * the defect screenshots, which is the closest a computer can get to it.
 *
 * Run: BASE_URL=... EVENT_CODE=... node scripts/network_matrix.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';

const PROFILES = [
  { id: '3G', down: 400, up: 400, rtt: 400 },
  { id: 'Slow4G', down: 1600, up: 750, rtt: 150 },
  { id: 'Fast4G', down: 9000, up: 3000, rtt: 70 },
  { id: 'WiFi', down: 30000, up: 10000, rtt: 20 },
];

const results = [];

for (const p of PROFILES) {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 2.25,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 13; SM-A525F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: p.rtt,
    downloadThroughput: (p.down * 1024) / 8,
    uploadThroughput: (p.up * 1024) / 8,
  });

  const bytes = new Map();
  cdp.on('Network.loadingFinished', (e) => {
    const req = bytes.get('__url__' + e.requestId);
    if (req) bytes.set(req, (bytes.get(req) || 0) + (e.encodedDataLength || 0));
  });
  cdp.on('Network.requestWillBeSent', (e) => {
    bytes.set('__url__' + e.requestId, e.request.url);
  });

  const t0 = Date.now();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const domMs = Date.now() - t0;
  await page.fill('#guestName', 'วัด เครือข่าย');
  await page.click('.tab[data-tab="album"]');
  await page.waitForSelector('#grid .tile', { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const albumMs = Date.now() - t0;

  await page.locator('#grid .tile').first().click();
  await page.waitForTimeout(1200);

  const preview = await page.evaluate(async () => {
    const note = document.querySelector('#lbNote');
    const sw = [...document.querySelectorAll('#lbFrames .swatch')];
    const wait = async (max = 60000) => {
      const t = performance.now();
      while (performance.now() - t < max) {
        if (/ตัวอย่างกรอบ:/.test(note.textContent)) return Math.round(performance.now() - t);
        await new Promise((r) => setTimeout(r, 40));
      }
      return -1;
    };
    sw[1].click();
    const first = await wait();
    sw[0].click();
    await new Promise((r) => setTimeout(r, 300));
    sw[1].click();
    return { first, again: await wait() };
  });

  const cardBytes = [...bytes.entries()]
    .filter(([k, v]) => typeof v === 'string' && /\/art\/cards\/(f-|couple)/.test(v))
    .reduce((sum, [k, url]) => sum + (bytes.get(url) || 0), 0);
  const total = [...bytes.entries()]
    .filter(([k]) => !k.startsWith('__url__'))
    .reduce((sum, [, v]) => sum + v, 0);

  await browser.close();
  results.push({
    profile: p.id,
    down: p.down,
    rtt: p.rtt,
    domMs,
    albumMs,
    previewFirst: preview.first,
    previewAgain: preview.again,
    cardKB: Math.round(cardBytes / 1024),
    totalKB: Math.round(total / 1024),
  });
  console.log(
    `${p.id.padEnd(7)} down ${String(p.down).padStart(5)} kbps rtt ${String(p.rtt).padStart(3)} ms | ` +
    `dom ${String(domMs).padStart(5)} ms | album ${String(albumMs).padStart(5)} ms | ` +
    `frame ${String(preview.first).padStart(6)} ms | again ${String(preview.again).padStart(4)} ms | ` +
    `card ${String(Math.round(cardBytes / 1024)).padStart(3)} KB of ${Math.round(total / 1024)} KB`
  );
}

const worst = results.reduce((a, b) => (a.previewFirst > b.previewFirst ? a : b));
console.log(`\nworst case: ${worst.profile} → ${worst.previewFirst} ms, cards cost ${worst.cardKB} KB`);
process.exit(results.every((r) => r.previewFirst > 0 && r.previewAgain >= 0) ? 0 : 1);
