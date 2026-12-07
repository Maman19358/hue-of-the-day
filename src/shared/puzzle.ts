// Pure game logic for Hue of the Day. Shared by server (daily target +
// scoring) and client (practice mode). No imports — fully deterministic.

export type RGB = { r: number; g: number; b: number };
export type ChannelHint = 'high' | 'low' | 'ok';
export type Hints = { r: ChannelHint; g: ChannelHint; b: ChannelHint };

export const MAX_GUESSES = 6;
export const WIN_SIMILARITY = 95;
export const HINT_TOLERANCE = 4;

export const todayDateString = (now: Date = new Date()): string => {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const yesterdayDateString = (now: Date = new Date()): string => {
  const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return todayDateString(prev);
};

const fnv1a = (str: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const hslToRgb = (h: number, s: number, l: number): RGB => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
};

/** Deterministic vivid target color for a date string (YYYY-MM-DD). */
export const targetForDate = (date: string): RGB => {
  const rand = mulberry32(fnv1a(`hue-of-the-day:${date}`));
  const h = rand() * 360;
  const s = 0.45 + rand() * 0.5;
  const l = 0.35 + rand() * 0.35;
  return hslToRgb(h, s, l);
};

type Lab = { l: number; a: number; b: number };

const rgbToLab = (rgb: RGB): Lab => {
  const toLinear = (v: number): number => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(rgb.r);
  const g = toLinear(rgb.g);
  const b = toLinear(rgb.b);
  // sRGB D65 matrix
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number): number =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
};

/** CIE76 Delta E — perceptual distance between two colors (0 = identical). */
export const deltaE = (a: RGB, b: RGB): number => {
  const la = rgbToLab(a);
  const lb = rgbToLab(b);
  return Math.sqrt(
    (la.l - lb.l) ** 2 + (la.a - lb.a) ** 2 + (la.b - lb.b) ** 2
  );
};

export const similarityFromDeltaE = (d: number): number =>
  Math.max(0, Math.round(100 - d));

export const hintsFor = (guess: RGB, target: RGB): Hints => {
  const hint = (g: number, t: number): ChannelHint => {
    if (Math.abs(g - t) <= HINT_TOLERANCE) return 'ok';
    return g > t ? 'high' : 'low';
  };
  return { r: hint(guess.r, target.r), g: hint(guess.g, target.g), b: hint(guess.b, target.b) };
};

export type Score = {
  similarity: number;
  deltaE: number;
  hints: Hints;
  won: boolean;
};

export const scoreGuess = (guess: RGB, target: RGB): Score => {
  const d = deltaE(guess, target);
  const similarity = similarityFromDeltaE(d);
  return {
    similarity,
    deltaE: Math.round(d * 100) / 100,
    hints: hintsFor(guess, target),
    won: similarity >= WIN_SIMILARITY,
  };
};

export const warmthLabel = (similarity: number): string => {
  if (similarity >= WIN_SIMILARITY) return 'Match!';
  if (similarity >= 90) return 'Burning';
  if (similarity >= 75) return 'Hot';
  if (similarity >= 55) return 'Warm';
  if (similarity >= 35) return 'Cool';
  return 'Cold';
};

export const hexOf = (rgb: RGB): string => {
  const p = (v: number): string => v.toString(16).padStart(2, '0');
  return `#${p(rgb.r)}${p(rgb.g)}${p(rgb.b)}`.toUpperCase();
};

export const cssOf = (rgb: RGB): string => `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
