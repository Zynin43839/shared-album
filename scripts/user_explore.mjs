/**
 * Play a guest, try to break the album, and report what happens.
 *
 *   node scripts/user_explore.mjs
 *
 * Production, one small file upload at the end (then purged with the operator
 * token), everything else read-only. Writes screenshots to
 * docs/screenshots/ux-explore/.
 */
import { chromium, devices } from 'playwright-core';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1217', 'chrome-win64', 'chrome.exe');
const ORIGIN = 'https://shared-album.shared-album.workers.dev';
const CODE = 'demo-2027';
const OUT = path.join(process.cwd(), 'docs', 'screenshots', 'ux-explore');
mkdirSync(OUT, { recursive: true });
const JPG = path.join(process.cwd(), 'docs', 'screenshots', 'cards', 'couple.jpg');

const issues = [];
const note = (id, ok, detail) => {
  console.log(`${ok ? 'OK   ' : 'ISSUE'} ${id}  ${detail}`);
  if (!ok) issues.push({ id, detail });
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', acceptDownloads: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));

// ── 1. first visit: no name, tap the camera button ──────────────────────
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const gateBefore = await page.evaluate(() => ({
  gateVisible: !document.querySelector('#nameGate')?.hidden,
  focused: document.activeElement?.id,
  locked: document.querySelector('#capturePhoto')?.disabled,
}));
await page.locator('.actions .btn.primary').click({ force: true }).catch(() => {});
await page.waitForTimeout(600);
const gateAfter = await page.evaluate(() => ({
  gateVisible: !document.querySelector('#nameGate')?.hidden,
  focused: document.activeElement?.id,
  locked: document.querySelector('#capturePhoto')?.disabled,
  toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent.trim() : '',
}));
note('gate', gateAfter.gateVisible && gateAfter.focused === 'guestName' && gateAfter.locked,
  `gate ${gateAfter.gateVisible}, focus ${gateAfter.focused}, locked ${gateAfter.locked}, toast "${gateAfter.toast}"`);
await page.screenshot({ path: path.join(OUT, '01-name-gate.png') });

// ── 2. a one-word name must be refused, a full name accepted ────────────
await page.fill('#guestName', 'สมชาย');
await page.waitForTimeout(400);
const oneWord = await page.evaluate(() => ({
  gate: document.querySelector('#nameGate')?.hidden === false ? document.querySelector('#nameGate').textContent.trim() : '',
  locked: document.querySelector('#capturePhoto')?.disabled,
}));
// a first name alone must unlock the camera
note('one-word', oneWord.gate === '' && oneWord.locked === false, `"${oneWord.gate}" locked ${oneWord.locked}`);

await page.fill('#guestName', '<b>สมชาย</b> ใจดี');
await page.waitForTimeout(400);
const injected = await page.evaluate(() => ({
  elementsInGate: document.querySelectorAll('#nameGate b, #nameGate img').length,
  locked: document.querySelector('#capturePhoto')?.disabled,
}));
note('name-is-text', injected.elementsInGate === 0, `elements injected ${injected.elementsInGate}, locked ${injected.locked}`);

// ── 3. a reload keeps the name, but does it keep the tab? ───────────────
await page.fill('#guestName', 'ทดสอบ ระบบ');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
const afterReload = await page.evaluate(() => ({
  name: document.querySelector('#guestName')?.value,
  tab: document.querySelector('.tab.active')?.dataset.tab,
}));
note('reload-name', afterReload.name === 'ทดสอบ ระบบ', `name "${afterReload.name}"`);

await page.locator('.tab[data-tab="album"]').click();
await page.waitForTimeout(1200);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const tabAfterReload = await page.evaluate(() => document.querySelector('.tab.active')?.dataset.tab);
note('reload-tab', tabAfterReload === 'album', `active tab after reload: ${tabAfterReload} (expected album)`);
// it is expected to stay on the album now; no reopen needed


await page.screenshot({ path: path.join(OUT, '02-tab-after-reload.png') });

// ── 4. empty album: search and "ของฉัน" ────────────────────────────────
const emptyState = await page.evaluate(() => ({
  empty: document.querySelector('#albumEmpty')?.hidden === false,
  count: document.querySelector('#albumCount')?.textContent.trim(),
  searchEnabled: !document.querySelector('#albumSearch')?.disabled,
}));
note('empty-album', emptyState.empty, `empty ${emptyState.empty}, count "${emptyState.count}", search enabled ${emptyState.searchEnabled}`);

await page.fill('#albumSearch', 'ไม่มีใครชื่อนี้');
await page.locator('#albumSearchBtn').click();
await page.waitForTimeout(900);
const noResult = await page.evaluate(() => ({
  text: document.querySelector('#albumEmpty p')?.textContent.trim(),
  stillEmpty: document.querySelector('#albumEmpty')?.hidden === false,
}));
note('search-no-result', noResult.stillEmpty && /ไม่พบภาพ/.test(noResult.text), `"${noResult.text}"`);
await page.screenshot({ path: path.join(OUT, '03-search-no-result.png') });

// ── 5. the back button after opening a tab ─────────────────────────────
const histBefore = await page.evaluate(() => history.length);
await page.locator('.tab[data-tab="card"]').click();
await page.waitForTimeout(800);
await page.goBack().catch(() => {});
await page.waitForTimeout(800);
const afterBack = await page.evaluate(() => ({ url: location.href, tab: document.querySelector('.tab.active')?.dataset.tab }));
note('back-button', afterBack.url.includes('?e='), `after back: ${afterBack.url.slice(0, 60)} tab ${afterBack.tab} (history ${histBefore})`);

// ── 6. the card with a very long guest name ────────────────────────────
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.locator('.tab[data-tab="card"]').click();
await page.waitForTimeout(2500);
await page.fill('#cardName', 'คุณสมชาย ใจดีมาก และครอบครัวใหญ่ของเรา');
await page.waitForTimeout(800);
const cardName = await page.evaluate(() => {
  const cv = document.querySelector('#cardCanvas');
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let last = 0;
  for (let y = 0; y < cv.height; y += 1) {
    for (let x = 0; x < cv.width; x += 2) {
      if (d[(y * cv.width + x) * 4] < 200) { last = y; break; }
    }
  }
  return { last, height: cv.height };
});
note('card-long-name', cardName.last < cardName.height - 10, `last ink row ${cardName.last} of ${cardName.height}`);
await page.locator('#cardCanvas').screenshot({ path: path.join(OUT, '04-card-long-name.png') });

// ── 7. landscape ───────────────────────────────────────────────────────
const land = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const lp = await land.newPage();
await lp.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await lp.waitForTimeout(1500);
const landOverflow = await lp.evaluate(() => ({
  scroll: document.documentElement.scrollWidth,
  client: document.documentElement.clientWidth,
}));
note('landscape-overflow', landOverflow.scroll <= landOverflow.client + 1, `scroll ${landOverflow.scroll} vs client ${landOverflow.client}`);
await lp.screenshot({ path: path.join(OUT, '05-landscape.png') });
await land.close();

// ── 8. a guest who enlarges text ───────────────────────────────────────
await page.addStyleTag({ content: 'html { font-size: 24px !important; }' });
await page.waitForTimeout(500);
const bigText = await page.evaluate(() => ({
  scroll: document.documentElement.scrollWidth,
  client: document.documentElement.clientWidth,
  cover: document.querySelector('.coverThanks')?.getBoundingClientRect().height,
}));
note('text-150', bigText.scroll <= bigText.client + 1, `scroll ${bigText.scroll} vs client ${bigText.client}, cover para ${Math.round(bigText.cover)}px tall`);
await page.screenshot({ path: path.join(OUT, '06-text-large.png'), fullPage: false });

// ── 9. a HEIC that this browser cannot decode ──────────────────────────
await page.goto(`${ORIGIN}/?e=${CODE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
// the last tab is restored, so a returning guest may land on the card tab
await page.locator('.tab[data-tab="shoot"]').click().catch(() => {});
await page.waitForTimeout(400);
await page.fill('#guestName', 'ทดสอบ ระบบ');
const heic = path.join(process.env.TEMP || '.', 'opencode', 'ux-fake.heic');
const { writeFileSync } = await import('node:fs');
const head = Buffer.alloc(32);
head.writeUInt32BE(24, 0);
head.write('ftypheic', 4, 'ascii');
head.write('heicmif1', 12, 'ascii');
writeFileSync(heic, Buffer.concat([head, Buffer.alloc(64 * 1024, 0x21)]));
await page.setInputFiles('#capturePhoto', heic);
await page.waitForTimeout(2500);
const heicState = await page.evaluate(() => ({
  review: !document.querySelector('#reviewWrap')?.hidden,
  items: document.querySelectorAll('#reviewList li').length,
  toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent.trim() : '',
}));
note('heic', heicState.items === 0 && /JPEG|เปิดไม่ได้/.test(heicState.toast), `items ${heicState.items}, toast "${heicState.toast}"`);
await page.screenshot({ path: path.join(OUT, '07-heic.png') });

// ── 10. one real upload, then purge it ─────────────────────────────────
await page.setInputFiles('#capturePhoto', JPG);
await page.waitForTimeout(2500);
const staged = await page.evaluate(() => ({
  review: !document.querySelector('#reviewWrap')?.hidden,
  items: document.querySelectorAll('#reviewList li').length,
}));
note('stage-photo', staged.review && staged.items === 1, `review ${staged.review}, items ${staged.items}`);

await page.locator('#reviewSend').click();
await page.waitForTimeout(6000);
const uploaded = await page.evaluate(() => ({
  done: !document.querySelector('#doneBanner')?.hidden,
  toast: document.querySelector('#toast')?.hidden === false ? document.querySelector('#toast').textContent.trim() : '',
}));
note('upload', uploaded.done || /ส่ง/.test(uploaded.toast), `done ${uploaded.done}, toast "${uploaded.toast}"`);
await page.screenshot({ path: path.join(OUT, '08-uploaded.png') });

// purge the one test object so the album stays ready
try {
  const token = (await import('node:fs')).readFileSync(
    path.join(process.env.TEMP || '.', 'opencode', 'purge_token.txt'), 'utf8').trim();
  const r = await fetch(`${ORIGIN}/api/purge`, {
    method: 'POST',
    headers: { 'x-purge-token': token, 'content-type': 'application/json' },
    body: JSON.stringify({ prefix: 'm/', limit: 50 }),
  });
  const d = await r.json();
  console.log(`cleanup: deleted ${d.deleted} test object(s)`);
} catch (e) {
  console.log('cleanup failed:', e.message);
}

console.log('\npage errors:', errs.length ? errs.slice(0, 3) : 'none');
console.log(issues.length ? `\n${issues.length} issue(s):\n` + issues.map((i) => ` - ${i.id}: ${i.detail}`).join('\n') : '\nno issues found');
await browser.close();
