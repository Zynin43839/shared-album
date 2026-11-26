/**
 * Android and iPhone version matrix.
 *
 * Playwright ships one Chromium and one WebKit, so an "Android 8" profile here is
 * today's engine wearing an older user agent: it shows what the APP decides from
 * the UA and screen size, not what a 2019 browser engine supports. Feature flags
 * are reported separately so the limits stay visible.
 *
 *   node scripts/device_version_matrix.mjs
 *
 * Writes docs/reports/device-version-matrix-<stamp>.md and one screenshot per profile.
 */
import { chromium, webkit, devices } from 'playwright-core';
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = (process.env.BASE_URL || 'https://shared-album.shared-album.workers.dev').replace(/\/+$/, '');
const CODE = process.env.EVENT_CODE || 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'device-versions');
const REPORTS = path.join(process.cwd(), 'docs', 'reports');
mkdirSync(OUT, { recursive: true });
mkdirSync(REPORTS, { recursive: true });

const IOS = (v) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v.split('_')[0]}.0 Mobile/15E148 Safari/604.1`;
const ANDROID = (ver, chrome) =>
  `Mozilla/5.0 (Linux; Android ${ver}; Pixel) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Mobile Safari/537.36`;

const PROFILES = [
  { id: 'ios-12-se', engine: 'webkit', w: 320, h: 568, dpr: 2, ua: IOS('12_4'), note: 'iPhone SE 1st, iOS 12' },
  { id: 'ios-15-se3', engine: 'webkit', w: 375, h: 667, dpr: 2, ua: IOS('15_7'), note: 'iPhone SE 3, iOS 15' },
  { id: 'ios-16-13', engine: 'webkit', w: 390, h: 844, dpr: 3, ua: IOS('16_6'), note: 'iPhone 13, iOS 16' },
  { id: 'ios-18-15pm', engine: 'webkit', w: 430, h: 932, dpr: 3, ua: IOS('18_0'), note: 'iPhone 15 Pro Max, iOS 18' },
  { id: 'ipados-13', engine: 'webkit', w: 768, h: 1024, dpr: 2, ua: 'Mozilla/5.0 (iPad; CPU OS 13_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0 Mobile/15E148 Safari/604.1', note: 'iPad, iPadOS 13' },
  { id: 'and-8', engine: 'chromium', w: 360, h: 640, dpr: 3, ua: ANDROID('8.0.0', '70'), note: 'Android 8, Chrome 70' },
  { id: 'and-10', engine: 'chromium', w: 360, h: 740, dpr: 3, ua: ANDROID('10', '90'), note: 'Android 10, Chrome 90' },
  { id: 'and-12', engine: 'chromium', w: 393, h: 851, dpr: 2.75, ua: ANDROID('12', '100'), note: 'Android 12, Chrome 100' },
  { id: 'and-14', engine: 'chromium', w: 412, h: 915, dpr: 2.6, ua: ANDROID('14', '120'), note: 'Android 14, Chrome 120' },
  { id: 'and-16', engine: 'chromium', w: 412, h: 915, dpr: 2.6, ua: ANDROID('16', '140'), note: 'Android 16, Chrome 140' },
  { id: 'and-go', engine: 'chromium', w: 320, h: 568, dpr: 2, ua: ANDROID('11', '110'), note: 'Android Go class, 320px' },
];

const FEATURES = () => ({
  textWrapBalance: CSS.supports('text-wrap', 'balance'),
  dvh: CSS.supports('height', '100dvh'),
  has: (() => {
    try {
      return CSS.supports('selector(:has(*))');
    } catch {
      return false;
    }
  })(),
  segmenter: Boolean(Intl.Segmenter),
  mediaDevices: Boolean(navigator.mediaDevices?.getUserMedia),
  mediaRecorder: Boolean(window.MediaRecorder),
  mp4Record: window.MediaRecorder ? MediaRecorder.isTypeSupported('video/mp4') : false,
  webmRecord: window.MediaRecorder ? MediaRecorder.isTypeSupported('video/webm') : false,
  share: Boolean(navigator.share),
  toBlob: typeof HTMLCanvasElement.prototype.toBlob === 'function',
  standalone: window.matchMedia('(display-mode: standalone)').matches,
});

const browserCache = {};
async function engine(name) {
  if (!browserCache[name]) {
    browserCache[name] = name === 'webkit'
      ? await webkit.launch({ headless: true })
      : await chromium.launch({ executablePath: CHROME, headless: true });
  }
  return browserCache[name];
}

const rows = [];
for (const p of PROFILES) {
  const browser = await engine(p.engine);
  const ctx = await browser.newContext({
    viewport: { width: p.w, height: p.h },
    deviceScaleFactor: p.dpr,
    isMobile: true,
    hasTouch: true,
    userAgent: p.ua,
    serviceWorkers: 'block',
    acceptDownloads: true,
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const row = { ...p, issues: [], features: null };

  try {
    await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1600);
    row.features = await page.evaluate(FEATURES);

    const layout = await page.evaluate(() => {
      const el = document.querySelector('.coverThanks');
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1);
      return {
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
        coverLines: rects.length,
        coverLast: Math.round((rects.at(-1).width / el.getBoundingClientRect().width) * 100),
      };
    });
    if (layout.scroll > layout.client + 1) row.issues.push(`horizontal scroll ${layout.scroll}>${layout.client}`);
    if (layout.coverLast < 30 && layout.coverLines > 1) row.issues.push(`cover last line ${layout.coverLast}%`);
    row.coverLines = layout.coverLines;
    row.coverLast = layout.coverLast;

    await page.fill('#guestName', 'สมชาย');
    await page.locator('#guestName').blur();
    await page.waitForTimeout(500);
    const gate = await page.evaluate(() => ({
      gate: document.querySelector('#nameGate')?.hidden === false ? document.querySelector('#nameGate').textContent.trim() : '',
      locked: document.querySelector('#capturePhoto')?.disabled,
    }));
    if (gate.locked || gate.gate) row.issues.push(`one name blocked: ${gate.gate || 'locked'}`);

    await page.click('.tab[data-tab="album"]');
    await page.waitForTimeout(2000);
    const album = await page.evaluate(() => ({
      tiles: document.querySelectorAll('#grid .tile').length,
      empty: document.querySelector('#albumEmpty')?.hidden === false,
    }));
    if (album.tiles === 0 && !album.empty) row.issues.push('album shows neither tiles nor the empty state');

    await page.click('.tab[data-tab="card"]');
    await page.locator('.cardTemplates[data-ready="1"]').waitFor({ timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const card = await page.evaluate(() => {
      const cv = document.querySelector('#cardCanvas');
      const g = cv.getContext('2d');
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let ink = 0;
      for (let i = 0; i < d.length; i += 400) if (d[i] < 230) ink += 1;
      return {
        frames: document.querySelectorAll('.cardTpl').length,
        picker: document.querySelectorAll('#cardMessages .cardMsg').length,
        ink,
      };
    });
    if (card.frames !== 6) row.issues.push(`frames ${card.frames}`);
    if (card.picker !== 0) row.issues.push(`blessing picker still present (${card.picker})`);
    if (card.ink < 500) row.issues.push(`card canvas nearly empty (${card.ink})`);

    const dl = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }).catch(() => null),
      page.click('#cardDownload').catch(() => {}),
    ]);
    if (!dl[0]) row.issues.push('card download did not start');
    else {
      const f = path.join(process.env.TEMP || '.', 'opencode', `card-${p.id}.png`);
      await dl[0].saveAs(f);
      const { statSync } = await import('node:fs');
      const kb = Math.round(statSync(f).size / 1024);
      if (kb < 20) row.issues.push(`downloaded card only ${kb} KB`);
      row.cardKb = kb;
    }
  } catch (e) {
    row.issues.push(`run failed: ${String(e.message).slice(0, 80)}`);
  }
  if (errs.length) row.issues.push(`page errors: ${errs.slice(0, 2).join(' | ')}`);

  await page.screenshot({ path: path.join(OUT, `${p.id}.png`), fullPage: false });
  await ctx.close();
  rows.push(row);
  console.log(`${row.issues.length ? 'ISSUE' : 'OK   '} ${p.id.padEnd(12)} ${p.note}`, row.issues.length ? row.issues : '');
}

for (const b of Object.values(browserCache)) await b.close();

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const lines = [
  `# Device version matrix: ${stamp}`,
  '',
  'Engine note: Playwright has one Chromium and one WebKit, so each Android row is the',
  'current engine with an older user agent. The app branches on UA, viewport and DPR, and',
  'those are what this measures; the feature columns say what the engine itself supports.',
  '',
  '| profile | device | cover lines | last line | card | issues |',
  '|---|---|---|---|---|---|',
  ...rows.map((r) =>
    `| ${r.id} | ${r.note} | ${r.coverLines ?? '-'} | ${r.coverLast ?? '-'}% | ${r.cardKb ? r.cardKb + ' KB' : '-'} | ${r.issues.length ? r.issues.join('<br>') : 'none'} |`
  ),
  '',
  '## Feature support seen by each profile',
  '',
  '| profile | text-wrap | dvh | :has() | Segmenter | getUserMedia | MediaRecorder | mp4 record | share |',
  '|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => {
    const f = r.features || {};
    const y = (v) => (v ? 'yes' : 'no');
    return `| ${r.id} | ${y(f.textWrapBalance)} | ${y(f.dvh)} | ${y(f.has)} | ${y(f.segmenter)} | ${y(f.mediaDevices)} | ${y(f.mediaRecorder)} | ${y(f.mp4Record)} | ${y(f.share)} |`;
  }),
  '',
  'Screenshots: `docs/screenshots/device-versions/`.',
];
const file = path.join(REPORTS, `device-version-matrix-${stamp}.md`);
writeFileSync(file, lines.join('\n'), 'utf-8');
console.log(`\nreport: ${file}`);

const bad = rows.filter((r) => r.issues.length);
console.log(bad.length ? `\n${bad.length} profile(s) with issues` : '\nall profiles clean');
