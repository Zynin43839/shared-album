/**
 * Six card designs from the chosen public-domain frames.
 *
 * The photo must sit in the frame's real opening, so the opening is measured:
 * scan the centre row/column, step over the outer ink band, and stop where the
 * ink ends. Text goes above/below the opening when the card has room, otherwise
 * inside it.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'screenshots', 'cards', 'src');
const OUT = path.join(ROOT, 'docs', 'screenshots', 'cards');
mkdirSync(OUT, { recursive: true });

const photoURI = `data:image/jpeg;base64,${readFileSync(path.join(OUT, 'photo.jpg')).toString('base64')}`;

const FRAMES = [
  { id: '294123', name: 'Elegant Frame 8', color: '#c0a062', fit: 'contain' },
  { id: '294104', name: 'Flourish 3', color: '#c0a062', fit: 'contain' },
  { id: '270346', name: 'Aggrandized 32', color: '#c0a062', fit: 'contain' },
  { id: '270320', name: 'Aggrandized 6', color: '#c0a062', fit: 'contain' },
  { id: '263333', name: 'Frame 117', color: '#8a9a7b', fit: 'contain' },
  { id: '338587', name: 'Antique 565', color: '#a9855a', fit: 'cover' },
];

function recolour(id, color) {
  let svg = readFileSync(path.join(SRC, `${id}.svg`), 'utf8');
  svg = svg.replace(/<svg\b([^>]*)>/, (m, attrs) =>
    attrs.includes("fill=") ? m : `<svg${attrs} fill="${color}">`
  );
  return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
await page.goto('about:blank');

/** Inner opening, as fractions of the artwork box. */
async function probe(uri) {
  return page.evaluate(async (u) => {
    const img = new Image();
    img.src = u;
    await img.decode();
    const S = 900;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;
    const ink = (x, y) => d[(y * S + x) * 4 + 3] > 10;

    const row = Array.from({ length: S }, (_, i) => ink(i, S >> 1));
    const col = Array.from({ length: S }, (_, i) => ink(S >> 1, i));

    const firstTrue = (arr) => arr.indexOf(true);
    const lastTrue = (arr) => arr.lastIndexOf(true);

    // step over the outer band, then walk until it ends: that is the opening edge
    let l = firstTrue(row);
    while (l >= 0 && l < S && row[l]) l += 1;
    let r = lastTrue(row);
    while (r >= 0 && row[r]) r -= 1;
    let t = firstTrue(col);
    while (t >= 0 && t < S && col[t]) t += 1;
    let b = lastTrue(col);
    while (b >= 0 && col[b]) b -= 1;

    return { l: Math.max(0, l) / S, r: Math.min(S, r) / S, t: Math.max(0, t) / S, b: Math.min(S, b) / S };
  }, uri);
}

const cards = [];
for (const f of FRAMES) {
  const uri = recolour(f.id, f.color);
  const m = await probe(uri);
  cards.push({ ...f, uri, m });
  console.log(f.id, JSON.stringify(m));
}

const CARD_W = 1240;
const CARD_H = 1748;

