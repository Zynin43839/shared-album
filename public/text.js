/**
 * Pure text logic, kept out of app.js so it can be property-tested in node.
 *
 * Nothing here touches the DOM: every function takes strings (and, for line
 * wrapping, a canvas-like ctx with measureText) and returns values.
 */

const NAME_PREFIX = /^(นาย|นาง|นางสาว|นางสาว|น\.ส\.|ด\.ช\.|ด\.ญ\.|คุณ|พี่|น้อง|ป้า|ลุง|ตา|ยาย)\s*/i;

/** Tone marks people forget on a phone keyboard; spaces collapsed. */
export function normName(s) {
  return String(s || '')
    .replace(/[\u0E48-\u0E4B]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function nameParts(v) {
  const clean = normName(v).replace(NAME_PREFIX, '');
  return clean ? clean.split(' ').filter(Boolean) : [];
}

export function firstNameOf(v) {
  return nameParts(v)[0] || '';
}

/** '' when the name is usable, otherwise the line shown under the field. */
export function nameIssue(v) {
  const raw = String(v).trim();
  if (!raw) return 'ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย';
  if (/[<>{}$\\|]/.test(raw)) return 'ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น';
  if (!/[\u0E00-\u0E7Fa-zA-Z]/.test(raw)) return 'ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน';
  return '';
}

/** Thai has no spaces between words: break inside a run at word boundaries. */
export function wordsOf(chunk) {
  const seg =
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter('th', { granularity: 'word' })
      : null;
  if (!seg) return [...chunk];
  return [...seg.segment(chunk)].map((s) => s.segment).filter((s) => s.trim());
}

/**
 * Split text into lines that fit maxWidth. Every returned line must measure
 * within maxWidth (that is the invariant the property test asserts).
 */
export function splitLines(ctx, text, maxWidth) {
  const chunks = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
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
    for (const word of wordsOf(chunk)) {
      if (ctx.measureText(line + word).width > maxWidth && line) flush();
      line += word;
    }
  }
  flush();
  return lines.length ? lines : [''];
}
