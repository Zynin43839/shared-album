/**
 * Guest names.
 *
 * The album sorts and groups by the name a guest types, so the name has to be
 * usable: letters, one space between words, tone marks forgiven. The rules live
 * here because both the name gate on the shoot tab and the album's grouping
 * need the same answer to "is this the same person?".
 */

export const NAME_PREFIX = /^(นาย|นาง|นางสาว|นางสาว|น\.ส\.|ด\.ช\.|ด\.ญ\.|คุณ|พี่|น้อง|ป้า|ลุง|ตา|ยาย)\s*/i;

export function normName(s) {
  return String(s || '')
    .replace(/[\u0E48-\u0E4B]/g, '') // tone marks people forget on a phone keyboard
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

/** '' when the name is usable, otherwise the line shown under the field */
export function nameIssue(v) {
  const raw = String(v).trim();
  if (!raw) return 'ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย';
  // a name is letters and spaces: tags, braces and slashes are never a name, and
  // a name made only of digits is a typo the guest wants to know about
  if (/[<>{}$\\|]/.test(raw)) return 'ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น';
  if (!/[\u0E00-\u0E7Fa-zA-Z]/.test(raw)) return 'ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน';
  // one name is a name: many guests give a nickname only, and demanding a
  // surname sent them looking for a word they do not use
  return '';
}

/** "ชื่อ นามสกุล" -> "ชื่อ น." -> "ชื่อ น. 2" …; the first label nobody uses */
export function uniqueLabel(full, taken) {
  const parts = nameParts(full);
  const first = parts[0] || '';
  const surname = parts.slice(1).join(' ');
  const base = [first, surname].filter(Boolean).join(' ');
  const candidates = [];
  if (surname) candidates.push(`${first} ${surname[0]}.`);
  candidates.push(`${base} 2`);
  candidates.push(`${first} 2`);
  for (const c of candidates) {
    if (!taken.has(normName(c))) return c;
  }
  return `${first} ${Date.now() % 97}`;
}
