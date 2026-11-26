/**
 * Does the zero-width-space version break at word boundaries when `text-wrap:
 * balance` is unavailable (old Safari/Chrome)?
 *
 *   node scripts/cover_wrap_nobalance.mjs
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = 'https://shared-album.shared-album.workers.dev';

const WORDS = ['อัลบั้ม','นี้','จัดทำ','ขึ้น','เพื่อ','ขอ','เรียน','เชิญ','แขก','ผู้','มี','เกียรติ','ทุก','ท่าน','ร่วม','แบ่งปัน','ภาพ','ความ','ประทับใจ','ใน','งาน','ฉลอง','มงคล','สมรส','ของ','คู่','บ่าว','สาว','ผ่าน','มุมมอง','ของ','ท่าน'];
const PLAIN = WORDS.join('');
const ZW = WORDS.join('\u200b');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
for (const width of [320, 360, 375, 390, 393]) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=demo-2027`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);

  const out = await page.evaluate(
    ({ plain, zw }) => {
      const el = document.querySelector('.coverThanks');
      const measure = () => {
        const node = el.firstChild;
        const text = node.textContent;
        const lines = [];
        let start = 0;
        let lastTop = null;
        for (let i = 0; i < text.length; i += 1) {
          const r = document.createRange();
          r.setStart(node, i);
          r.setEnd(node, i + 1);
          const rect = r.getClientRects()[0];
          if (!rect) continue;
          if (lastTop === null) lastTop = rect.top;
          if (rect.top - lastTop > 2) {
            lines.push(text.slice(start, i).replace(/\u200b/g, '').trim());
            start = i;
            lastTop = rect.top;
          }
        }
        lines.push(text.slice(start).replace(/\u200b/g, '').trim());
        return lines;
      };
      el.style.textWrap = 'normal';
      el.firstChild.textContent = plain;
      const before = measure();
      el.firstChild.textContent = zw;
      const after = measure();
      return { before, after };
    },
    { plain: PLAIN, zw: ZW }
  );

  const bad = (lines) => lines.filter((l, i) => i < lines.length - 1 && /\S$/.test(l)).length;
  console.log(`\n${width}px  text-wrap unavailable`);
  console.log('  เดิม:', out.before.length, 'บรรทัด ->', JSON.stringify(out.before.map((l) => l.slice(-12))));
  console.log('  ใหม่:', out.after.length, 'บรรทัด ->', JSON.stringify(out.after.map((l) => l.slice(-12))));
  await ctx.close();
}
await browser.close();
