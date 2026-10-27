import { describe, expect, it } from 'vitest';
import { FRAME_INTERVAL_TOLERANCE_MS } from '../src/data/graphics.ts';
import { pace } from '../src/platform/pacing.ts';

/** Images dessinées par seconde sur 60 s de vsyncs à `hz`, pour une limite `fps` (0 = illimité). */
function measure(hz: number, fps: number): number {
  const interval = fps > 0 ? 1000 / fps : 0;
  let due = 0;
  let drawn = 0;
  const frames = hz * 60;
  for (let i = 1; i <= frames; i++) {
    const r = pace((i * 1000) / hz, due, interval, FRAME_INTERVAL_TOLERANCE_MS);
    due = r.nextDue;
    if (r.draw) drawn++;
  }
  return drawn / 60;
}

describe('pace', () => {
  for (const hz of [60, 144, 165]) {
    for (const fps of [30, 60]) {
      it(`${fps} i/s visés sur écran ${hz} Hz`, () => {
        expect(Math.abs(measure(hz, fps) - fps)).toBeLessThanOrEqual(1);
      });
    }
  }
  it('illimité : toutes les images', () => {
    expect(measure(165, 0)).toBeCloseTo(165, 5);
  });
  it('10 i/s sur 165 Hz', () => {
    expect(Math.abs(measure(165, 10) - 10)).toBeLessThanOrEqual(1);
  });
  it('recale après un grand retard, sans rafale', () => {
    const r = pace(10_000, 0, 100, 2);
    expect(r).toEqual({ draw: true, nextDue: 10_100 });
    expect(pace(10_016, r.nextDue, 100, 2).draw).toBe(false);
  });
});
