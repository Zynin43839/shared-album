/**
 * Probe two frame SVGs: where does the ink actually sit?
 *
 * Cards 3 and 6 fill the whole canvas because their clear area flows out of the
 * ornament through the gaps between the strokes. Measuring the ink bounds tells
 * me where a photo may safely sit instead.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const SRC = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'src');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
await page.goto('about:blank');

for (const id of ['294123', '294104', '270320', '338587', '270346', '263333']) {
  const svg = readFileSync(path.join(SRC, `${id}.svg`), 'utf8');
  const uri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
  const info = await page.evaluate(async (uri) => {
    const im = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = uri;
    });
    const S = 900;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    ctx.drawImage(im, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;
    let minX = S, maxX = 0, minY = S, maxY = 0, ink = 0;
    const rowInk = new Array(S).fill(0);
    const colInk = new Array(S).fill(0);
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        if (d[(y * S + x) * 4 + 3] > 12) {
          ink += 1;
          rowInk[y] += 1;
          colInk[x] += 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    // the band that carries most of the ink, ignoring the thin tail of a curl
    const solid = (arr) => {
      const cut = S * 0.02;
      const idx = arr.map((v, i) => [v, i]).filter(([v]) => v > cut).map(([, i]) => i);
      return [idx[0], idx[idx.length - 1]];
    };
    const [sx0, sx1] = solid(colInk);
    const [sy0, sy1] = solid(rowInk);
    return {
      size: [im.naturalWidth, im.naturalHeight],
      bbox: [minX, minY, maxX, maxY],
      solidX: [sx0, sx1],
      solidY: [sy0, sy1],
      inkPct: +(ink / (S * S) * 100).toFixed(1),
    };
  }, uri);
  console.log(id, JSON.stringify(info));
}

await browser.close();
