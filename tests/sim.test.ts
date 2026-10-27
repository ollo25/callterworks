import { describe, expect, it } from 'vitest';
import { GRID_MAX_SIZE, GRID_START_SIZE } from '../src/data/balance.ts';
import { compileFloor } from '../src/core/route.ts';
import { layoutsFor } from '../src/sim/layouts.ts';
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

  it('le robot achète aussi des étages et des agrandissements de grille, et y pose un circuit', () => {
    const long = runSimulation({ maxMinutes: 60 });
    const kinds = new Set(long.purchases.map((p) => p.kind));
    expect(kinds.has('floor')).toBe(true);
    expect(kinds.has('grid')).toBe(true);
    expect(long.finalState.floors.length).toBeGreaterThan(1);
    expect(long.finalState.floors.some((f) => f.size > GRID_START_SIZE)).toBe(true);
    // Chaque étage acheté porte un circuit complet (sinon il ferait perdre du revenu).
    for (const f of long.finalState.floors) expect(compileFloor(f).complete).toBe(true);
  });
});

describe('dispositions du simulateur', () => {
  it('toute disposition de toute taille de grille est un circuit complet', () => {
    for (let size = GRID_START_SIZE; size <= GRID_MAX_SIZE; size++) {
      for (const layout of layoutsFor(size)) {
        const floor = { size, pieces: layout.pieces.map((p) => ({ ...p })) };
        expect(compileFloor(floor).complete, `${size} : ${layout.name}`).toBe(true);
      }
    }
  });
});
