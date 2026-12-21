/**
 * Pre-baked ink strokes. The rough brush edge comes from an SVG turbulence
 * filter; running that filter live on every frame of an animation is what made
 * phones stutter. Wrapping each stroke in its own small SVG image lets the
 * browser rasterise the filter once and reuse the bitmap, and the draw-on
 * animation runs on a cheap mask instead.
 */
const RED = '#d7141a';
const INK = '#0b0b0b';

const svg = (body: string, view = '-20 -20 140 140', freq = 0.9, scale = 5, seed = 7) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}"><filter id="i" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter><g filter="url(#i)">${body}</g></svg>`,
  );

const stroke = (d: string, color: string, w: number, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;

export const PATHS = {
  aka1: 'M58 15 C31 11 12 31 15 56 C18 81 46 91 67 82 C86 73 90 50 82 35',
  aka2: 'M27 36 C22 47 23 60 30 69',
  kuro1: 'M18 16 C40 36 60 58 84 86',
  kuro2: 'M84 14 C62 38 40 60 15 84',
};

export const INK_IMG = {
  aka1: svg(stroke(PATHS.aka1, RED, 14)),
  aka2: svg(stroke(PATHS.aka2, RED, 5, ' opacity="0.55"')),
  akaSun: svg(`<circle cx="84" cy="24" r="4.5" fill="${RED}"/>`, '-20 -20 140 140', 0.5, 3, 3),
  kuro1: svg(stroke(PATHS.kuro1, INK, 14)),
  kuro2: svg(stroke(PATHS.kuro2, INK, 12)),
};

/** The board's grid lines, drawn once as images (300 units = the board's width). */
const lines = (vertical: boolean) =>
  [100, 200]
    .map((p) => `<rect ${vertical ? `x="${p - 1.8}" y="0" width="3.6" height="300"` : `x="0" y="${p - 1.8}" width="300" height="3.6"`} fill="${INK}"/>`)
    .join('');
export const GRID_V = svg(lines(true), '0 0 300 300');
export const GRID_H = svg(lines(false), '0 0 300 300');
