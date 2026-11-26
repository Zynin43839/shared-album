/** Reproduce "Chrome loads nothing" with evidence: statuses, errors, painted images. */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
// a first-time visitor: no service worker yet
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();

const log = [];
page.on('response', (r) => {
  const u = new URL(r.url());
  if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/i/')) {
    log.push(`${r.status()} ${u.pathname.slice(0, 26)}${u.pathname === '/api/page' ? '' : ''} ${Math.round(Number(r.headers()['content-length'] || 0) / 1024)}KB`);
  }
});
page.on('requestfailed', (r) => log.push(`FAILED ${new URL(r.url()).pathname.slice(0, 30)} ${r.failure()?.errorText || ''}`));
page.on('pageerror', (e) => log.push(`JS ${e.message.slice(0, 70)}`));
page.on('console', (m) => { if (m.type() === 'error') log.push(`CONSOLE ${m.text().slice(0, 70)}`); });

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
await page.fill('#guestName', 'ทดสอบ โครม');
await page.waitForTimeout(400);
await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(6000);

const state = await page.evaluate(() => {
  const imgs = [...document.querySelectorAll('#grid .tile img')];
  return {
    tiles: document.querySelectorAll('#grid .tile').length,
    imgs: imgs.length,
    painted: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
    sample: imgs.slice(0, 4).map((i) => ({ src: (i.getAttribute('src') || '').slice(0, 18), nw: i.naturalWidth, complete: i.complete })),
    count: document.querySelector('#albumCount')?.textContent?.trim(),
  };
});

await page.screenshot({ path: path.join(process.cwd(), 'docs', 'screenshots', 'chrome-album.png'), fullPage: false });
console.log('network (first 14):');
console.log(log.slice(0, 14).join('\n'));
console.log('');
console.log('state:', JSON.stringify(state, null, 1));
await browser.close();
