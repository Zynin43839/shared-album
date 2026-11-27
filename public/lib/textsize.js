/**
 * Text-size control (the A− / A / A+ buttons on the cover).
 *
 * Sizes are rem-based, so one number on the root moves the whole page. The choice
 * is remembered per device; a failed localStorage read (private mode) leaves the
 * default untouched instead of throwing.
 */
const STEPS = [0.9, 1, 1.12, 1.25];
const KEY = 'font_step';
const $ = (s) => document.querySelector(s);

let step = 1;

export function applyFontStep(save = true) {
  if (save) {
    try {
      localStorage.setItem(KEY, String(step));
    } catch {
      /* private mode */
    }
  }
  const scale = STEPS[step] ?? 1;
  document.documentElement.style.fontSize = scale === 1 ? '' : `${(16 * scale).toFixed(2)}px`;
  const down = $('#fontDown');
  const up = $('#fontUp');
  if (down) down.disabled = step <= 0;
  if (up) up.disabled = step >= STEPS.length - 1;
}

export function initTextSize() {
  try {
    const raw = localStorage.getItem(KEY);
    // Number(null) is 0, which once made the smallest step the default
    const saved = raw === null ? NaN : Number(raw);
    if (Number.isInteger(saved) && saved >= 0 && saved < STEPS.length) step = saved;
  } catch {
    /* private mode */
  }
  applyFontStep(false);

  $('#fontDown')?.addEventListener('click', () => {
    if (step > 0) {
      step -= 1;
      applyFontStep();
    }
  });
  $('#fontUp')?.addEventListener('click', () => {
    if (step < STEPS.length - 1) {
      step += 1;
      applyFontStep();
    }
  });
  $('#fontReset')?.addEventListener('click', () => {
    step = 1;
    applyFontStep();
  });
}