function layout(c) {
  const box =
    c.fit === 'contain'
      ? { x: 0, y: (CARD_H - Math.min(CARD_W, CARD_H)) / 2, w: CARD_W, h: Math.min(CARD_W, CARD_H) }
      : { x: 0, y: 0, w: CARD_W, h: CARD_H };

  const opening = {
    x: box.x + c.m.l * box.w,
    y: box.y + c.m.t * box.h,
    w: (c.m.r - c.m.l) * box.w,
    h: (c.m.b - c.m.t) * box.h,
  };
  const usable = opening.w > CARD_W * 0.4 && opening.h > CARD_H * 0.3;
  const safe = usable ? opening : { x: CARD_W * 0.13, y: CARD_H * 0.16, w: CARD_W * 0.74, h: CARD_H * 0.6 };

  // With a square artwork on a portrait card there are cream bands above and
  // below the frame: the names and the thank-you line live there, clear of the
  // ornament. A full-bleed artwork has no margins, so the text sits inside the
  // opening instead.
  const textOutside = c.fit === 'contain';
  const textSlots = textOutside
    ? { title: 96, msg: CARD_H - 210 }
    : { title: 196, msg: CARD_H - 558 }; // clear of the bottom ornament band
  const photoW = Math.round(safe.w * (textOutside ? 0.9 : 0.8));
  const photoH = Math.round(textOutside ? safe.h * 0.82 : 820);

  const titleTop = textSlots.title;
  const dateTop = titleTop + 62;
  const msgTop = textSlots.msg;
  const whoTop = textOutside ? msgTop + 82 : dateTop + 58;

  return {
    photo: {
      left: Math.round(safe.x + (safe.w - photoW) / 2),
      top: Math.round(textOutside ? safe.y + (safe.h - photoH) / 2 : 330),
      w: photoW,
      h: photoH,
    },
    titleTop,
    dateTop,
    msgTop,
    whoTop,
  };
}

function cardHTML(c) {
  const L = layout(c);
  return `
  <section class="card" id="card-${c.id}">
    <img class="frame" src="${c.uri}" style="object-fit:${c.fit};">
    <div class="layer">
      <div class="names" style="top:${L.titleTop}px">Demo Couple</div>
      <div class="date" style="top:${L.dateTop}px">วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570</div>
      <img class="photo" src="${photoURI}"
           style="left:${L.photo.left}px;top:${L.photo.top}px;width:${L.photo.w}px;height:${L.photo.h}px">
      <div class="msg" style="top:${L.msgTop}px">ขอบคุณที่ร่วมเป็นส่วนหนึ่งในวันสำคัญของเรา</div>
      <div class="who" style="top:${L.whoTop}px">— คุณสมชาย</div>
    </div>
  </section>`;
}

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600&family=Sarabun:wght@300;400;600&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#e9e4da;display:flex;flex-wrap:wrap;gap:28px;padding:28px;width:max-content}
  .card{position:relative;width:${CARD_W}px;height:${CARD_H}px;background:#fbf8f3;overflow:hidden;
        box-shadow:0 14px 44px rgba(0,0,0,.18)}
  .frame{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .layer{position:absolute;inset:0}
  .names{position:absolute;left:0;right:0;text-align:center;
         font:600 52px "Cormorant Garamond",Georgia,serif;color:#3f5233;letter-spacing:.02em}
  .date{position:absolute;left:0;right:0;text-align:center;
        font:400 25px "Sarabun","Noto Sans Thai",sans-serif;color:#6b7a5e}
  .photo{position:absolute;object-fit:cover;border:10px solid #fff;
         box-shadow:0 14px 30px rgba(63,82,51,.20)}
  .msg{position:absolute;left:150px;right:150px;text-align:center;
       font:400 34px/1.45 "Sarabun","Noto Sans Thai",sans-serif;color:#3f5233}
  .who{position:absolute;left:0;right:0;text-align:center;
       font:600 27px "Sarabun","Noto Sans Thai",sans-serif;color:#6b7a5e}
</style></head><body>
${cards.map(cardHTML).join('\n')}
</body></html>`;

writeFileSync(path.join(OUT, 'preview.html'), html, 'utf8');
await page.goto('file://' + path.join(OUT, 'preview.html').replace(/\\/g, '/'), { waitUntil: 'load' });
await page.waitForTimeout(2600);

for (const c of cards) {
  await page.locator(`#card-${c.id}`).screenshot({ path: path.join(OUT, `${c.id}.png`) });
  console.log('rendered', c.id, c.name);
}

await page.setViewportSize({ width: 3000, height: 1200 });
await page.evaluate(() => {
  document.body.style.transform = 'scale(0.4)';
  document.body.style.transformOrigin = 'top left';
});
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT, 'contact-sheet.png'), fullPage: true });

await browser.close();
console.log('output:', OUT);
