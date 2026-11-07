import { describe, expect, it } from 'vitest';
import { advance, createClock } from '../src/core/clock.ts';
import { MAX_FRAME_SECONDS, TICKS_PER_SECOND } from '../src/data/timing.ts';

describe('horloge à pas fixe', () => {
  it('un tick dure 1 / TICKS_PER_SECOND seconde', () => {
    const clock = createClock();
    let calls = 0;
    expect(advance(clock, 1 / TICKS_PER_SECOND, () => calls++)).toBe(1);
    expect(calls).toBe(1);
    expect(clock.ticks).toBe(1);
  });

  it('moins d’un tick : aucun tick, la fraction est gardée pour le rendu', () => {
    const clock = createClock();
    expect(advance(clock, 0.5 / TICKS_PER_SECOND, () => {})).toBe(0);
    expect(clock.alpha).toBeCloseTo(0.5, 10);
    // La fraction s'additionne avec l'image suivante.
    expect(advance(clock, 0.75 / TICKS_PER_SECOND, () => {})).toBe(1);
    expect(clock.alpha).toBeCloseTo(0.25, 10);
  });

  it('une seconde en images de 16 ms donne TICKS_PER_SECOND ticks (±1)', () => {
    const clock = createClock();
    for (let i = 0; i < 1000 / 16; i++) advance(clock, 0.016, () => {});
    expect(Math.abs(clock.ticks - TICKS_PER_SECOND * 1)).toBeLessThanOrEqual(1);
  });

  it('le temps par image est borné (pas de spirale de rattrapage)', () => {
    const clock = createClock();
    const count = advance(clock, 60, () => {});
    expect(count).toBe(Math.floor(MAX_FRAME_SECONDS * TICKS_PER_SECOND));
  });

  it('un temps négatif ne fait pas reculer l’horloge', () => {
    const clock = createClock();
    expect(advance(clock, -1, () => {})).toBe(0);
    expect(clock.alpha).toBe(0);
    expect(clock.ticks).toBe(0);
  });

  it('alpha reste dans [0, 1[', () => {
    const clock = createClock();
    for (let i = 0; i < 500; i++) {
      advance(clock, 0.001 + (i % 7) * 0.003, () => {});
      expect(clock.alpha).toBeGreaterThanOrEqual(0);
      expect(clock.alpha).toBeLessThan(1);
    }
  });
});
