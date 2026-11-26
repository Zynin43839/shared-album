/** Production evidence for this round: shoot tab rhythm, swatches, expiry line. */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'shoot-tab');
const TMP = path.join(process.env.TEMP, 'opencode');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto('https://shared-album.shared-album.workers.dev/?e=demo-2027', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2600);

const state = await page.evaluate(() => ({
  names: document.querySelector('#eventNames')?.textContent.trim(),
  cover: document.querySelector('.coverThanks')?.textContent.trim().slice(0, 60),
  until: document.querySelector('#albumUntil')?.textContent.trim(),
  sendUntil: document.querySelector('#uploadUntil')?.textContent.trim(),
  boxes: ['#inAppNotice', '#tab-shoot .howto', '#tab-shoot .card', '#tab-shoot .tips'].map((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { sel, left: Math.round(r.left), width: Math.round(r.width) };
  }),
}));
console.log(JSON.stringify(state, null, 1));

await page.screenshot({ path: path.join(OUT, 'shoot-tab.png'), fullPage: true });

await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(3000);
// the album is empty until the event, so the frame picker can only be shot
// when there is at least one photo to open
const tiles = await page.locator('#grid .tile').count();
if (tiles > 0) {
  await page.locator('#grid .tile').first().click();
  await page.waitForTimeout(2500);
  await page.click('#lbFrames .swatch:nth-child(3)');
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(OUT, 'download-frames.png') });
} else {
  console.log('album is empty: skipped the download-frame shot');
}

// does the served HTML still carry the demo name anywhere?
const html = await (await fetch('https://shared-album.shared-album.workers.dev/?e=demo-2027')).text();
const js = await (await fetch('https://shared-album.shared-album.workers.dev/app.js')).text();
console.log(JSON.stringify({ demoNameInHtml: html.includes('สมชาย'), demoNameInJs: js.includes('สมชาย') }));
await browser.close();
