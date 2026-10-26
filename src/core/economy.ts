// Économie : fonctions pures, sans état interne (utilisées par tick, sim et hors ligne).
// Débits en number (billes/s) ; valeurs et coûts en Decimal.
import {
  BALL_SPEED_CELLS_PER_SECOND,
  COSTS,
  LIFT,
  PIECE_BASE_COST,
  PIECE_COST_GROWTH,
  START,
  type CostCurve,
} from '../data/balance.ts';
import { MATERIALS } from '../data/materials.ts';
import { num, type Num } from './numbers.ts';
import { compileFloor } from './route.ts';
import type { Floor, GameState } from './state.ts';

export type ThroughputLimit = 'balls' | 'lift' | 'capacity';

export interface Throughput {
  /** Billes lâchées par seconde. */
  ballsPerSecond: number;
  /** Limite active (la plus petite). */
  limit: ThroughputLimit;
}

interface Trip {
  /** Cases parcourues sur tous les étages. */
  cells: number;
  /** Billes à l'arrivée pour une bille lâchée. */
  balls: number;
  /** Produit des multiplyValue. */
  valueFactor: number;
  /** Produit des multiplyLiftLoad. */
  liftLoad: number;
  /** Plus petite limite capacity / billes au passage ; Infinity s'il n'y en a pas. */
  capacityLimit: number;
}

/** Suit une bille lâchée du haut (floors[0]) vers le bas. Étage incomplet : `size` cases, effets ignorés. */
function traceTrip(floors: readonly Floor[]): Trip {
  const trip: Trip = { cells: 0, balls: 1, valueFactor: 1, liftLoad: 1, capacityLimit: Infinity };
  for (const floor of floors) {
    const route = compileFloor(floor);
    if (!route.complete) {
      trip.cells += floor.size;
      continue;
    }
    trip.cells += route.steps.length;
    for (const step of route.steps) {
      for (const effect of step.effects) {
        switch (effect.kind) {
          case 'multiplyBalls':
            trip.balls *= effect.factor;
            break;
          case 'multiplyValue':
            trip.valueFactor *= effect.factor;
            break;
          case 'multiplyLiftLoad':
            trip.liftLoad *= effect.factor;
            break;
          case 'capacity':
            trip.capacityLimit = Math.min(trip.capacityLimit, effect.ballsPerSecond / trip.balls);
            break;
          case 'collect':
            break;
        }
      }
    }
  }
  return trip;
}

/** Temps de cycle d'une bille, en secondes. */
export function cycleTime(state: GameState): number {
  return traceTrip(state.floors).cells / BALL_SPEED_CELLS_PER_SECOND;
}

/** Billes par seconde que l'ascenseur peut remonter. */
export function liftCapacity(liftLevel: number): number {
  return LIFT.level1BallsPerSecond + LIFT.perLevelBallsPerSecond * (liftLevel - 1);
}

/** Valeur encaissée pour une bille lâchée. */
export function valuePerTrip(state: GameState): Num {
  const trip = traceTrip(state.floors);
  return num(MATERIALS.bronze.value).mul(trip.balls).mul(trip.valueFactor);
}

/** Le distributeur ne limite pas le débit. */
export function throughput(state: GameState): Throughput {
  const trip = traceTrip(state.floors);
  let best: Throughput = {
    ballsPerSecond: state.balls / (trip.cells / BALL_SPEED_CELLS_PER_SECOND),
    limit: 'balls',
  };
  const lift = liftCapacity(state.liftLevel) / trip.liftLoad;
  if (lift < best.ballsPerSecond) best = { ballsPerSecond: lift, limit: 'lift' };
  if (trip.capacityLimit < best.ballsPerSecond) {
    best = { ballsPerSecond: trip.capacityLimit, limit: 'capacity' };
  }
  return best;
}

export function incomePerSecond(state: GameState): Num {
  return valuePerTrip(state).mul(throughput(state).ballsPerSecond);
}

/** Coût de l'achat n° n (n = achats déjà faits). */
export function costAt(curve: CostCurve, n: number): Num {
  return num(curve.growth).pow(n).mul(curve.base);
}

export function ballCost(state: GameState): Num {
  return costAt(COSTS.ball, state.balls - START.balls);
}

export function liftCost(state: GameState): Num {
  return costAt(COSTS.liftLevel, state.liftLevel - START.liftLevel);
}

export type BuyablePieceId = keyof typeof PIECE_BASE_COST;

export function pieceCost(state: GameState, pieceId: BuyablePieceId): Num {
  let n = 0;
  for (const floor of state.floors) for (const p of floor.pieces) if (p.pieceId === pieceId) n++;
  return costAt({ base: PIECE_BASE_COST[pieceId], growth: PIECE_COST_GROWTH }, n);
}
