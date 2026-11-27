/**
 * The shell must survive a deploy.
 *
 * A refactor can drop the `navigator.serviceWorker.register()` call, or add a
 * module to the app without adding it to the precache list. Both leave a page
 * that looks fine online and fails offline — and no other suite looks at it.
 *
 *   register -> active worker
 *   install  -> every shell file in Cache Storage
 *   offline  -> the album still opens, from the cache
 *
 * Run: node scripts/sw_shell_test.mjs   (needs a server on BASE_URL)
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(
  process.env.LOCALAPPDATA,
  'ms-playwright',
  'chromium-1217',
  'chrome-win64',
  'chrome.exe'
);

const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';

// every module the browser loads at boot: add one to app.js, add it here too
const SHELL_JS = [
  '/app.js',
  '/lib/core.js',
  '/lib/album.js',
  '/lib/card.js',
  '/lib/card-data.js',
  '/lib/photo.js',
  '/lib/names.js',
  '/lib/icons.js',
  '/lib/textsize.js',
];

const fails = [];
function check(name, ok, info = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  [${info}]` : ''}`);
  if (!ok) fails.push(name);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();

const moduleFails = [];
page.on('response', (r) => {
  const u = new URL(r.url());
  if (r.status() >= 400 && /\.(js|css|html)$/.test(u.pathname)) moduleFails.push(`${r.status()} ${u.pathname}`);
});

try {
  await page.goto(`${ORIGIN}/?e=${encodeURIComponent(CODE)}`, { waitUntil: 'networkidle' });

  // 1. the page must register the worker by itself (no manual register here)
  const reg = await page
    .waitForFunction(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      return r && r.active ? { scope: r.scope } : false;
    }, { timeout: 20_000 })
    .then((h) => h.jsonValue())
    .catch(() => null);
  check('page registers the service worker on its own', Boolean(reg), reg ? reg.scope : 'no active registration');

  // 2. the worker is only as good as its precache: every boot module must be in it
  await page.waitForTimeout(1200);
  const cached = await page.evaluate(async () => {
    const out = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
    }
    return out;
  });
  const missing = SHELL_JS.filter((p) => !cached.includes(p));
  check('every boot module is precached', missing.length === 0, missing.length ? `missing ${missing.join(', ')}` : `${cached.length} entries`);
  check('no shell file 404s at install', moduleFails.length === 0, moduleFails.slice(0, 3).join(' | ') || 'none');

  // 3. offline: a navigation carries ?e=<code>, so the fallback has to ignore the query
  await ctx.setOffline(true);
  const offline = await page
    .reload({ waitUntil: 'domcontentloaded' })
    .then(async () => (await page.textContent('#eventTitle'))?.trim() || '')
    .catch((e) => `reload failed: ${e.message.split('\n')[0]}`);
  check('offline reload still renders the album', Boolean(offline) && !offline.startsWith('reload failed'), offline || '(blank)');
  await ctx.setOffline(false);
} finally {
  await browser.close();
}

console.log(fails.length ? `\n${fails.length} failed: ${fails.join(', ')}` : '\nall checks passed');
console.log(fails.length ? 'RESULT: FAIL' : 'RESULT: PASS');
process.exit(fails.length ? 1 : 0);
