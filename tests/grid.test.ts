import { describe, expect, it } from 'vitest';
import { mirrorDir, orientDir, rotateDir } from '../src/core/grid.ts';
import { formatSeconds } from '../src/core/timing.ts';

describe('orientDir : miroir puis rotation', () => {
  it('rotation 1 + miroir : la sortie E du levier devient W puis N', () => {
    // Miroir d'abord : E → W ; rotation d'un quart horaire : W → N.
    expect(orientDir('E', 1, true)).toBe('N');
    // Rotation d'abord puis miroir donnerait E → S → S : l'ordre est donc bien verrouillé.
    expect(mirrorDir(rotateDir('E', 1))).toBe('S');
    expect(orientDir('E', 1, false)).toBe('S');
  });

  it('l’entrée S ne change pas par le miroir, seulement par la rotation', () => {
    expect(orientDir('S', 0, true)).toBe('S');
    expect(orientDir('S', 1, true)).toBe('W');
    expect(orientDir('N', 3, true)).toBe('W');
  });

  it('sans miroir, équivaut à rotateDir', () => {
    for (const d of ['N', 'E', 'S', 'W'] as const) {
      for (const r of [0, 1, 2, 3] as const) expect(orientDir(d, r, false)).toBe(rotateDir(d, r));
    }
  });
});

describe('formatSeconds', () => {
  it('virgule française, au plus 2 décimales sans zéros inutiles', () => {
    expect(formatSeconds(10)).toBe('0,5');
    expect(formatSeconds(20)).toBe('1');
    expect(formatSeconds(7)).toBe('0,35');
    expect(formatSeconds(27)).toBe('1,35');
  });
});
