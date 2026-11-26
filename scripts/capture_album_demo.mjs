/**
 * Capture the album pane for the poster with the RAG-Diary drawings on top.
 *
 * The live album is never modified. `/api/list` is intercepted in the browser
 * and answered with the real list where the eight RAG-Diary items are given the
 * newest timestamps, so the grid renders exactly as it would if those drawings
 * had just been uploaded. Everything else (counts, chips, layout) stays real.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = 'https://shared-album.shared-album.workers.dev';
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.env.TEMP, 'opencode', 'album_demo');
mkdirSync(OUT, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

const res = await fetch(`${ORIGIN}/api/list?e=${CODE}`, { headers: { 'user-agent': UA } });
const data = await res.json();
const items = (data.items || data).map((it) => ({ ...it }));
const rag = items.filter((it) => /^rag/i.test(it.id));

// The album is mostly test uploads (colour bars, a black frame, a keyboard, a
// shop shelf, TEST-prod patterns and unreadable HEIC/RAW placeholders). For the
// poster only the drawings and the couple's own photos are kept, then the
// drawings are given the newest timestamps so they lead the grid.
const NICE = new Set([
  '8204998630809-565298', '8204999546188-082244', '8205000164603-cf93d6', // the couple's drawings
  '8205000003593-f8638d', '8204999853958-451a0c',                        // a shop shelf, a keyboard
]);
const keep = items.filter((it) => /^rag/i.test(it.id) || NICE.has(it.id));
const newest = Math.max(...items.map((it) => it.ts || 0));
rag.forEach((it, i) => { it.ts = newest + 10000 + rag.length - i; });
const payload = { ...(data.items ? data : {}), items: process.env.FILTER ? keep : items };

console.log('items', items.length, '| rag', rag.length, '| kept', keep.length);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const VIEW_W = Number(process.env.VIEW_W) || 390;
const ctx = await browser.newContext({ viewport: { width: VIEW_W, height: 900 }, deviceScaleFactor: 1, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();

await page.route('**/api/list*', (route) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) })
);

await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.click('.tab[data-tab="album"]');
await page.waitForTimeout(1200);

await page.waitForFunction(() => {
  const imgs = [...document.querySelectorAll('#grid .tile img')];
  return imgs.length >= 9 && imgs.every((i) => i.complete && i.naturalWidth > 0);
}, null, { timeout: 30000 }).catch(() => console.log('! images not all ready'));

await page.evaluate(() => {
  const hide = (s) => { const el = document.querySelector(s); if (el) el.style.display = 'none'; };
  hide('.cover');
  hide('.tabsBar');
});
await page.waitForTimeout(300);

const h = await page.evaluate(() => document.documentElement.scrollHeight);
const tiles = await page.evaluate(() =>
  [...document.querySelectorAll('#grid .tile')].map((t) => {
    const r = t.getBoundingClientRect();
    const img = t.querySelector('img');
    return {
      x: Math.round(r.x), y: Math.round(r.y + scrollY),
      w: Math.round(r.width), h: Math.round(r.height),
      src: (img && (img.getAttribute('src') || '')).replace('/i/m/', '').slice(0, 16),
    };
  })
);

const box = async (sel) => {
  const r = await page.locator(sel).first().boundingBox();
  return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null;
};
const marks = {
  search: await box('#albumSearch'),
  searchBtn: await box('#albumSearchBtn'),
  onlyMine: await box('#onlyMine'),
  tile: await box('#grid .tile'),
};
console.log('page height', h);
console.log('marks', marks);
console.log('tiles', tiles.length);

await page.screenshot({ path: path.join(OUT, 'album.png'), fullPage: true });
writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ vw: VIEW_W, h, marks, tiles }, null, 2), 'utf8');
await browser.close();
console.log('saved', path.join(OUT, 'album.png'));
