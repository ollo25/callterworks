import { describe, expect, it } from 'vitest';
import { BALL_SPEED_CELLS_PER_SECOND, LIFT } from '../src/data/balance.ts';
import { MATERIALS } from '../src/data/materials.ts';
import {
  CHUTE_DEPTH,
  DROP_HEIGHT,
  FLOOR_HEIGHT,
  GRAVITY_CELLS_PER_SECOND_SQUARED,
} from '../src/data/geometry.ts';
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
import { dropDuration } from '../src/core/motion.ts';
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

// Durées tirées de src/data/ : les tests ne cassent pas quand la vitesse ou g changent.
/** Valeur d'une bille de bronze et débit de l'ascenseur aux niveaux 1 et 5, tirés de src/data/. */
const B = MATERIALS.bronze.value;
const L1 = LIFT.level1BallsPerSecond;
const L5 = LIFT.level1BallsPerSecond + 4 * LIFT.perLevelBallsPerSecond;
const ROLL = 1 / BALL_SPEED_CELLS_PER_SECOND;
const DROP = dropDuration(DROP_HEIGHT, GRAVITY_CELLS_PER_SECOND_SQUARED);
const FLOOR_DROP = dropDuration(FLOOR_HEIGHT, GRAVITY_CELLS_PER_SECOND_SQUARED);
/** Un étage de 3 cases : chute du distributeur, 3 cases, chute vers le collecteur. */
const CYCLE_1 = DROP + 3 * ROLL + DROP;
const G = GRAVITY_CELLS_PER_SECOND_SQUARED;
/** Étage 3×3 cassé (vide, ou anneau seul à l'entrée) : 3 cases en tout (parcourues + goulotte), chute du
 * distributeur, chute sur la goulotte, chute de la goulotte au collecteur (DROP_HEIGHT − CHUTE_DEPTH). */
const CYCLE_BROKEN =
  DROP + 3 * ROLL + dropDuration(CHUTE_DEPTH, G) + dropDuration(DROP_HEIGHT - CHUTE_DEPTH, G);
/** Deux étages de 3 cases : la chute entre les deux vaut FLOOR_HEIGHT. */
const CYCLE_2 = DROP + 3 * ROLL + FLOOR_DROP + 3 * ROLL + DROP;

describe('economy', () => {
  it('3 rails, 1 bille, ascenseur 1 : limite balls', () => {
    const s = state([threeRails], 1, 1);
    expect(cycleTime(s)).toBeCloseTo(CYCLE_1, 9);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(1 / CYCLE_1, 9);
    expect(t.limit).toBe('balls');
    expectNum(incomePerSecond(s), B / CYCLE_1);
  });

  it('rail, anneau, rail ; 40 billes ; ascenseur 1 : limite lift', () => {
    const s = state([railRingRail], 40, 1);
    const t = throughput(s);
    expect(t.ballsPerSecond).toBeCloseTo(L1, 9);
    expect(t.limit).toBe('lift');
    expectNum(valuePerTrip(s), 1.5 * B);
    expectNum(incomePerSecond(s), 1.5 * B * L1);
  });

  it('même étage, 200 billes, ascenseur 5 : anneau saturé, le surplus passe sans bonus', () => {
    const s = state([railRingRail], 200, 5);
    const t = throughput(s);
    // Débit = ascenseur (L5/s), pas la capacité de l'anneau (30/s) : plus de blocage.
    expect(t.ballsPerSecond).toBeCloseTo(L5, 9);
    expect(t.limit).toBe('lift'); // l'ascenseur reste la limite affichée tant qu'il limite
    // 30 billes/s avec bonus (×1,5) + le reste sans bonus.
    expectNum(incomePerSecond(s), B * (30 * 1.5 + (L5 - 30)));
    expectNum(valuePerTrip(s), (B * (30 * 1.5 + (L5 - 30))) / L5);
  });

  it('anneau saturé : poser un anneau sur un circuit saturé ne baisse jamais le revenu', () => {
    for (const balls of [20, 60, 200, 1000]) {
      for (const liftLevel of [1, 3, 5, 20]) {
        const rails = state([threeRails], balls, liftLevel);
        const ring = state([railRingRail], balls, liftLevel);
        expect(incomePerSecond(ring).toNumber()).toBeGreaterThanOrEqual(
          incomePerSecond(rails).toNumber() - 1e-9,
        );
      }
    }
  });

  it('diviseur puis anneau : le débit des billes en sortie du diviseur déborde la capacité', () => {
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
    // Ascenseur : L5 / 2 lâchers/s, soit L5 billes/s à l'anneau (capacité 30).
    expect(t.ballsPerSecond).toBeCloseTo(L5 / 2, 9);
    expect(t.limit).toBe('lift');
    // Chaque bille vaut 0,6 (diviseur) ; 30 billes/s ×1,5 (anneau) + le reste sans bonus.
    expectNum(incomePerSecond(s), B * 0.6 * (30 * 1.5 + (L5 - 30)));
    expectNum(valuePerTrip(s), (B * 0.6 * (30 * 1.5 + (L5 - 30))) / (L5 / 2));
  });

  it('circuit cassé : 1 case + goulotte de 2, effets ignorés, valeur de base encaissée', () => {
    const s = state([floor([['anneau', 1, 2]])], 1, 1);
    expect(cycleTime(s)).toBeCloseTo(CYCLE_BROKEN, 9);
    expectNum(valuePerTrip(s), B);
    expect(throughput(s).limit).toBe('balls');
    expectNum(incomePerSecond(s), B / CYCLE_BROKEN);
  });

  it('état initial', () => {
    expectNum(incomePerSecond(createInitialState()), B / CYCLE_BROKEN);
  });

  it('2 étages, 2 billes, ascenseur 1', () => {
    const s = state([threeRails, railRingRail], 2, 1);
    expect(cycleTime(s)).toBeCloseTo(CYCLE_2, 9);
    expect(throughput(s).ballsPerSecond).toBeCloseTo(2 / CYCLE_2, 9);
    expectNum(incomePerSecond(s), (1.5 * B * 2) / CYCLE_2);
  });

  it('vitesse et gravité passées en paramètre (mode debug)', () => {
    const s = state([threeRails], 1, 1);
    const k = { rollSpeed: 2, gravity: 50 };
    const cycle = 2 * dropDuration(DROP_HEIGHT, 50) + 3 / 2;
    expect(cycleTime(s, k)).toBeCloseTo(cycle, 9);
    expectNum(incomePerSecond(s, k), B / cycle);
  });

  it('coûts', () => {
    expectNum(ballCost(state([], 1, 1)), 10);
    expectNum(ballCost(state([], 3, 1)), 13.225);
    expectNum(liftCost(state([], 1, 3)), 156.25);
    const twoRings = floor([
      ['anneau', 0, 0],
      ['anneau', 2, 0],
    ]);
    expectNum(pieceCost(state([twoRings], 1, 1), 'anneau'), 18.515);
  });
});
