import { describe, expect, it } from 'vitest';
import { trapTickIndices, trapTickRate } from '../src/audio/trapTicks.ts';
import { GAME_AUDIO } from '../src/data/audio.ts';

describe('petits sons des disques du piège', () => {
  it('jamais le premier ni le dernier disque, au plus trapTicksMax', () => {
    for (let count = 1; count <= 40; count++) {
      const ticks = trapTickIndices(count);
      expect(ticks.length).toBeLessThanOrEqual(GAME_AUDIO.trapTicksMax);
      for (const i of ticks) {
        expect(i).toBeGreaterThanOrEqual(1);
        expect(i).toBeLessThanOrEqual(count - 2);
      }
    }
  });

  it('6 disques : deux petits sons, répartis', () => {
    expect(trapTickIndices(6)).toEqual([1, 3]);
  });

  it('la hauteur descend au fil des disques', () => {
    expect(trapTickRate(0, 6)).toBeCloseTo(GAME_AUDIO.trapTickRate.first);
    expect(trapTickRate(5, 6)).toBeCloseTo(GAME_AUDIO.trapTickRate.last);
    expect(trapTickRate(3, 6)).toBeLessThan(trapTickRate(1, 6));
  });
});
