/**
 * Text-size control: three steps, remembered, no overflow at the largest step.
 *
 *   BASE_URL=https://... EVENT_CODE=... node scripts/font_control_test.mjs
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const BASE = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'font-control');
const fails = [];
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`);
  if (!ok) fails.push(id);
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`${BASE}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1600);

const read = () =>
  page.evaluate(() => ({
    buttons: document.querySelectorAll('.fontCtl .fontBtn').length,
    visible: Boolean(document.querySelector('.fontCtl')?.offsetParent),
    root: getComputedStyle(document.documentElement).fontSize,
    para: parseFloat(getComputedStyle(document.querySelector('.coverThanks')).fontSize),
    downDisabled: document.querySelector('#fontDown')?.disabled,
    upDisabled: document.querySelector('#fontUp')?.disabled,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    top: Math.round(document.querySelector('.fontCtl')?.getBoundingClientRect().top || -1),
    right: Math.round(window.innerWidth - (document.querySelector('.fontCtl')?.getBoundingClientRect().right || 0)),
  }));

const start = await read();
check('F1', start.buttons === 3 && start.visible, JSON.stringify(start));
check('F2', start.root === '16px', `root ${start.root}`);

await page.click('#fontUp');
await page.waitForTimeout(300);
const bigger = await read();
check('F3', bigger.para > start.para, `${start.para} -> ${bigger.para}px`);

for (let i = 0; i < 6; i += 1) {
  const disabled = await page.evaluate(() => document.querySelector('#fontUp')?.disabled);
  if (disabled) break;
  await page.click('#fontUp').catch(() => {});
  await page.waitForTimeout(250);
}
await page.waitForTimeout(300);
const max = await read();
check('F4', max.upDisabled === true && max.overflow === false, JSON.stringify({ up: max.upDisabled, overflow: max.overflow, root: max.root }));
await page.screenshot({ path: path.join(OUT, 'largest.png') });

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1600);
const afterReload = await read();
check('F5', afterReload.root === max.root, `remembered ${afterReload.root}`);

await page.click('#fontReset');
await page.waitForTimeout(300);
const reset = await read();
check('F6', reset.root === '16px' && reset.overflow === false, `reset ${reset.root}`);
await page.screenshot({ path: path.join(OUT, 'default.png') });

await browser.close();
console.log(fails.length ? `\nRESULT: FAIL ${fails.join(', ')}` : '\nRESULT: PASS');
process.exit(fails.length ? 1 : 0);
