import { describe, expect, it } from 'vitest';
import { runSimulation } from '../src/sim/run.ts';

describe('simulateur', () => {
  const result = runSimulation({ maxMinutes: 30 });

  it('déterministe : 2 exécutions donnent le même résultat', () => {
    expect(runSimulation({ maxMinutes: 30 })).toEqual(result);
  });

  it('paliers dans l’ordre chronologique, sans doublon', () => {
    const times = result.milestones.map((m) => m.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(result.milestones.map((m) => m.id)).size).toBe(result.milestones.length);
  });

  it('achats à des temps croissants, dans la durée simulée', () => {
    for (let i = 1; i < result.purchases.length; i++) {
      expect(result.purchases[i]!.time).toBeGreaterThanOrEqual(result.purchases[i - 1]!.time);
    }
    for (const p of result.purchases) expect(p.time).toBeLessThanOrEqual(30 * 60);
  });

  it('se termine sur une partie de 30 min', () => {
    expect(result.endTime).toBe(30 * 60);
    expect(result.purchases.length).toBeGreaterThan(0);
  });
});
