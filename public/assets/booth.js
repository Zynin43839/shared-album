/* Photo-booth landing: theme + film pickers, a four-shot countdown, and a
   downloadable strip drawn on a canvas. No camera, no network: the frames are
   the demo's own artwork, so the page works as a landing mock-up. */
(() => {
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const frames = [...document.querySelectorAll('#frames figure')];
  const photos = [1, 2, 3, 4].map((i) => `/art/demo/album/photo-${i}.jpg`);
  const THEMES = { origami: 'ORIGAMI', pastel: 'PASTEL', midnight: 'MIDNIGHT', mono: 'MONO' };
  const FILMS = { none: 'NONE', warm: 'WARM', cool: 'COOL', film: 'FILM', bw: 'BW' };
  const FILTERS = {
    none: 'none',
    warm: 'sepia(0.24) saturate(1.12) brightness(1.02)',
    cool: 'hue-rotate(-12deg) saturate(1.06) brightness(1.02)',
    film: 'contrast(1.14) saturate(0.92) sepia(0.08)',
    bw: 'grayscale(1) contrast(1.08)',
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let theme = root.dataset.booth || 'origami';
  let film = root.dataset.film || 'none';
  let busy = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function paint() {
    root.dataset.booth = theme;
    root.dataset.film = film;
    const t = $('#stripTheme');
    const f = $('#stripFilm');
    if (t) t.textContent = THEMES[theme] || theme;
    if (f) f.textContent = FILMS[film] || film;
    // the album opens in the same palette the visitor just picked here
    try {
      sessionStorage.setItem('albumTheme', theme);
    } catch {
      /* private mode: the album falls back to its own theme */
    }
  }

  function group(attr, setter) {
    document.querySelectorAll(`[${attr}]`).forEach((btn) => {
      btn.addEventListener('click', () => {
        if (busy) return;
        btn.parentElement.querySelectorAll(`[${attr}]`).forEach((b) =>
          b.setAttribute('aria-checked', String(b === btn))
        );
        setter(btn.getAttribute(attr));
        paint();
        resetStrip();
      });
    });
  }

  group('data-theme-set', (v) => { theme = v; });
  group('data-film-set', (v) => { film = v; });

  function resetStrip() {
    frames.forEach((fig) => {
      fig.classList.remove('filled');
      const img = fig.querySelector('img');
      img.removeAttribute('src');
    });
    const strip = $('#strip');
    strip.classList.remove('out');
    $('#after').hidden = true;
    $('#hint').textContent = 'กดปุ่มเพื่อเริ่มนับถอยหลัง';
  }

  async function shoot() {
    if (busy) return;
    busy = true;
    const btn = $('#shutter');
    const led = $('#led');
    const flash = $('#flash');
    const wash = document.createElement('div');
    wash.className = 'flashwash';
    $('.strip-wrap').appendChild(wash);
    const count = document.createElement('div');
    count.className = 'count';
    count.setAttribute('aria-hidden', 'true');
    $('.strip-wrap').appendChild(count);

    btn.disabled = true;
    led.classList.add('on');
    resetStrip();
    $('#hint').textContent = 'นับถอยหลัง…';

    if (!reduced) {
      for (const n of ['3', '2', '1']) {
        count.textContent = n;
        count.classList.add('show');
        await sleep(620);
      }
      count.classList.remove('show');
      count.remove();
    }

    flash.classList.add('fire');
    wash.classList.add('fire');
    await sleep(reduced ? 60 : 320);
    flash.classList.remove('fire');
    wash.classList.remove('fire');

    for (let i = 0; i < frames.length; i++) {
      const img = frames[i].querySelector('img');
      img.src = photos[i];
      await img.decode().catch(() => {});
      frames[i].classList.add('filled');
      $('#hint').textContent = `ช็อต ${i + 1} / ${frames.length}`;
      await sleep(reduced ? 120 : 430);
    }

    $('#strip').classList.add('out');
    await sleep(reduced ? 0 : 700);
    led.classList.remove('on');
    wash.remove();
    $('#after').hidden = false;
    $('#hint').textContent = 'เสร็จแล้ว — ดาวน์โหลดสตริปหรือเข้าอัลบั้ม';
    btn.disabled = false;
    btn.querySelector('.shutter-label').textContent = 'ถ่ายใหม่';
    busy = false;
  }

  async function download() {
    const btn = $('#download');
    btn.disabled = true;
    btn.textContent = 'กำลังสร้างไฟล์…';
    try {
      await (document.fonts && document.fonts.ready);
      const S = 560;
      const pad = 20;
      const head = 58;
      const foot = 44;
      const gap = 12;
      const W = S + pad * 2;
      const H = pad + head + S * 4 + gap * 3 + foot + pad;
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const ctx = cv.getContext('2d');

      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#22302a';
      ctx.font = '600 26px "Booth Serif", Georgia, serif';
      ctx.textBaseline = 'top';
      ctx.fillText($('#stripNames').textContent, pad, pad);
      ctx.font = '400 16px "Booth Sans", system-ui, sans-serif';
      ctx.fillStyle = '#5a6a60';
      ctx.textAlign = 'right';
      ctx.fillText($('#stripDate').textContent, W - pad, pad + 6);
      ctx.textAlign = 'left';

      const imgs = await Promise.all(
        photos.map(
          (src) =>
            new Promise((res, rej) => {
              const im = new Image();
              im.crossOrigin = 'anonymous';
              im.onload = () => res(im);
              im.onerror = rej;
              im.src = src;
            })
        )
      );

      ctx.filter = FILTERS[film] || 'none';
      imgs.forEach((im, i) => {
        const y = pad + head + i * (S + gap);
        const ratio = Math.max(S / im.width, S / im.height);
        const dw = im.width * ratio;
        const dh = im.height * ratio;
        ctx.drawImage(im, pad + (S - dw) / 2, y + (S - dh) / 2, dw, dh);
      });
      ctx.filter = 'none';

      ctx.fillStyle = '#5a6a60';
      ctx.font = '400 15px "Booth Sans", system-ui, sans-serif';
      ctx.fillText(THEMES[theme] || theme, pad, H - pad - 22);
      ctx.textAlign = 'right';
      ctx.fillText(FILMS[film] || film, W - pad, H - pad - 22);

      const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
      if (!blob) throw new Error('no blob');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shared-album-strip-${theme}-${film}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      $('#hint').textContent = 'สร้างไฟล์ไม่สำเร็จ ลองอีกครั้ง';
    } finally {
      btn.disabled = false;
      btn.textContent = 'ดาวน์โหลดสตริป';
    }
  }

  $('#shutter')?.addEventListener('click', shoot);
  $('#download')?.addEventListener('click', download);
  paint();
})();
