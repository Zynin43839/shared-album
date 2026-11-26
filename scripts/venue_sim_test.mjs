/**
 * Venue simulation — the conditions of a real phone at the party, reproduced on
 * the computer instead of on a handset.
 *
 * What this can prove: the WebKit engine, the LINE in-app user agent, 3G
 * bandwidth, a request that dies mid-upload and is retried, a guest who taps
 * send three times, a file that is not really a photo, a reload with no signal,
 * and a 320 px screen.
 * What it cannot prove: the phone's camera, HEIC decoding by iOS, and the share
 * sheet — those need the handset.
 *
 * Runs against a local dev server so no test upload lands in the live album:
 *   BASE_URL=http://127.0.0.1:8787 EVENT_CODE=demo-code node scripts/venue_sim_test.mjs
 */
import { chromium, webkit, devices } from 'playwright-core';
import path from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const URL_ = `${ORIGIN}/?e=${CODE}`;
const IMG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const rows = [];
const check = (id, what, ok, info = '') => {
  rows.push({ id, ok: ok === true });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(5)} ${what}${info ? `  [${info}]` : ''}`);
};

/** Count the album items that belong to one guest, following every page. */
async function countGuest(name) {
  let cursor = null;
  let n = 0;
  for (let page = 0; page < 40; page += 1) {
    const url = `${ORIGIN}/api/list?e=${CODE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const d = await (await fetch(url, { headers: { 'user-agent': 'venue-sim/1.0' } })).json();
    n += (d.items || []).filter((it) => it.guest === name).length;
    cursor = d.cursor;
    if (!cursor) break;
  }
  return n;
}

const uniq = (base) => `${base} ${Math.floor(Math.random() * 9000 + 1000)}`;

async function ready(page, name) {
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.fill('#guestName', name);
  await page.waitForTimeout(300);
}

async function pickAndSend(page) {
  await page.setInputFiles('#capturePhoto', IMG);
  await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(900);
  await page.click('#reviewSend').catch(() => {});
}

