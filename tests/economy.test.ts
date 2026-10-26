import { describe, expect, it } from 'vitest';
import type { PieceId } from '../src/data/pieces.ts';
import {
  ballCost,
  cycleTime,
  incomePerSecond,
  liftCost,
  pieceCost,
  throughput,
  valuePerTrip,
} from '../src/core/economy.ts';
import type { Num } from '../src/core/numbers.ts';
import { createInitialState, type Floor, type GameState } from '../src/core/state.ts';

/** Pièces en orientation de base, colonne du milieu (x = 1) sauf indication. */
function floor(pieces: [PieceId, number, number][]): Floor {
  return { size: 3, pieces: pieces.map(([pieceId, x, y]) => ({ pieceId, x, y, rotation: 0 })) };
}

function state(floors: Floor[], balls: number, liftLevel: number): GameState {
  return { ...createInitialState(), floors, balls, liftLevel };
}

function expectNum(actual: Num, expected: number): void {
  expect(Math.abs(actual.toNumber() - expected)).toBeLessThan(1e-9);
}

const threeRails = floor([
  ['rail', 1, 2],
  ['rail', 1, 1],
  ['rail', 1, 0],
]);
const railRingRail = floor([
  ['rail', 1, 2],
  ['anneau', 1, 1],
  ['rail', 1, 0],
]);

describe('economy', () => {
  it('3 rails, 1 bille, ascenseur 1 : limite balls', () => {
    const s = state([threeRails], 1, 1);
    expect(cycleTime(s)).toBeCloseTo(5, 9);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(0.2, 9);
    expect(t.limit).toBe('balls');
    expectNum(incomePerSecond(s), 0.2);
  });

  it('rail, anneau, rail ; 40 billes ; ascenseur 1 : limite lift', () => {
    const s = state([railRingRail], 40, 1);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(6, 9);
    expect(t.limit).toBe('lift');
    expectNum(valuePerTrip(s), 1.5);
    expectNum(incomePerSecond(s), 9);
  });

  it('même étage, 200 billes, ascenseur 5 : limite capacity', () => {
    const s = state([railRingRail], 200, 5);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(30, 9);
    expect(t.limit).toBe('capacity');
    expectNum(incomePerSecond(s), 45);
  });

  it('diviseur puis anneau : capacité divisée par le nombre de billes', () => {
    const s = state(
      [
        floor([
          ['diviseur', 1, 2],
          ['anneau', 1, 1],
          ['rail', 1, 0],
        ]),
      ],
      100,
      5,
    );
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(15, 9);
    expect(t.limit).toBe('capacity');
    expectNum(valuePerTrip(s), 1.8);
    expectNum(incomePerSecond(s), 27);
  });

  it('circuit cassé : size cases, effets ignorés, valeur de base encaissée', () => {
    const s = state([floor([['anneau', 1, 2]])], 1, 1);
    expect(cycleTime(s)).toBeCloseTo(5, 9);
    expectNum(valuePerTrip(s), 1);
    expect(throughput(s).limit).toBe('balls');
    expectNum(incomePerSecond(s), 0.2);
  });

  it('état initial', () => {
    expectNum(incomePerSecond(createInitialState()), 0.2);
  });

  it('2 étages, 2 billes, ascenseur 1', () => {
    const s = state([threeRails, railRingRail], 2, 1);
    expect(cycleTime(s)).toBeCloseTo(10, 9);
    expect(throughput(s).ballsPerSecond).toBeCloseTo(0.2, 9);
    expectNum(incomePerSecond(s), 0.3);
  });

  it('coûts', () => {
    expectNum(ballCost(state([], 1, 1)), 10);
    expectNum(ballCost(state([], 3, 1)), 12.1);
    expectNum(liftCost(state([], 1, 3)), 156.25);
    const twoRings = floor([
      ['anneau', 0, 0],
      ['anneau', 2, 0],
    ]);
    expectNum(pieceCost(state([twoRings], 1, 1), 'anneau'), 13.225);
  });
});
