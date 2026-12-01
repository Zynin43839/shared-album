/* Progressive enhancement only: the page works with this file blocked.
   Two jobs: copy the demo code, and fill the year. */
(() => {
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const value = btn.getAttribute('data-copy') || '';
      const ok = btn.getAttribute('data-copied') || 'Copied';
      const bad = btn.getAttribute('data-failed') || 'Copy failed';
      const original = btn.textContent;
      try {
        await navigator.clipboard.writeText(value);
        btn.textContent = ok;
      } catch {
        btn.textContent = bad;
      }
      setTimeout(() => {
        btn.textContent = original;
      }, 2200);
    });
  });
})();
