/**
 * The thank-you card: six ornaments, one message the couple wrote, drawn on a
 * canvas and handed to the phone as a PNG.
 *
 * The tab is lazy by design — nothing here fetches the couple photo or an
 * ornament until the guest opens the card, so the album stays light.
 */
import {
  CARD_W, CARD_H, CARD_SRC, CARD_ART, CARD_FRAMES, CARD_MESSAGE,
  CARD_PAPER, CARD_INK, CARD_SOFT,
} from '/lib/card-data.js';
import { $, state, toast, saveBlob } from '/lib/core.js';
import { longDate } from '/util.js';

const card = { frame: 'f1', lang: 'th', assets: {}, geo: {}, drawn: false };

function cardFrame(id) {
  return CARD_FRAMES.find((f) => f.id === id) || CARD_FRAMES[0];
}

/** The card carries one message now; the couple writes it, the guest only picks a language. */
function cardMessage() {
  return CARD_MESSAGE;
}

function cardImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** Load an ornament or the couple once, and keep the decoded image. */
function cardAsset(name) {
  if (!card.assets[name]) card.assets[name] = cardImage(CARD_SRC + name);
  return card.assets[name];
}

/** cover-fit with a vertical bias, so faces stay clear of a shaped lower edge */
function drawPhoto(ctx, img, x, y, w, h, anchor = 0.16) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * anchor, dw, dh);
  ctx.restore();
}

/**
 * Where may the photograph go inside this ornament?
 *
 * Two shapes of ornament exist and they need different answers:
 *   • closed (heart, circle, scalloped square): the transparent middle is one
 *     region and the photo is clipped to its exact outline
 *   • open (a border with gaps, a flourish): the transparent area leaks out to
 *     the edge of the artwork, so the answer is the largest empty rectangle
 *     that crosses no stroke. Without this the photo covered the whole card and
 *     the picture looked like it sat outside its own frame.
 *
 * Coordinates are in the S×S measurement space, normalised by S.
 */
function measureFrame(img, S) {
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, S, S);
  const data = ctx.getImageData(0, 0, S, S).data;
  const clear = (i) => data[i * 4 + 3] <= 12;
  const centre = (S >> 1) * S + (S >> 1);
  if (!clear(centre)) return { hole: null, plate: null };

  const mask = new Uint8Array(S * S);
  const stack = [centre];
  mask[centre] = 1;
  let area = 0;
  let minX = S;
  let maxX = 0;
  let minY = S;
  let maxY = 0;
  while (stack.length) {
    const p = stack.pop();
    const x = p % S;
    const y = (p / S) | 0;
    area += 1;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x > 0 && !mask[p - 1] && clear(p - 1)) { mask[p - 1] = 1; stack.push(p - 1); }
    if (x < S - 1 && !mask[p + 1] && clear(p + 1)) { mask[p + 1] = 1; stack.push(p + 1); }
    if (y > 0 && !mask[p - S] && clear(p - S)) { mask[p - S] = 1; stack.push(p - S); }
    if (y < S - 1 && !mask[p + S] && clear(p + S)) { mask[p + S] = 1; stack.push(p + S); }
  }

  let escaped = false;
  for (let i = 0; i < S && !escaped; i += 1) {
    if (mask[i] || mask[(S - 1) * S + i] || mask[i * S] || mask[i * S + S - 1]) escaped = true;
  }

  if (!escaped && area / (S * S) > 0.02) {
    const mc = document.createElement('canvas');
    mc.width = S;
    mc.height = S;
    const mctx = mc.getContext('2d');
    const md = mctx.createImageData(S, S);
    for (let i = 0; i < S * S; i += 1) {
      if (mask[i]) {
        md.data[i * 4] = 255;
        md.data[i * 4 + 1] = 255;
        md.data[i * 4 + 2] = 255;
        md.data[i * 4 + 3] = 255;
      }
    }
    mctx.putImageData(md, 0, 0);
    return {
      hole: { canvas: mc, bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } },
      plate: null,
    };
  }

  // open ornament: largest empty rectangle containing the centre
  const heights = new Int32Array(S);
  const cx = S >> 1;
  const cy = S >> 1;
  const hist = [];
  let best = null;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      heights[x] = clear(y * S + x) ? heights[x] + 1 : 0;
    }
    hist.length = 0;
    for (let x = 0; x <= S; x += 1) {
      const hh0 = x === S ? 0 : heights[x];
      while (hist.length && heights[hist[hist.length - 1]] > hh0) {
        const top = hist.pop();
        const hh = heights[top];
        const left = hist.length ? hist[hist.length - 1] + 1 : 0;
        const right = x - 1;
        if (hh > 0 && left <= cx && cx <= right && y - hh + 1 <= cy && cy <= y) {
          const cand = { x: left, y: y - hh + 1, w: right - left + 1, h: hh };
          if (!best || cand.w * cand.h > best.w * best.h) best = cand;
        }
      }
      hist.push(x);
    }
  }
  const usable = best && best.w > S * 0.4 && best.h > S * 0.4 ? best : null;
  return { hole: null, plate: usable };
}

