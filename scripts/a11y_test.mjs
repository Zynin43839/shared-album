/** Accessibility audit with axe-core on the three tabs (production). */
import { chromium } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.fill('#guestName', 'สมชาย ใจดี').catch(() => {});

const tabs = [
  ['shoot', 'แท็บถ่ายรูป'],
  ['album', 'แท็บภาพความทรงจำ'],
  ['card', 'แท็บการ์ด'],
];

let total = 0;
for (const [tab, label] of tabs) {
  if (tab !== 'shoot') {
    await page.click(`.tab[data-tab="${tab}"]`).catch(() => {});
    await page.waitForTimeout(tab === 'card' ? 3200 : 2200);
  }
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  total += res.violations.length;
  console.log(`\n${label}: ${res.violations.length} violation(s)`);
  for (const v of res.violations.slice(0, 6)) {
    console.log(`  [${v.impact}] ${v.id} — ${v.nodes.length} node(s): ${v.help.slice(0, 60)}`);
    for (const n of v.nodes.slice(0, 3)) {
      console.log(`     → ${n.target.join(' ')} | ${(n.any?.[0]?.message || '').slice(0, 90)}`);
    }
  }
}

console.log(`\nTOTAL violations: ${total}`);
await browser.close();
process.exit(total > 0 ? 1 : 0);
