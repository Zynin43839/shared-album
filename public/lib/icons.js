/**
 * The inline SVG the app draws: photo, video, play and the wedding wreath.
 * Shared by the review strip and the album, so neither owns the other's markup.
 */
export const ICON = {
  photo:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m21 15.5-4.5-4.5L7 20.5"/></svg>',
  video:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="m15.5 11 5-3v8l-5-3"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  wreath:
    '<svg viewBox="0 0 120 120" aria-hidden="true">' +
    '<defs><path id="wleaf" d="M60 9c4.4 4.6 4.4 11.4 0 16-4.4-5.2-4.4-12 0-16z"/></defs>' +
    '<g fill="none" stroke="#637F4F" stroke-width="2.8" stroke-linejoin="round">' +
    [0, 36, 72, 108, 144, 180, 216, 252, 288, 324]
      .map((a) => `<use href="#wleaf" transform="rotate(${a} 60 60)"/>`)
      .join('') +
    '</g><g fill="#C0A062">' +
    [18, 54, 90, 126, 162, 198, 234, 270, 306, 342]
      .map((a) => `<circle cx="60" cy="17" r="1.7" transform="rotate(${a} 60 60)"/>`)
      .join('') +
    '</g></svg>',
};
