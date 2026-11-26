/**
 * How does the cover invitation wrap on real phone widths?
 *
 * For each width: line count, the width of every line, and whether the last line
 * is a lonely fragment. Saves one screenshot per width for the eye.
 *
 *   node scripts/cover_wrap_check.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'cover-wrap');
mkdirSync(OUT, { recursive: true });

const WIDTHS = [320, 360, 375, 390, 393, 414, 430];
const UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const rows = [];

for (const width of WIDTHS) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: UA,
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);

  const m = await page.evaluate(() => {
    const el = document.querySelector('.coverThanks');
    if (!el) return null;
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1);
    const box = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    // the text as the browser actually lays it out
    const node = el.firstChild;
    const text = node ? node.textContent : '';
    const lines = [];
    let lineStart = 0;
    let lastTop = null;
    for (let i = 0; i < text.length; i += 1) {
      const r = document.createRange();
      r.setStart(node, i);
      r.setEnd(node, i + 1);
      const rect = r.getClientRects()[0];
      if (!rect) continue;
      if (lastTop === null) lastTop = rect.top;
      if (rect.top - lastTop > 2) {
        lines.push(text.slice(lineStart, i).trim());
        lineStart = i;
        lastTop = rect.top;
      }
    }
    lines.push(text.slice(lineStart).trim());
    return {
      font: cs.fontSize,
      boxWidth: Math.round(box.width),
      height: Math.round(box.height),
      lineCount: rects.length,
      lines,
      widths: rects.map((r) => Math.round(r.width)),
    };
  });

  const shot = path.join(OUT, `cover-${width}.png`);
  await page.screenshot({ path: shot, clip: { x: 0, y: 0, width, height: 560 } });
  rows.push({ width, ...m, shot });
  await ctx.close();
}

for (const r of rows) {
  const last = r.widths[r.widths.length - 1];
  const fill = Math.round((last / r.boxWidth) * 100);
  console.log(`\n${r.width}px  font ${r.font}  ${r.lineCount} lines  last line ${fill}% of the column`);
  r.lines.forEach((l, i) => console.log(`  ${i + 1}. (${r.widths[i]}px) ${l}`));
  if (r.lineCount > 1 && fill < 30) console.log('  ^ last line is a fragment');
}

await browser.close();
