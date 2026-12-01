/**
 * Verification gate for the case-study site (the prompt's section 9).
 *
 * Checks: every local reference resolves, every image loads, no console error,
 * 390px has no horizontal scroll, TH and EN carry the same block counts, and the
 * repository URL appears exactly once per page.
 *
 * Run against a static server:  python -m http.server 8099 --directory portfolio
 *   node scripts/case_site_test.mjs
 *
 * The portfolio and the product are separate sites: portfolio/ carries the case
 * study in TH and EN, site/ carries the Keepsake Studio sales page.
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
const BASE = (process.env.SITE_URL || 'http://127.0.0.1:8099').replace(/\/+$/, '');
const PAGES = [
  { name: 'TH', url: `${BASE}/` },
  { name: 'EN', url: `${BASE}/en/` },
];

const fails = [];
const check = (name, ok, info = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  [${info}]` : ''}`);
  if (!ok) fails.push(name);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const counts = {};

for (const p of PAGES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  const bad = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${new URL(r.url()).pathname}`); });

  await page.goto(p.url, { waitUntil: 'networkidle' });

  // every reference on the page resolves
  const refs = await page.evaluate(() =>
    [...document.querySelectorAll('img[src], link[href], script[src], a[href]')]
      .map((el) => el.getAttribute('src') || el.getAttribute('href'))
      .filter((u) => u && !/^(https?:|mailto:|#)/.test(u))
  );
  const missing = [];
  for (const href of [...new Set(refs)]) {
    const url = new URL(href, p.url).href;
    let res = await page.request.get(url).catch(() => null);
    // Vercel serves /organizers from organizers.html (cleanUrls); python http.server
    // does not, so a clean URL is retried with the extension before it counts as broken
    if ((!res || res.status() >= 400) && !/\.[a-z0-9]+$/i.test(new URL(url).pathname)) {
      res = await page.request.get(url.replace(/\/?$/, '.html')).catch(() => null);
    }
    if (!res || res.status() >= 400) missing.push(`${href} -> ${res ? res.status() : 'error'}`);
  }
  check(`${p.name}: local references resolve`, missing.length === 0, missing.slice(0, 3).join(' | ') || `${new Set(refs).size} refs`);

  // lazy images below the fold only load when scrolled to; scroll the page first
  for (let y = 0; y < 60; y++) {
    await page.evaluate(() => window.scrollBy(0, window.innerHeight));
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(
    () => [...document.images].every((i) => i.complete && i.naturalWidth > 0),
    { timeout: 20_000 }
  ).catch(() => {});
  const imgs = await page.evaluate(() =>
    [...document.images].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }))
  );
  check(`${p.name}: every image loads`, imgs.every((i) => i.ok), imgs.filter((i) => !i.ok).map((i) => i.src).join(',') || `${imgs.length} images`);

  check(`${p.name}: no failed request`, bad.length === 0, bad.slice(0, 3).join(' | ') || 'none');
  check(`${p.name}: no console error`, errs.length === 0, errs.slice(0, 2).join(' | ') || 'none');

  // the rule is about the repository link itself, not every file inside the repo
  const repoLinks = await page.evaluate(() =>
    [...document.querySelectorAll('a[href]')]
      .filter((a) => /^\/Zynin43839\/shared-album\/?$/.test(new URL(a.href).pathname)).length
  );
  check(`${p.name}: repository URL appears once`, repoLinks === 1, `${repoLinks} link(s)`);

  // parity counters, compared after both pages have been read
  counts[p.name] = await page.evaluate(() => ({
    blocks: document.querySelectorAll('section.block').length,
    metrics: document.querySelectorAll('.metric').length,
    shots: document.querySelectorAll('.shot').length,
    steps: document.querySelectorAll('.steps li').length,
    rows: document.querySelectorAll('tbody tr').length,
    limits: document.querySelectorAll('.limits li').length,
    docs: document.querySelectorAll('.docs li').length,
    buttons: document.querySelectorAll('.actions .btn').length,
  }));

  // 390px: nothing may scroll sideways
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  check(`${p.name}: no horizontal scroll at 390px`, overflow.scroll <= overflow.client + 1, `${overflow.scroll} vs ${overflow.client}`);

  const small = await page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll('p, li, td, th, a, span, figcaption, h1, h2, h3')) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size && size < 17 && el.textContent.trim()) bad.push(`${el.tagName.toLowerCase()} ${size}px`);
    }
    return [...new Set(bad)];
  });
  check(`${p.name}: no page text below 17px`, small.length === 0, small.slice(0, 4).join(', ') || 'all >= 17px');

  await ctx.close();
}

// the portfolio page ships a copy of the strip renderer; it must match the app's.
// it lives in both site roots, so both copies are checked.
{
  const fs = await import('node:fs');
  const cut = (p) => {
    const t = fs.readFileSync(p, 'utf8');
    const i = t.indexOf('const SERIF');
    return i === -1 ? t : t.slice(i);
  };
  const reference = cut('public/lib/strip.js');
  for (const copy of ['portfolio/assets/js/strip.js', 'site/assets/js/strip.js']) {
    const ok = cut(copy) === reference;
    check(`${copy} matches public/lib/strip.js`, ok, ok ? 'identical' : 'edit both or copy again');
  }
}

const keys = Object.keys(counts.TH);
const drift = keys.filter((k) => counts.TH[k] !== counts.EN[k]);
check('TH and EN carry the same blocks', drift.length === 0,
  drift.map((k) => `${k}: ${counts.TH[k]} vs ${counts.EN[k]}`).join(' | ') || JSON.stringify(counts.TH));

await browser.close();
console.log(`\n${fails.length ? `${fails.length} failed` : 'all checks passed'}`);
console.log(fails.length ? 'RESULT: FAIL' : 'RESULT: PASS');
process.exit(fails.length ? 1 : 0);
