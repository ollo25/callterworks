import { describe, expect, it } from 'vitest';
import { createRng, deriveSeed } from '../src/core/rng.ts';

function take(seed: number, n: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng.next());
}

describe('générateur à graine', () => {
  it('même graine : même suite', () => {
    expect(take(42, 50)).toEqual(take(42, 50));
  });

  it('graines différentes : suites différentes', () => {
    expect(take(1, 10)).not.toEqual(take(2, 10));
  });

  it('next() reste dans [0, 1[', () => {
    for (const x of take(7, 10000)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('next() est uniforme à ± 1 point sur 100 000 tirages (10 cases)', () => {
    const counts = new Array<number>(10).fill(0);
    for (const x of take(123, 100000)) counts[Math.floor(x * 10)]!++;
    for (const c of counts) expect(Math.abs(c / 100000 - 0.1)).toBeLessThan(0.01);
  });

  it('int(min, max) atteint les deux bornes et ne les dépasse jamais', () => {
    const rng = createRng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = rng.int(4, 8);
      expect(v).toBeGreaterThanOrEqual(4);
      expect(v).toBeLessThanOrEqual(8);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([4, 5, 6, 7, 8]);
  });

  it('deriveSeed : stable, et différent selon le numéro de poupée et la graine', () => {
    expect(deriveSeed(9, 3)).toBe(deriveSeed(9, 3));
    const seeds = new Set(Array.from({ length: 1000 }, (_, i) => deriveSeed(9, i)));
    expect(seeds.size).toBe(1000);
    expect(deriveSeed(9, 3)).not.toBe(deriveSeed(10, 3));
  });
});
