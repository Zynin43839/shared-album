/** Responsive check on a phone: the three tabs at 390 px, plus the card tab at 320 px. */
import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'responsive');

import { mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

const shoot = async (width, tab, name) => {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: width < 500 });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.fill('#guestName', 'สมชาย ใจดี').catch(() => {});
  if (tab !== 'shoot') await page.click(`.tab[data-tab="${tab}"]`).catch(() => {});
  await page.waitForTimeout(tab === 'card' ? 3200 : 2500);
  const file = path.join(OUT, `${name}-${width}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const info = await page.evaluate(() => ({
    w: innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  console.log(`${name} @${width}: file ok, scrollWidth ${info.scroll} / ${info.w}`);
  await ctx.close();
  return file;
};

const files = [];
files.push(await shoot(390, 'shoot', 'shoot'));
files.push(await shoot(390, 'album', 'album'));
files.push(await shoot(390, 'card', 'card'));
files.push(await shoot(320, 'card', 'card'));

await browser.close();

// one sheet so it can be reviewed in a single look
const { execSync } = await import('node:child_process');
execSync(
  `python -c "from PIL import Image; import pathlib; d=pathlib.Path(r'${OUT}'); fs=[d/'shoot-390.png',d/'album-390.png',d/'card-390.png',d/'card-320.png']; ims=[Image.open(f).convert('RGB') for f in fs if f.exists()]; h=900; ims=[i.resize((round(i.width*h/i.height), h)) for i in ims]; sheet=Image.new('RGB',(sum(i.width for i in ims)+30*len(ims), h),(230,225,215)); x=0; [ (sheet.paste(i,(x,0)), globals().__setitem__('x', x+i.width+30)) for i in ims]; sheet.save(d/'sheet.jpg', quality=85, optimize=True); print('sheet', sheet.size)"`,
  { stdio: 'inherit' }
);
console.log('sheet:', path.join(OUT, 'sheet.jpg'));
