import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_GUESSES,
  deltaE,
  hexOf,
  hintsFor,
  scoreGuess,
  similarityFromDeltaE,
  targetForDate,
  todayDateString,
  warmthLabel,
} from './puzzle.ts';
import type { RGB } from './puzzle.ts';

describe('target generation', () => {
  it('is deterministic per date', () => {
    assert.deepEqual(targetForDate('2026-12-04'), targetForDate('2026-12-04'));
  });

  it('differs across dates', () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 30; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      seen.add(hexOf(targetForDate(date)));
    }
    assert.ok(seen.size >= 28, `expected >=28 distinct targets, got ${seen.size}`);
  });

  it('targets are vivid (not gray/black/white)', () => {
    for (let d = 1; d <= 30; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      const t = targetForDate(date);
      const spread = Math.max(t.r, t.g, t.b) - Math.min(t.r, t.g, t.b);
      assert.ok(spread >= 40, `${date} target ${hexOf(t)} spread ${spread} too gray`);
    }
  });

  it('todayDateString is a UTC YYYY-MM-DD', () => {
    assert.match(todayDateString(new Date('2026-12-04T15:00:00Z')), /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(todayDateString(new Date('2026-12-04T15:00:00Z')), '2026-12-04');
  });
});

describe('scoring', () => {
  it('identical colors score 100 and win', () => {
    const c: RGB = { r: 200, g: 50, b: 90 };
    const s = scoreGuess(c, c);
    assert.equal(s.similarity, 100);
    assert.equal(s.deltaE, 0);
    assert.equal(s.won, true);
    assert.deepEqual(s.hints, { r: 'ok', g: 'ok', b: 'ok' });
  });

  it('black vs white scores 0', () => {
    const s = scoreGuess({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });
    assert.equal(s.similarity, 0);
    assert.equal(s.won, false);
  });

  it('a miss within hint tolerance is a win (Delta E small)', () => {
    const target: RGB = { r: 120, g: 180, b: 60 };
    const guess: RGB = { r: 124, g: 176, b: 64 };
    const s = scoreGuess(guess, target);
    assert.ok(s.won, `expected win, got similarity ${s.similarity} deltaE ${s.deltaE}`);
  });

  it('a 5-per-channel miss is just short of a win', () => {
    const target: RGB = { r: 120, g: 180, b: 60 };
    const guess: RGB = { r: 125, g: 175, b: 65 };
    const s = scoreGuess(guess, target);
    assert.equal(s.won, false);
    assert.ok(s.similarity >= 90, `expected near-win, got ${s.similarity}`);
  });

  it('hints point the right way', () => {
    const hints = hintsFor({ r: 250, g: 10, b: 128 }, { r: 100, g: 100, b: 128 });
    assert.deepEqual(hints, { r: 'high', g: 'low', b: 'ok' });
  });

  it('similarity decreases with distance', () => {
    const target: RGB = { r: 30, g: 140, b: 220 };
    const near = similarityFromDeltaE(deltaE({ r: 35, g: 145, b: 215 }, target));
    const far = similarityFromDeltaE(deltaE({ r: 200, g: 20, b: 20 }, target));
    assert.ok(near > far, `near ${near} should beat far ${far}`);
  });

  it('warmth labels are ordered', () => {
    assert.equal(warmthLabel(97), 'Match!');
    assert.equal(warmthLabel(91), 'Burning');
    assert.equal(warmthLabel(80), 'Hot');
    assert.equal(warmthLabel(60), 'Warm');
    assert.equal(warmthLabel(40), 'Cool');
    assert.equal(warmthLabel(10), 'Cold');
  });
});

describe('playability — hint-following bot', () => {
  it('wins within 6 guesses on sampled dates', () => {
    // Bot: start mid-gray, then binary-search each channel in parallel
    // using the hints (high -> hi = guess-1, low -> lo = guess+1, ok -> lock).
    let wins = 0;
    let total = 0;
    let worstGuesses = 0;
    for (let d = 1; d <= 60; d++) {
      const date = `2026-11-${String(d).padStart(2, '0')}`;
      const target = targetForDate(date);
      const lo: RGB = { r: 0, g: 0, b: 0 };
      const hi: RGB = { r: 255, g: 255, b: 255 };
      const locked: RGB = { r: -1, g: -1, b: -1 };
      total++;
      for (let n = 1; n <= MAX_GUESSES; n++) {
        const guess: RGB = {
          r: locked.r >= 0 ? locked.r : Math.round((lo.r + hi.r) / 2),
          g: locked.g >= 0 ? locked.g : Math.round((lo.g + hi.g) / 2),
          b: locked.b >= 0 ? locked.b : Math.round((lo.b + hi.b) / 2),
        };
        const s = scoreGuess(guess, target);
        if (s.won) {
          wins++;
          worstGuesses = Math.max(worstGuesses, n);
          break;
        }
        (['r', 'g', 'b'] as const).forEach((ch) => {
          if (s.hints[ch] === 'high') hi[ch] = guess[ch] - 1;
          else if (s.hints[ch] === 'low') lo[ch] = guess[ch] + 1;
          else locked[ch] = guess[ch];
        });
      }
    }
    assert.ok(
      wins / total >= 0.95,
      `bot won only ${wins}/${total} dates (worst ${worstGuesses} guesses)`
    );
  });
});