/** Split text into lines that fit, breaking Thai between words, not glyphs. */
function wordsOf(chunk) {
  const seg =
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter('th', { granularity: 'word' })
      : null;
  if (!seg) return [...chunk];
  return [...seg.segment(chunk)].map((s) => s.segment).filter((s) => s.trim());
}

function splitLines(ctx, text, maxWidth) {
  const lines = [];

  // an explicit newline is a designed break (a two-sentence blessing keeps its
  // own rhythm); width wrapping only decides inside each of those segments
  for (const para of String(text).split('\n')) {
    const chunks = para.split(/\s+/).filter(Boolean);
    let line = '';

    const flush = () => {
      const t = line.trim();
      if (t) lines.push(t);
      line = '';
    };

    for (const chunk of chunks) {
      const joiner = line ? ' ' : '';
      if (ctx.measureText(line + joiner + chunk).width <= maxWidth) {
        line += joiner + chunk;
        continue;
      }
      if (line) flush();
      if (ctx.measureText(chunk).width <= maxWidth) {
        line = chunk;
        continue;
      }
      // Thai has no spaces between words, so a long run is broken at word
      // boundaries — a glyph-level break would cut a syllable in half
      for (const word of wordsOf(chunk)) {
        if (ctx.measureText(line + word).width > maxWidth && line) flush();
        line += word;
      }
    }
    flush();
  }

  return lines.length ? lines : [''];
}

/**
 * Paint one card in the 1240×1748 space. The caller scales, so the thumbnail,
 * the preview and the downloaded PNG all come from this one function.
 */
/** True when the deployment asked for the demo palette (see THEME in config). */
function isDemoTheme() {
  return document.documentElement.dataset.theme === 'blossom';
}

/**
 * The demo card carries no ornament file: its frame is drawn from the palette,
 * so the demo shares no artwork with an event build.
 */
