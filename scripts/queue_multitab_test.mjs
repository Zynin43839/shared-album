/**
 * Two tabs, one origin, one IndexedDB queue: a row written in either tab must be
 * visible after a reload.
 *
 * Basis: MDN Web/API/IndexedDB_API (a database is origin-scoped, and two
 * connections can use the same object store), MDN Storage API (quota/eviction).
 * The UI only persists rows once an upload is queued, so this test writes via
 * the queue module and then checks what the page restores.
 *
 *   BASE_URL=http://127.0.0.1:8791 EVENT_CODE=demo-code node scripts/queue_multitab_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8791').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const fails = [];
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
  if (!ok) fails.push(id);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const a = await ctx.newPage();
const b = await ctx.newPage();

async function open(page) {
  await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'networkidle' });
}

async function put(page, id) {
  return page.evaluate(async (rowId) => {
    const q = await import('/queue.js');
    const blob = await (await fetch('/art/logo-192.png')).blob();
    const file = new File([blob], rowId + '.png', { type: 'image/png' });
    const ok = await q.put({ id: rowId, file, guest: 'Tab Guest', kind: 'photo' });
    const stats = await q.stats();
    return { ok, stats };
  }, id);
}

await open(a);
await open(b);

const first = await put(a, 'tabA-row-001');
const second = await put(b, 'tabB-row-002');
check('Q1', first.ok === true, `tab A write: ${JSON.stringify(first.stats)}`);
check('Q2', second.ok === true && second.stats.files >= 2,
  `tab B sees ${second.stats.files} row(s) after its write`);

await a.reload({ waitUntil: 'networkidle' });
await a.waitForTimeout(1200);
const rows = await a.locator('#queue .qItem').count();
await a.waitForTimeout(3000);
const stats = await a.evaluate(async () => (await import('/queue.js')).stats());
const uploaded = await a.evaluate(async (code) => {
  const r = await fetch(`/api/list?e=${code}`);
  const data = await r.json();
  return (data.items || []).filter((it) => it.guest === 'Tab Guest').length;
}, CODE);
check('Q3', stats.files === 0, `resume pump drained the store (${stats.files} row(s) left)`);
check('Q4', rows === 2, `after reload the UI restored ${rows} row(s)`);
check('Q5', uploaded >= 2, `album holds ${uploaded} item(s) under the test guest`);

await a.evaluate(async () => (await import('/queue.js')).clear());
await browser.close();
if (fails.length) {
  console.log(`\nRESULT: FAIL (${fails.length}) ${fails.join(', ')}`);
  process.exit(1);
}
console.log('\nRESULT: PASS');
