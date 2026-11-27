/**
 * Card constants: canvas size, the six ornaments, and the palette.
 *
 * Data only, no DOM and no state, so the drawing code can move next without
 * dragging this list along. The ornament is public-domain artwork (Openclipart)
 * recoloured to the card palette; the picture area is measured from the ornament
 * itself, because some enclose a heart or a circle while two have gaps in their
 * strokes.
 */
export const CARD_W = 1240;
export const CARD_H = 1748;
export const CARD_SRC = 'art/cards/';

/** The ornament sits in this band on every design except the tall antique one. */
export const CARD_ART = { y: 250, h: 1180 };

export const CARD_FRAMES = [
  { id: 'f1', name: 'กรอบแบบที่ 1', file: 'f-270320.svg', layout: 'block' },
  { id: 'f2', name: 'กรอบแบบที่ 2', file: 'f-338587.svg', layout: 'full' },
  { id: 'f3', name: 'กรอบแบบที่ 3', file: 'f-294123.svg', layout: 'block' },
  { id: 'f4', name: 'กรอบแบบที่ 4', file: 'f-270346.svg', layout: 'block' },
  { id: 'f5', name: 'กรอบแบบที่ 5', file: 'f-263333.svg', layout: 'block' },
  { id: 'f6', name: 'กรอบแบบที่ 6', file: 'f-294104.svg', layout: 'block' },
];

/**
 * The blessing is written by the couple. A guest picks a language, not words:
 * the text on the card belongs to the hosts.
 */
export const CARD_MESSAGE = {
  th: 'ขอบคุณสำหรับทุกช่วงเวลาดี ๆ\nที่เราได้สร้างร่วมกัน',
  en: 'Thank you for the moments\nwe made together.',
};

export const CARD_PAPER = '#f7f8fa';
export const CARD_INK = '#1f2a33';
export const CARD_SOFT = '#54636f';