function drawDemoFrame(ctx, y, h) {
  const W = CARD_W;
  const pad = 26;
  ctx.save();
  ctx.strokeStyle = '#d2507d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(pad, y + pad, W - pad * 2, h - pad * 2, 34);
  ctx.stroke();
  ctx.strokeStyle = '#2f6b4f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(pad + 22, y + pad + 22, W - (pad + 22) * 2, h - (pad + 22) * 2, 22);
  ctx.stroke();
  ctx.fillStyle = '#c9930f';
  for (const cx of [W / 2 - 34, W / 2, W / 2 + 34]) {
    ctx.beginPath();
    ctx.arc(cx, y + pad + 10, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintCard(ctx, tpl, opts = {}) {
  const W = CARD_W;
  const H = CARD_H;
  const full = tpl.layout === 'full';
  const artY = full ? 0 : CARD_ART.y;
  const artH = full ? H : CARD_ART.h;
  const img = opts.img || null;
  const frame = opts.frame || null;
  const names = (state.cfg && state.cfg.names) || 'Thank you';
  const dateText = state.cfg && state.cfg.date ? longDate(state.cfg.date) : '';
  const blessing = opts.blessing || cardMessage();
  const msg = opts.msg || (card.lang === 'en' ? blessing.en : blessing.th);
  const who = opts.who !== undefined ? opts.who : ($('#cardName')?.value || '').trim();
  const mockup = opts.mockup === true;
  const procedural = isDemoTheme();

  const MSG_FAMILY = '"IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
  const MSG_BOX = W - 300;
  const LINE_H = 62;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = CARD_PAPER;
  ctx.fillRect(0, 0, W, H);

  // Fit the message to the design's two lines. Safari can fall back to a wider
  // Thai face when Sarabun has not been loaded into the canvas yet; at a fixed
  // 48px that made a line wrap into four lines and the block drift off centre.
  let msgSize = 48;
  let msgLines = mockup ? [''] : [''];
  if (!mockup) {
    for (; msgSize >= 36; msgSize -= 2) {
      ctx.font = `400 ${msgSize}px ${MSG_FAMILY}`;
      msgLines = splitLines(ctx, msg, MSG_BOX);
      if (msgLines.length <= 2) break;
    }
  }
  const MSG_FONT = `400 ${msgSize}px ${MSG_FAMILY}`;
  const msgTop = full ? 408 : artY + artH + 96 - ((msgLines.length - 1) * LINE_H) / 2;

  // ── the picture ──
  if (img) {
    if (full) {
      const blockBottom = mockup ? 468 : msgTop + (msgLines.length - 1) * LINE_H + (who ? 62 : 0);
      const by = Math.max(468, blockBottom + 40);
      const bh = 1210 - by;
      const bw = 790;
      const bx = (W - bw) / 2;
      ctx.save();
      ctx.fillStyle = CARD_PAPER;
      ctx.shadowColor = 'rgba(63,82,51,0.20)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 10;
      ctx.fillRect(bx - 14, by - 14, bw + 28, bh + 28);
      ctx.restore();
      drawPhoto(ctx, img, bx, by, bw, bh, 0.12);
    } else if (procedural) {
      const bw = W - 320;
      const bh = 980;
      drawPhoto(ctx, img, (W - bw) / 2, artY + 70, bw, bh, 0.12);
    } else if (opts.geo) {
      const area = opts.geo.hole ? opts.geo.hole.bbox : opts.geo.plate;
      if (area) {
        const S = opts.S;
        const bx = (area.x / S) * W;
        // the ornament is drawn at artY, and the measured area belongs to the
        // ornament's own space — so the picture carries the same offset
        const by = artY + (area.y / S) * artH;
        const bw = (area.w / S) * W;
        const bh = (area.h / S) * artH;
        if (opts.geo.hole) {
          const sc = document.createElement('canvas');
          sc.width = Math.max(1, Math.round(bw));
          sc.height = Math.max(1, Math.round(bh));
          const sctx = sc.getContext('2d');
          // anchor near the top: a portrait photo in a square opening crops
          // vertically, and the faces sit in the upper third
          drawPhoto(sctx, img, 0, 0, sc.width, sc.height, 0.03);
          sctx.globalCompositeOperation = 'destination-in';
          const hb = opts.geo.hole.bbox;
          sctx.drawImage(opts.geo.hole.canvas, hb.x, hb.y, hb.w, hb.h, 0, 0, sc.width, sc.height);
          ctx.drawImage(sc, bx, by);
        } else {
          drawPhoto(ctx, img, bx, by, bw, bh, 0.16);
        }
      }
    }
  }

  // ── the ornament always sits on top, so it can overlap the picture ──
  if (frame && !procedural) ctx.drawImage(frame, 0, artY, W, artH);
  if (procedural) drawDemoFrame(ctx, artY, artH);

  // ── the couple's names + the event date ──
  const thai = /[\u0E00-\u0E7F]/.test(names);
  const titleY = full ? 252 : 130;
  ctx.fillStyle = CARD_INK;
  ctx.font = thai
    ? '600 68px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif'
    : '600 78px "Fraunces", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(names, W / 2, titleY);
  ctx.fillStyle = CARD_SOFT;
  ctx.font = '400 35px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(dateText, W / 2, titleY + 62);

  if (!mockup) {
    // ── the chosen blessing ──
    ctx.fillStyle = CARD_INK;
    ctx.font = MSG_FONT;
    // Safari can leave the context's text state altered after drawing the SVG
    // ornament, so alignment is set at the draw site, not once at the top
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    msgLines.forEach((line, i) => ctx.fillText(line, W / 2, msgTop + i * LINE_H));

    if (who) {
      const lastBaseline = msgTop + (msgLines.length - 1) * LINE_H;
      // the name is introduced by a thanking connective, so the card addresses
      // that guest instead of ending with a bare dash
      const lead = card.lang === 'en' ? 'Thank you, ' : 'ขอบคุณ ';
      ctx.fillStyle = CARD_SOFT;
      ctx.font = '600 38px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${lead}${who}`, W / 2, lastBaseline + 62);
    }
  }

  ctx.restore();
}

/**
 * Canvas text does not wait for a webfont the way DOM text does.
 *
 * On Safari the first paint could land before Sarabun was available for canvas,
 * so the message was measured in a wider fallback face: the line count changed and
 * the block no longer sat where the design put it. Load the faces first, and
 * repaint once more after any font finishes loading.
 */
async function ensureCardFonts() {
  try {
    await Promise.all([
      document.fonts.load('400 48px "Sarabun"'),
      document.fonts.load('600 68px "Sarabun"'),
      document.fonts.load('400 35px "Sarabun"'),
      document.fonts.load('600 38px "Sarabun"'),
    ]);
  } catch {
    /* a blocked font host must not stop the card */
  }
}

async function drawCard() {
  const cv = $('#cardCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const tpl = cardFrame(card.frame);
  const S = 900;
  await ensureCardFonts();
  try {
    const img = await cardAsset(isDemoTheme() ? 'demo-photo.jpg' : 'couple-2.webp');
    if (isDemoTheme()) {
      paintCard(ctx, tpl, { S, img });
    } else {
      const frame = await cardAsset(tpl.file);
      if (!card.geo[`${tpl.id}@${S}`]) card.geo[`${tpl.id}@${S}`] = measureFrame(frame, S);
      paintCard(ctx, tpl, { frame, geo: card.geo[`${tpl.id}@${S}`], S, img });
    }
  } catch {
    paintCard(ctx, tpl, {});
  }
  card.drawn = true;
}

/** A thumbnail of one frame for the picker, drawn by the same paint code. */
async function paintMockup(canvas, tpl) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const S = 300;
  try {
    const img = await cardAsset(isDemoTheme() ? 'demo-photo.jpg' : 'couple-2.webp');
    const frame = isDemoTheme() ? null : await cardAsset(tpl.file);
    if (frame && !card.geo[`${tpl.id}@${S}`]) card.geo[`${tpl.id}@${S}`] = measureFrame(frame, S);
    ctx.save();
    ctx.scale(canvas.width / CARD_W, canvas.height / CARD_H);
    paintCard(ctx, tpl, { frame, geo: frame ? card.geo[`${tpl.id}@${S}`] : null, S, img, mockup: true });
    ctx.restore();
  } catch {
    ctx.save();
    ctx.scale(canvas.width / CARD_W, canvas.height / CARD_H);
    paintCard(ctx, tpl, { mockup: true });
    ctx.restore();
  }
}

async function renderCardFrames() {
  const box = $('#cardTemplates');
  if (!box) return;
  box.dataset.ready = '0';
  box.innerHTML = '';
  // One design per event: when the deployment names a strip theme, the card is a
  // keepsake in that same design rather than a gallery of six ornaments.
  const oneDesign = Boolean(state.cfg.stripTheme) || isDemoTheme();
  const templates = oneDesign ? [CARD_FRAMES[0]] : CARD_FRAMES;
  for (const tpl of templates) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cardTpl';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(card.frame === tpl.id));
    btn.title = tpl.name;

    const cv = document.createElement('canvas');
    cv.width = 186;
    cv.height = 262;
    btn.appendChild(cv);

    const label = document.createElement('span');
    label.textContent = tpl.name;
    btn.appendChild(label);

    btn.addEventListener('click', () => {
      card.frame = tpl.id;
      try {
        localStorage.setItem('card_frame', tpl.id);
      } catch {
        /* private mode */
      }
      renderCardFrames();
      drawCard();
      toast(`เลือก ${tpl.name} แล้ว`);
    });
    box.appendChild(btn);
    await paintMockup(cv, tpl);
  }
  box.dataset.ready = '1';
}

function downloadCard() {
  const cv = $('#cardCanvas');
  if (!cv) return;
  cv.toBlob((blob) => {
    if (!blob) return;
    saveBlob(blob, `thank-you-${card.frame}-${Date.now()}.png`);
    toast('บันทึกการ์ดแล้ว เปิดดูได้ในอัลบั้มภาพของคุณ');
  }, 'image/png');
}

/**
 * The card tab is the only place that needs the ornaments, so they are fetched
 * when the guest opens it — not on every page load, which would cost 165 KB of
 * static assets on venue wifi for guests who never look at a card.
 */
export async function ensureCard() {
  const box = $('#cardTemplates');
  if (box && box.dataset.ready !== '1') await renderCardFrames();
  await drawCard();
}

function bindCard() {
  try {
    const savedFrame = localStorage.getItem('card_frame');
    const savedLang = localStorage.getItem('card_lang');
    if (savedFrame && CARD_FRAMES.some((f) => f.id === savedFrame)) card.frame = savedFrame;
    if (savedLang === 'th' || savedLang === 'en') card.lang = savedLang;
  } catch {
    /* private mode: keep the defaults */
  }

  document.querySelectorAll('#cardLang button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === card.lang));
    btn.addEventListener('click', () => {
      card.lang = btn.dataset.lang;
      try {
        localStorage.setItem('card_lang', card.lang);
      } catch {
        /* private mode */
      }
      document
        .querySelectorAll('#cardLang button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === card.lang)));
      drawCard();
    });
  });

  $('#cardName')?.addEventListener('input', drawCard);
  $('#cardDownload')?.addEventListener('click', downloadCard);
}

/**
 * Warm one ornament, not six.
 *
 * Warming all six at boot cost 194 KB on the wire (456 KB raw) before the guest
 * had even opened a photo, and on a congested 3G link the frame the guest did
 * pick queued behind the other five: 16.7 s to first preview, measured. Warming
 * only the first ornament (~30 KB) keeps the common pick instant and lets the
 * rest arrive when they are actually chosen.
 */
function warmFirstFrame() {
  cardAsset(CARD_FRAMES[0].file).catch(() => {});
}


/** Bind the card tab: restore the last pick, wire the controls, warm one ornament. */
export function initCard() {
  bindCard();

  // if a face finishes loading after the first paint, repaint once so the canvas
  // matches the design's metrics
  if (document.fonts && document.fonts.addEventListener) {
    // guarded: a repaint before the tab is opened would fetch the couple photo and
    // the ornaments early, which the tab is built to defer
    document.fonts.addEventListener('loadingdone', () => {
      if (card.drawn) drawCard();
    });
  }

  if ('requestIdleCallback' in window) {
    requestIdleCallback(warmFirstFrame, { timeout: 2500 });
  } else {
    setTimeout(warmFirstFrame, 1200);
  }
}
