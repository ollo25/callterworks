import { describe, expect, it } from 'vitest';
import {
  clamp01,
  damp,
  dampedSine,
  easeInOutCubic,
  easeInQuad,
  easeOutBack,
  easeOutBounce,
  easeOutQuad,
  lerp,
  segment,
} from '../src/render/easing.ts';

const monotone = [easeInQuad, easeOutQuad, easeInOutCubic, easeOutBounce] as const;

describe('easings', () => {
  it.each([
    ['easeInQuad', easeInQuad],
    ['easeOutQuad', easeOutQuad],
    ['easeInOutCubic', easeInOutCubic],
    ['easeOutBack', easeOutBack],
    ['easeOutBounce', easeOutBounce],
  ] as const)('%s : 0 en 0, 1 en 1, bornes hors intervalle', (_n, f) => {
    expect(f(0)).toBeCloseTo(0, 10);
    expect(f(1)).toBeCloseTo(1, 10);
    expect(f(-3)).toBeCloseTo(0, 10);
    expect(f(7)).toBeCloseTo(1, 10);
  });

  it('easeInQuad accélère, easeOutQuad ralentit', () => {
    expect(easeInQuad(0.5)).toBeLessThan(0.5);
    expect(easeOutQuad(0.5)).toBeGreaterThan(0.5);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 10);
  });

  it('les easings simples sont croissants', () => {
    for (const f of monotone.slice(0, 3)) {
      let prev = -1;
      for (let i = 0; i <= 100; i++) {
        const v = f(i / 100);
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    }
  });

  it('easeOutBack dépasse 1 puis revient (petit rebond)', () => {
    const max = Math.max(...Array.from({ length: 101 }, (_, i) => easeOutBack(i / 100)));
    expect(max).toBeGreaterThan(1);
    expect(max).toBeLessThan(1.3);
  });

  it('easeOutBounce rebondit sous 1 avant de finir', () => {
    expect(easeOutBounce(0.5)).toBeLessThan(1);
    expect(easeOutBounce(0.8)).toBeLessThan(easeOutBounce(0.73));
  });

  it('dampedSine part de 0 et s’amortit', () => {
    expect(dampedSine(0, 1, 3, 2)).toBe(0);
    const early = Math.max(
      ...Array.from({ length: 50 }, (_, i) => Math.abs(dampedSine(i / 100, 1, 3, 2))),
    );
    const late = Math.max(
      ...Array.from({ length: 50 }, (_, i) => Math.abs(dampedSine(0.5 + i / 100, 1, 3, 2))),
    );
    expect(late).toBeLessThan(early);
  });

  it('utilitaires : clamp01, lerp, segment', () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(lerp(2, 4, 0.25)).toBe(2.5);
    expect(segment(0.5, 0.25, 0.75)).toBe(0.5);
    expect(segment(0, 0.25, 0.75)).toBe(0);
    expect(segment(1, 0.25, 0.75)).toBe(1);
  });

  it('damp : se rapproche sans dépasser, même résultat en 1 ou 2 pas', () => {
    const one = damp(0, 10, 3, 0.2);
    expect(one).toBeGreaterThan(0);
    expect(one).toBeLessThan(10);
    const two = damp(damp(0, 10, 3, 0.1), 10, 3, 0.1);
    expect(two).toBeCloseTo(one, 10);
    expect(damp(5, 5, 3, 1)).toBe(5);
  });
});
