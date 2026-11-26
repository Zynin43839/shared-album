/** The in-app notice under a real LINE UA and a real Messenger UA. */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'inapp');

const UAS = {
  line: 'Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 Line/13.11.0',
  messenger: 'Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 [FBAN/Orca-Android;FBAV/430.0.0.0;FBBV/1;FBDM/{density=2.75};FBLC/th_TH]',
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
for (const [name, ua] of Object.entries(UAS)) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'], userAgent: ua, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto('https://shared-album.shared-album.workers.dev/?e=demo-2027', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const state = await page.evaluate(() => {
    const n = document.querySelector('#inAppNotice');
    const r = n?.getBoundingClientRect();
    return {
      shown: Boolean(n && !n.hidden),
      box: r ? { left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) } : null,
      main: n?.querySelector('.inAppNoticeMain')?.textContent.trim(),
      alt: n?.querySelector('.inAppNoticeAlt')?.textContent.trim(),
      button: n?.querySelector('#inAppCopy')?.textContent.trim(),
    };
  });
  console.log(name, JSON.stringify(state));
  const el = await page.$('#inAppNotice');
  if (el) await el.screenshot({ path: path.join(OUT, `notice-${name}.png`) });
  await ctx.close();
}
await browser.close();
