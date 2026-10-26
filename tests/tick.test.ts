import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../src/data/balance.ts';
import type { PieceId } from '../src/data/pieces.ts';
import { incomePerSecond } from '../src/core/economy.ts';
import { tripSegments } from '../src/core/motion.ts';
import { createInitialState, type Floor, type GameState } from '../src/core/state.ts';
import { createSim, invalidateRoutes, tick, type SimState } from '../src/core/tick.ts';

// Étages et états repris de tests/economy.test.ts.
function floor(pieces: [PieceId, number, number][]): Floor {
  return { size: 3, pieces: pieces.map(([pieceId, x, y]) => ({ pieceId, x, y, rotation: 0 })) };
}

function state(floors: Floor[], balls: number, liftLevel: number): GameState {
  return { ...createInitialState(), floors, balls, liftLevel };
}

const threeRails = (): Floor =>
  floor([
    ['rail', 1, 2],
    ['rail', 1, 1],
    ['rail', 1, 0],
  ]);
const railRingRail = (): Floor =>
  floor([
    ['rail', 1, 2],
    ['anneau', 1, 1],
    ['rail', 1, 0],
  ]);
const splitterRing = (): Floor =>
  floor([
    ['diviseur', 1, 2],
    ['anneau', 1, 1],
    ['rail', 1, 0],
  ]);

const cases: [string, () => GameState][] = [
  [
    'étage cassé (anneau seul), 10 billes, ascenseur 1',
    () => state([floor([['anneau', 1, 2]])], 10, 1),
  ],
  ['3 rails, 1 bille, ascenseur 1', () => state([threeRails()], 1, 1)],
  ['rail, anneau, rail ; 10 billes ; ascenseur 1', () => state([railRingRail()], 10, 1)],
  ['rail, anneau, rail ; 10 billes ; ascenseur 5', () => state([railRingRail()], 10, 5)],
  ['diviseur puis anneau ; 20 billes ; ascenseur 5', () => state([splitterRing()], 20, 5)],
  ['circuit cassé', () => state([floor([['anneau', 1, 2]])], 1, 1)],
  ['état initial', () => createInitialState()],
  ['2 étages, 2 billes, ascenseur 1', () => state([threeRails(), railRingRail()], 2, 1)],
];

function run(s: GameState, sim: SimState, seconds: number): void {
  for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) tick(s, sim);
}

/** Argent gagné par seconde sur 60 s, après 30 s de préchauffage. */
function measuredIncome(s: GameState, sim: SimState): number {
  run(s, sim, 30);
  const before = s.coins;
  run(s, sim, 60);
  return s.coins.sub(before).toNumber() / 60;
}

function expectClose(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(0.05 * expected);
}

function owned(sim: SimState): number {
  return [...sim.balls, ...sim.liftQueue].filter((b) => b.owned).length;
}

describe('tick', () => {
  for (const [name, make] of cases) {
    it(`revenu = incomePerSecond ± 5 % : ${name}`, () => {
      const s = make();
      expectClose(measuredIncome(s, createSim(s)), incomePerSecond(s).toNumber());
    });
  }

  it('ascenseur saturé par le diviseur : aucune bille owned perdue', () => {
    const s = state([splitterRing()], 50, 1);
    const sim = createSim(s);
    run(s, sim, 60);
    expect(sim.liftQueue.length).toBeGreaterThan(0);
    expect(owned(sim)).toBe(50);
  });

  it('state.balls passe de 1 à 3 : 3 billes owned au tick suivant', () => {
    const s = state([threeRails()], 1, 1);
    const sim = createSim(s);
    run(s, sim, 0.5);
    s.balls = 3;
    tick(s, sim);
    expect(owned(sim)).toBe(3);
  });

  it('invalidateRoutes après suppression de l’anneau : revenu recalé', () => {
    const s = state([railRingRail()], 10, 5);
    const sim = createSim(s);
    run(s, sim, 10);
    s.floors[0]?.pieces.splice(1, 1);
    invalidateRoutes(sim);
    expect(() => tick(s, sim)).not.toThrow();
    expectClose(measuredIncome(s, sim), incomePerSecond(s).toNumber());
  });

  it('trajet raccourci : les billes au-delà passent dans la file, aucune perdue', () => {
    const s = state([threeRails(), railRingRail()], 4, 1);
    const sim = createSim(s);
    run(s, sim, 10);
    s.floors.pop();
    invalidateRoutes(sim);
    tick(s, sim);
    const length = tripSegments(s.floors).length;
    expect(sim.balls.every((b) => b.distance < length)).toBe(true);
    expect(owned(sim)).toBe(4);
    expectClose(measuredIncome(s, sim), incomePerSecond(s).toNumber());
  });

  it('?speed / ?g : revenu = incomePerSecond(k) ± 5 %', () => {
    const k = { rollSpeed: 2, gravity: 20 };
    for (const make of [
      () => state([threeRails(), railRingRail()], 2, 1),
      () => state([splitterRing()], 20, 5),
    ]) {
      const s = make();
      expectClose(measuredIncome(s, createSim(s, k)), incomePerSecond(s, k).toNumber());
    }
  });
});
