/**
 * Camera permission fallbacks for the in-page recorder.
 *
 *   BASE_URL=http://127.0.0.1:8803 EVENT_CODE=demo-code node scripts/rec_permission_test.mjs
 *
 * A: the browser refuses everything      -> the fallback panel with two actions
 * B: camera allowed, microphone blocked  -> recording still starts, silently
 * C: "use the phone camera" hands over   -> the hidden capture input is clicked
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8803').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const fails = [];
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
  if (!ok) fails.push(id);
};

const DENY_ALL = () => {
  navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
};
const CAMERA_ONLY = () => {
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = (c) =>
    c && c.audio
      ? Promise.reject(Object.assign(new Error('mic denied'), { name: 'NotAllowedError' }))
      : Promise.resolve(new MediaStream());
  window.__realGUM = real;
};

async function openRec(page) {
  await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.fill('#guestName', 'ทดสอบ กล้อง');
  await page.locator('#recBtn').click();
  await page.waitForTimeout(900);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

// A ─ everything denied
{
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  await ctx.addInitScript(DENY_ALL);
  const page = await ctx.newPage();
  await openRec(page);
  const s = await page.evaluate(() => ({
    panel: !document.querySelector('#recFallback')?.hidden,
    text: document.querySelector('#recFallbackText')?.textContent.trim().slice(0, 40),
    toggleHidden: document.querySelector('#recToggle')?.hidden,
  }));
  check('A1', s.panel && s.toggleHidden === true, JSON.stringify(s));
  await page.screenshot({ path: 'docs/screenshots/ux-explore/09-camera-denied.png' });

  const chooser = page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null);
  await page.click('#recUseCamera');
  const got = await chooser;
  check('A2', Boolean(got), got ? 'file chooser opened' : 'no file chooser');
  await ctx.close();
}

// B ─ microphone blocked, camera fine
{
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  await ctx.addInitScript(CAMERA_ONLY);
  const page = await ctx.newPage();
  await openRec(page);
  const s = await page.evaluate(() => ({
    panel: !document.querySelector('#recFallback')?.hidden,
    preview: !document.querySelector('#recPreview')?.hidden,
    wrap: !document.querySelector('#recWrap')?.hidden,
    toggleHidden: document.querySelector('#recToggle')?.hidden,
    toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent.trim() : '',
  }));
  check('B1', s.wrap && s.preview && s.toggleHidden === false && s.panel === false, JSON.stringify(s));
  check('B2', /ไม่มีเสียง|ไมโครโฟน/.test(s.toast), `toast "${s.toast}"`);
  await ctx.close();
}

await browser.close();
console.log(fails.length ? `\nRESULT: FAIL ${fails.join(', ')}` : '\nRESULT: PASS');
process.exit(fails.length ? 1 : 0);