// ── 1. WebKit (Safari engine), iPhone 13 ───────────────────────────────────
{
  const name = uniq('ทดสอบ สนาม');
  const browser = await webkit.launch({ headless: true });
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 80)));
  try {
    await ready(page, name);
    await pickAndSend(page);
    await page.waitForTimeout(5000);
    const items = await countGuest(name);
    await page.click('.tab[data-tab="album"]');
    await page.waitForTimeout(2500);
    const tiles = await page.evaluate(() => document.querySelectorAll('#grid .tile').length);
    check('WK', 'iPhone/Safari engine: upload lands, album renders',
      items === 1 && tiles > 0 && errs.length === 0,
      `items ${items}, ${tiles} tiles, errors ${errs.length}`);
  } catch (e) {
    check('WK', 'iPhone/Safari engine: upload lands, album renders', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 2. LINE in-app browser ────────────────────────────────────────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({
    ...devices['iPhone 13'],
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Line/13.19.0',
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 80)));
  try {
    await ready(page, uniq('ทดสอบ ไลน์'));
    const tabs = await page.evaluate(async () => {
      const out = [];
      for (const t of document.querySelectorAll('.tab')) {
        t.click();
        await new Promise((r) => setTimeout(r, 500));
        out.push({ tab: t.dataset.tab, visible: !document.querySelector(`#tab-${t.dataset.tab}`).hidden });
      }
      return out;
    });
    await page.click('.tab[data-tab="card"]');
    await page.waitForTimeout(3500);
    const frames = await page.evaluate(() => document.querySelectorAll(`.cardTemplates .cardTpl`).length);
    check('LINE', 'LINE in-app: every tab opens, card tab renders',
      tabs.length === 3 && tabs.every((t) => t.visible) && frames >= 6 && errs.length === 0,
      `${tabs.length} tabs, ${frames} frames, errors ${errs.length}`);
  } catch (e) {
    check('LINE', 'LINE in-app: every tab opens, card tab renders', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 3. Slow 3G ────────────────────────────────────────────────────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 400,
    downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8,
  });
  const t0 = Date.now();
  try {
    await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const domMs = Date.now() - t0;
    await page.waitForFunction(() => !!document.querySelector('#guestName'), null, { timeout: 60000 });
    const readyMs = Date.now() - t0;
    await page.click('.tab[data-tab="album"]');
    await page.waitForTimeout(8000);
    const state = await page.evaluate(() => ({
      tiles: document.querySelectorAll('#grid .tile').length,
      body: document.body.innerText.trim().length,
    }));
    check('3G', '400 kbps / 400 ms: screen is usable, not a dead end',
      domMs < 20000 && readyMs < 40000 && state.tiles > 0,
      `dom ${domMs} ms, ready ${readyMs} ms, ${state.tiles} tiles`);
  } catch (e) {
    check('3G', '400 kbps / 400 ms: screen is usable, not a dead end', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 4. The upload request dies once, the guest retries ────────────────────
{
  const name = uniq('ทดสอบ เน็ตหลุด');
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  let killed = 0;
  await page.route('**/api/upload*', (route) => {
    if (killed === 0) { killed += 1; return route.abort('failed'); }
    return route.continue();
  });
  try {
    await ready(page, name);
    await pickAndSend(page);
    await page.waitForTimeout(5000);
    const afterFail = await countGuest(name);
    const retryLabel = await page.evaluate(() =>
      [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).find((t) => /ลองใหม่/.test(t)) || '');
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /ลองใหม่/.test(x.textContent));
      if (b) b.click();
    });
    await page.waitForTimeout(7000);
    const afterRetry = await countGuest(name);
    // the app may also retry by itself; what matters is one photo, never two
    check('DROP', 'one dead request: told, one photo, no duplicate',
      killed === 1 && afterRetry === 1 && /ลองใหม่/.test(retryLabel),
      `killed ${killed}, "${retryLabel}", items ${afterFail} after the drop, ${afterRetry} after retry`);
  } catch (e) {
    check('DROP', 'one dead request: told, nothing half-sent, retry lands', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 5. Offline reload after a warm visit ──────────────────────────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  try {
    await ready(page, uniq('ทดสอบ ออฟไลน์'));
    await page.click('.tab[data-tab="album"]');
    await page.waitForTimeout(4000);
    await page.evaluate(async () => { if (navigator.serviceWorker?.ready) await navigator.serviceWorker.ready; });
    await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const state = await page.evaluate(() => ({
      title: (document.querySelector('h1')?.textContent || '').trim(),
      body: document.body.innerText.trim().length,
    }));
    check('OFFL', 'offline reload keeps a readable screen',
      state.title.length > 0 && state.body > 40,
      `h1 "${state.title}", body ${state.body} chars`);
  } catch (e) {
    check('OFFL', 'offline reload keeps a readable screen', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 6. A guest taps send three times ──────────────────────────────────────
{
  const name = uniq('ทดสอบ ดับเบิล');
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  try {
    await ready(page, name);
    await page.setInputFiles('#capturePhoto', IMG);
    await page.waitForSelector('#reviewWrap:not([hidden])', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      const b = document.querySelector('#reviewSend');
      b.click(); b.click(); b.click();
    });
    await page.waitForTimeout(8000);
    const items = await countGuest(name);
    check('DBL', 'three taps on send upload one photo', items === 1, `items ${items}`);
  } catch (e) {
    check('DBL', 'three taps on send upload one photo', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 7. A text file renamed .jpg ───────────────────────────────────────────
{
  const dir = path.join(os.tmpdir(), 'opencode', 'venue');
  mkdirSync(dir, { recursive: true });
  const junk = path.join(dir, 'not-a-photo.jpg');
  writeFileSync(junk, 'this is text, not an image');
  const name = uniq('ทดสอบ ไฟล์ปลอม');
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  try {
    await ready(page, name);
    await page.setInputFiles('#capturePhoto', junk);
    await page.waitForTimeout(800);
    const told = await page.evaluate(() =>
      /ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ|เปิดไฟล์แบบนี้|ไม่รองรับ|เลือกจากอัลบั้มรูป|เปิดไม่ได้|อ่านไม่ได้/.test(document.body.innerText));
    await page.click('#reviewSend').catch(() => {});
    await page.waitForTimeout(3000);
    const items = await countGuest(name);
    check('JUNK', 'text renamed .jpg never reaches the album',
      items === 0 && told, `items ${items}, warning shown ${told}`);
  } catch (e) {
    check('JUNK', 'text renamed .jpg never reaches the album', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 8. 320 px screen ──────────────────────────────────────────────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  try {
    await ready(page, uniq('ทดสอบ จอเล็ก'));
    const res = await page.evaluate(async () => {
      const out = [];
      for (const t of document.querySelectorAll('.tab')) {
        t.click();
        await new Promise((r) => setTimeout(r, 400));
        out.push({ tab: t.dataset.tab, sw: document.documentElement.scrollWidth, vw: window.innerWidth });
      }
      return out;
    });
    const bad = res.filter((r) => r.sw > r.vw);
    check('320', 'no sideways scroll on any tab', bad.length === 0,
      res.map((r) => `${r.tab}:${r.sw}/${r.vw}`).join(' '));
  } catch (e) {
    check('320', 'no sideways scroll on any tab', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 9. CSP: the page must not try anything the policy forbids ─────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`.slice(0, 120));
    });
  });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 80)));
  try {
    await ready(page, uniq('ทดสอบ ซีเอสพี'));
    await page.click('.tab[data-tab="album"]');
    await page.waitForTimeout(4000);
    await page.click('.tab[data-tab="card"]');
    await page.waitForTimeout(4000);
    await page.click('.tab[data-tab="shoot"]');
    await page.waitForTimeout(1200);
    const violations = await page.evaluate(() => window.__csp || []);
    const fontsLoaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length);
    check('CSP', 'no policy violations while using all three tabs',
      violations.length === 0 && errs.length === 0,
      `${violations.length} violations, ${fontsLoaded} fonts loaded, errors ${errs.length}` +
        (violations.length ? ` :: ${violations.slice(0, 3).join(' | ')}` : ''));
  } catch (e) {
    check('CSP', 'no policy violations while using all three tabs', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 9. Locked action must answer the tap, not die silently ────────────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  try {
    await page.goto(URL_, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1400);
    await page.fill('#guestName', '');
    await page.waitForTimeout(200);

    let choosers = 0;
    page.on('filechooser', () => { choosers += 1; });

    const beforeLocked = choosers;
    await page.locator('.actions label.btn.primary').click({ force: true }).catch(() => {});
    await page.waitForTimeout(900);
    const lockedPicker = choosers - beforeLocked;
    const locked = await page.evaluate(() => ({
      focused: document.activeElement?.id || '',
      toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent : '',
      stillLocked: document.querySelector('.actions .btn.primary')?.classList.contains('is-locked'),
    }));

    const beforeUnlocked = choosers;
    await page.fill('#guestName', 'ทดสอบ เกต');
    await page.waitForTimeout(300);
    await page.locator('.actions label.btn.primary').click().catch(() => {});
    await page.waitForTimeout(900);
    const unlockedPicker = choosers - beforeUnlocked;

    check('GATE', 'a locked action explains itself and a valid name opens the picker',
      locked.focused === 'guestName' && locked.toast.length > 0 && locked.stillLocked === true
        && lockedPicker === 0 && unlockedPicker === 1,
      `focus ${locked.focused}, toast "${locked.toast.slice(0, 24)}…", pickers ${lockedPicker}→${unlockedPicker}`);
  } catch (e) {
    check('GATE', 'a locked action explains itself and a valid name opens the picker', false, String(e).slice(0, 80));
  }
  await browser.close();
}

// ── 10. Lightbox bar at 360 px: nothing overlaps, frames are quick ────────
{
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  try {
    await page.goto(URL_, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1400);
    await page.fill('#guestName', 'ทดสอบ ไลท์บ็อกซ์');
    await page.click('.tab[data-tab="album"]');
    await page.waitForSelector('#grid .tile', { timeout: 30000 });
    await page.waitForTimeout(1200);
    await page.locator('#grid .tile').first().click();
    await page.waitForTimeout(1200);

    const bar = await page.evaluate(() => {
      const box = (s) => {
        const el = document.querySelector(s);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      };
      const hit = (a, b) => a && b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      const meta = box('#lbMeta'), frames = box('#lbFrames'), dl = box('#lbDownload');
      return {
        overlap: hit(meta, frames) || hit(frames, dl) || hit(meta, dl),
        overflow: document.querySelector('.lbBar').scrollWidth > window.innerWidth + 1,
        swatches: document.querySelectorAll('#lbFrames .swatch').length,
      };
    });

    const timing = await page.evaluate(async () => {
      const note = document.querySelector('#lbNote');
      const sw = [...document.querySelectorAll('#lbFrames .swatch')];
      const wait = async (max = 12000) => {
        const t0 = performance.now();
        while (performance.now() - t0 < max) {
          if (/ตัวอย่างกรอบ:/.test(note.textContent)) return Math.round(performance.now() - t0);
          await new Promise((r) => setTimeout(r, 40));
        }
        return -1;
      };
      sw[1].click();
      const first = await wait();
      sw[0].click();
      await new Promise((r) => setTimeout(r, 250));
      sw[1].click();
      const again = await wait();
      return { first, again };
    });

    check('LBAR', 'bar does not overlap, frame preview is quick and cached',
      bar.overlap === false && bar.overflow === false && bar.swatches === 7
        && timing.first > 0 && timing.first < 4000 && timing.again >= 0 && timing.again < 400,
      `${bar.swatches} swatches, overlap ${bar.overlap}, overflow ${bar.overflow}, ` +
        `preview ${timing.first} ms, again ${timing.again} ms`);
  } catch (e) {
    check('LBAR', 'bar does not overlap, frame preview is quick and cached', false, String(e).slice(0, 80));
  }
  await browser.close();
}

const pass = rows.filter((r) => r.ok).length;
console.log(`\nRESULT: ${pass === rows.length ? 'PASS' : 'FAIL'} (${pass}/${rows.length})`);
process.exit(pass === rows.length ? 0 : 1);
