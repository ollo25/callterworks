import { describe, expect, it } from 'vitest';
import type { PieceId } from '../src/data/pieces';
import {
  ballCost,
  cycleTime,
  incomePerSecond,
  liftCost,
  pieceCost,
  throughput,
  valuePerTrip,
} from '../src/core/economy';
import type { Num } from '../src/core/numbers';
import { createInitialState, type Floor, type GameState } from '../src/core/state';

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
    expect(cycleTime(s)).toBeCloseTo(1.5, 9);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(2 / 3, 9);
    expect(t.limit).toBe('balls');
    expectNum(incomePerSecond(s), 2 / 3);
  });

  it('rail, anneau, rail ; 10 billes ; ascenseur 1 : limite lift', () => {
    const s = state([railRingRail], 10, 1);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(2, 9);
    expect(t.limit).toBe('lift');
    expectNum(valuePerTrip(s), 1.5);
    expectNum(incomePerSecond(s), 3);
  });

  it('même étage, ascenseur 5 : limite capacity', () => {
    const s = state([railRingRail], 10, 5);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(5, 9);
    expect(t.limit).toBe('capacity');
    expectNum(incomePerSecond(s), 7.5);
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
      20,
      5,
    );
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(2.5, 9);
    expect(t.limit).toBe('capacity');
    expectNum(valuePerTrip(s), 1.8);
    expectNum(incomePerSecond(s), 4.5);
  });

  it('circuit cassé : size cases, effets ignorés, valeur de base encaissée', () => {
    const s = state([floor([['anneau', 1, 2]])], 1, 1);
    expect(cycleTime(s)).toBeCloseTo(1.5, 9);
    expectNum(valuePerTrip(s), 1);
    expect(throughput(s).limit).toBe('balls');
    expectNum(incomePerSecond(s), 2 / 3);
  });

  it('état initial', () => {
    expectNum(incomePerSecond(createInitialState()), 2 / 3);
  });

  it('2 étages, 2 billes, ascenseur 1', () => {
    const s = state([threeRails, railRingRail], 2, 1);
    expect(cycleTime(s)).toBeCloseTo(3, 9);
    expect(throughput(s).ballsPerSecond).toBeCloseTo(2 / 3, 9);
    expectNum(incomePerSecond(s), 1);
  });

  it('coûts', () => {
    expectNum(ballCost(state([], 1, 1)), 10);
    expectNum(ballCost(state([], 3, 1)), 12.1);
    expectNum(liftCost(state([], 1, 3)), 156.25);
    const twoRings = floor([
      ['anneau', 0, 0],
      ['anneau', 2, 0],
    ]);
    expectNum(pieceCost(state([twoRings], 1, 1), 'anneau'), 66.125);
  });
});
