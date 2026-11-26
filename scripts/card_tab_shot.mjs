/** The card tab header at two phone widths. */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'card-tab');
const browser = await chromium.launch({ executablePath: CHROME, headless: true });

for (const width of [360, 393]) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto('https://shared-album.shared-album.workers.dev/?e=demo-2027', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.click('.tab[data-tab="card"]');
  await page.waitForTimeout(2500);
  const state = await page.evaluate(() => {
    const bar = document.querySelector('.tabsBar').getBoundingClientRect();
    const tabs = [...document.querySelectorAll('.tab')].map((b) => ({ text: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height) }));
    const h2 = document.querySelector('#tab-card .pageHead h2');
    const sub = document.querySelector('#tab-card .pageHead .pageSub');
    return {
      barHeight: Math.round(bar.height),
      tabs,
      title: h2?.textContent.trim(),
      titleLines: h2 ? Math.round(h2.getBoundingClientRect().height / parseFloat(getComputedStyle(h2).lineHeight || '20')) : 0,
      sub: sub?.textContent.trim(),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    };
  });
  console.log(width, JSON.stringify(state));
  await page.screenshot({ path: path.join(OUT, `card-tab-${width}.png`), clip: { x: 0, y: 0, width, height: 520 } });
  await ctx.close();
}
await browser.close();
