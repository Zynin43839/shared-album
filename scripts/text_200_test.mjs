/**
 * WCAG 1.4.4: text resized to 200% must not lose content or force horizontal
 * scrolling. The app's own control caps at 1.25, so this test overrides the root
 * font size directly (text-only resize), at 390 px CSS width.
 *
 *   BASE_URL=http://127.0.0.1:8788 EVENT_CODE=demo-code node scripts/text_200_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8788').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-code';
const fails = [];
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
  if (!ok) fails.push(id);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
await page.waitForTimeout(300);

const tabs = ['shoot', 'album', 'card'];
for (const tab of tabs) {
  const btn = page.locator(`[data-tab="${tab}"]`).first();
  if (await btn.count()) await btn.click().catch(() => {});
  await page.waitForTimeout(350);
  const m = await page.evaluate(() => {
    const el = document.documentElement;
    const clipped = [...document.querySelectorAll('h1,h2,p,button,label,.tab,.hint')]
      .filter((n) => n.offsetParent && n.scrollHeight > n.clientHeight + 1 && getComputedStyle(n).overflow !== 'visible')
      .slice(0, 3)
      .map((n) => n.tagName + '.' + (n.className || ''));
    return {
      overflow: el.scrollWidth > el.clientWidth + 1,
      scrollW: el.scrollWidth,
      clientW: el.clientWidth,
      clipped,
    };
  });
  check(`T-${tab}`, !m.overflow, `overflow=${m.overflow} (${m.scrollW}/${m.clientW})`);
  check(`C-${tab}`, m.clipped.length === 0, `clipped=${m.clipped.join(',') || 'none'}`);
}

await browser.close();
if (fails.length) {
  console.log(`\nRESULT: FAIL (${fails.length}) ${fails.join(', ')}`);
  process.exit(1);
}
console.log('\nRESULT: PASS');
