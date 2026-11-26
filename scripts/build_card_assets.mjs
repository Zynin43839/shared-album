/**
 * Build the thank-you card assets that ship with the site.
 *
 * The six ornaments are Openclipart SVGs (public domain, see docs/CARD-ART.md).
 * They and the couple illustration are the only two assets the card tab needs.
 *
 * Shipping decision, measured: the six ornaments as optimised SVG cost 455 KB
 * raw / 165 KB over the wire with brotli, and stay sharp at any size. The same
 * ornaments rasterised to WebP cost 722 KB at full size plus 144 KB for the
 * small set. So the frames ship as SVG and only the photograph is raster.
 *
 *   public/art/cards/f-<id>.svg     recoloured, comments and metadata stripped
 *   public/art/cards/couple.webp    the couple, cropped from the invitation
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync, statSync, readdirSync, unlinkSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'screenshots', 'cards', 'src');
const OUT = path.join(ROOT, 'public', 'art', 'cards');
const COUPLE = path.join(ROOT, 'docs', 'screenshots', 'cards', 'couple.jpg');

const FRAMES = [
  { id: '270320', color: '#c0a062' },
  { id: '338587', color: '#a9855a' },
  { id: '294123', color: '#c0a062' },
  { id: '270346', color: '#c0a062' },
  { id: '263333', color: '#8a9a7b' },
  { id: '294104', color: '#c0a062' },
];

mkdirSync(OUT, { recursive: true });

// drop stale rasters from the earlier WebP attempt
for (const f of readdirSync(OUT)) {
  if (f.startsWith('f-') && f.endsWith('.webp')) unlinkSync(path.join(OUT, f));
}

const kb = (p) => Math.round(statSync(p).size / 1024);
let total = 0;

for (const f of FRAMES) {
  let svg = readFileSync(path.join(SRC, `${f.id}.svg`), 'utf8');
  svg = svg.replace(/<svg\b([^>]*)>/, (m, a) => (a.includes('fill=') ? m : `<svg${a} fill="${f.color}">`));
  svg = svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/<title[\s\S]*?<\/title>/gi, '')
    .replace(/<desc[\s\S]*?<\/desc>/gi, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const file = path.join(OUT, `f-${f.id}.svg`);
  writeFileSync(file, svg, 'utf8');
  total += kb(file);
  console.log(`f-${f.id}.svg`, `${kb(file)} KB`);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
await page.goto('about:blank');

const couple = await page.evaluate(async (b64) => {
  const im = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = `data:image/jpeg;base64,${b64}`;
  });
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  c.getContext('2d').drawImage(im, 0, 0);
  return { url: c.toDataURL('image/webp', 0.94), w: c.width, h: c.height };
}, readFileSync(COUPLE).toString('base64'));

await browser.close();

const coupleFile = path.join(OUT, 'couple.webp');
writeFileSync(coupleFile, Buffer.from(couple.url.split(',')[1], 'base64'));
total += kb(coupleFile);
console.log('couple.webp', `${couple.w}x${couple.h}`, `${kb(coupleFile)} KB`);
console.log('total card assets on disk:', total, 'KB');
