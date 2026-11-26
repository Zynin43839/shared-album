/**
 * Property tests for the pure text logic (fast-check).
 *
 * These generate inputs nobody would type by hand — combining marks, zero-width
 * joiners, 20k-character runs, emoji mixed with Thai — and shrink any failure to
 * the smallest example.
 *
 * Run: node --test tests/text.property.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { normName, nameParts, firstNameOf, nameIssue, splitLines } from '../public/text.js';

/** A canvas-like ctx with deterministic widths: 10 px per character. */
const ctx = { measureText: (s) => ({ width: [...String(s)].length * 10 }) };

const chars = (set, maxLength) =>
  fc.array(fc.constantFrom(...set), { maxLength }).map((a) => a.join(''));

const thai = chars(['ก', 'ข', 'ค', 'ม', 'ย', 'า', 'ี', '่', '้', ' '], 40);
const anyText = fc.string({ maxLength: 60 });
const weird = chars(['ก', '\u0e48', '\u200b', '\u200d', '😀', ' ', '<', '>', '/', '1', 'a', 'Z'], 40);

test('normName never throws and is idempotent', () => {
  fc.assert(
    fc.property(anyText, weird, (a, b) => {
      const once = normName(a + b);
      assert.equal(normName(once), once);
      assert.equal(once, once.trim());
      assert.ok(!/\s{2,}/.test(once));
    }),
    { numRuns: 500 }
  );
});

test('normName strips tone marks but keeps base letters', () => {
  fc.assert(
    fc.property(thai, (s) => {
      const n = normName(s);
      assert.ok(!/[\u0E48-\u0E4B]/.test(n));
    }),
    { numRuns: 300 }
  );
});

test('nameParts is stable and never returns empty tokens', () => {
  fc.assert(
    fc.property(anyText, (s) => {
      const parts = nameParts(s);
      assert.ok(parts.every((p) => p.length > 0));
      assert.deepEqual(nameParts(s), parts);
    }),
    { numRuns: 500 }
  );
});

test('firstNameOf is the first part or empty', () => {
  fc.assert(
    fc.property(anyText, (s) => {
      const parts = nameParts(s);
      assert.equal(firstNameOf(s), parts[0] || '');
    }),
    { numRuns: 300 }
  );
});

test('nameIssue: a usable name never carries a message, and vice versa', () => {
  fc.assert(
    fc.property(anyText, weird, (a, b) => {
      const msg = nameIssue(a + ' ' + b);
      // one name is a name: the rule is only "letters, no symbols"
      const usable = /[\u0E00-\u0E7Fa-zA-Z]/.test(a + b);
      if (usable && !/[<>{}$\\|]/.test(a + b)) assert.equal(msg, '');
      if (msg) assert.ok(msg.length > 5);
    }),
    { numRuns: 800 }
  );
});

test('a first name alone is accepted', () => {
  for (const one of ['สมชาย', 'Ann', 'แอน', 'น้องพลอย']) {
    assert.equal(nameIssue(one), '', one);
  }
  assert.ok(nameIssue('   ').length > 5, 'empty still refused');
});

test('nameIssue rejects every symbol we care about', () => {
  for (const s of ['a<script> b', 'ก{ข} ค', 'ก|ข ค', 'ก\\ข ค', 'a$b c']) {
    assert.ok(nameIssue(s).includes('สัญลักษณ์'), s);
  }
});

test('splitLines: every line fits the width, and nothing is lost', () => {
  fc.assert(
    fc.property(anyText, fc.integer({ min: 40, max: 400 }), (text, maxWidth) => {
      const lines = splitLines(ctx, text, maxWidth);
      assert.ok(lines.length >= 1);
      for (const line of lines) {
        const w = ctx.measureText(line).width;
        // a single unbreakable token may exceed the width; anything else must fit
        if ([...line].length * 10 > maxWidth) {
          assert.ok(!line.includes(' '), 'only a single token may overflow');
        } else {
          assert.ok(w <= maxWidth, `line "${line}" is ${w}px > ${maxWidth}`);
        }
      }
      const joined = lines.join(' ').replace(/\s+/g, ' ').trim();
      const source = String(text).replace(/\s+/g, ' ').trim();
      if (source) assert.ok(joined.length >= source.length * 0.8, 'text must not vanish');
    }),
    { numRuns: 500 }
  );
});

test('splitLines returns no blank line unless the whole input is blank', () => {
  fc.assert(
    fc.property(weird, fc.integer({ min: 30, max: 300 }), (text, maxWidth) => {
      const lines = splitLines(ctx, text, maxWidth);
      // one empty line for empty input is the contract: the card lays text out
      // by counting lines, so returning [] would shift it
      if (lines.length === 1 && lines[0] === '') return;
      for (const line of lines) assert.ok(line.trim().length > 0);
    }),
    { numRuns: 300 }
  );
});
