// Économie : fonctions pures, sans état interne (utilisées par tick, sim et hors ligne).
// Débits en number (billes/s) ; valeurs et coûts en Decimal.
import {
  COSTS,
  GRID_START_SIZE,
  LIFT,
  PIECE_BASE_COST,
  PIECE_COST_GROWTH,
  RING_CAPACITY_PER_LEVEL,
  START,
  type CostCurve,
} from '../data/balance.ts';
import { MATERIALS } from '../data/materials.ts';
import type { PieceId } from '../data/pieces.ts';
import { DEFAULT_KINEMATICS, tripDuration, type Kinematics } from './motion.ts';
import { num, type Num } from './numbers.ts';
import { compileFloor } from './route.ts';
import type { GameState } from './state.ts';

export type ThroughputLimit = 'balls' | 'lift' | 'capacity';

export interface Throughput {
  /** Billes lâchées par seconde. */
  ballsPerSecond: number;
  /** Limite active (la plus petite). */
  limit: ThroughputLimit;
}

interface Trip {
  /** Produit des multiplyLiftLoad. */
  liftLoad: number;
}

/** Résultat du suivi d'une bille avec le débit de lâcher connu. */
interface TripValue {
  /** Valeur moyenne encaissée par bille lâchée, en multiple de la valeur de base. */
  factor: Num;
  /** true si une pièce à capacité reçoit plus de billes/s que sa capacité (le surplus passe sans effet). */
  saturated: boolean;
  /** Somme s après chaque étage (même unité que `factor` : la dernière valeur = factor). */
  afterFloor: Num[];
}

/** Capacité réelle d'une pièce (effet 'capacity') : l'anneau gagne RING_CAPACITY_PER_LEVEL par niveau. */
export function pieceCapacity(state: GameState, pieceId: PieceId, base: number): number {
  return pieceId === 'anneau' ? base + RING_CAPACITY_PER_LEVEL * state.ringLevel : base;
}

/** Charge de l'ascenseur par bille lâchée. Étage incomplet : effets ignorés. */
function traceTrip(state: GameState): Trip {
  const trip: Trip = { liftLoad: 1 };
  for (const floor of state.floors) {
    const route = compileFloor(floor);
    if (!route.complete) continue;
    for (const step of route.steps) {
      for (const effect of step.effects) {
        if (effect.kind === 'multiplyLiftLoad') trip.liftLoad *= effect.factor;
      }
    }
  }
  return trip;
}

/**
 * Valeur moyenne par bille lâchée quand `flow` billes sont lâchées par seconde, du haut (floors[0])
 * vers le bas. Débordement : une pièce à capacité applique ses effets à min(débit, capacité) billes/s ;
 * le surplus passe sans effet. Les billes se répartissent à parts égales, donc deux nombres suffisent :
 * w = billes au passage (par bille lâchée), s = somme de leurs valeurs (en valeur de base).
 */
function traceValue(state: GameState, flow: number): TripValue {
  let w = 1;
  let s = num(1);
  let saturated = false;
  const afterFloor: Num[] = [];
  for (const floor of state.floors) {
    const route = compileFloor(floor);
    if (!route.complete) {
      afterFloor.push(s);
      continue;
    }
    for (const step of route.steps) {
      let ballFactor = 1;
      let valueFactor = 1;
      let capacity = Infinity;
      for (const effect of step.effects) {
        switch (effect.kind) {
          case 'multiplyBalls':
            ballFactor *= effect.factor;
            break;
          case 'multiplyValue':
            valueFactor *= effect.factor;
            break;
          case 'capacity':
            capacity = Math.min(
              capacity,
              pieceCapacity(state, step.pieceId, effect.ballsPerSecond),
            );
            break;
          case 'multiplyLiftLoad':
          case 'collect':
            break;
        }
      }
      const arriving = flow * w;
      const share = arriving > capacity ? capacity / arriving : 1;
      if (share < 1) saturated = true;
      w *= share * ballFactor + (1 - share);
      s = s.mul(share * ballFactor * valueFactor + (1 - share));
    }
    afterFloor.push(s);
  }
  return { factor: s, saturated, afterFloor };
}

/** Temps de cycle d'une bille (roulement + chutes, voir motion.ts), en secondes. */
export function cycleTime(state: GameState, k: Kinematics = DEFAULT_KINEMATICS): number {
  return tripDuration(state.floors, k);
}

/** Billes par seconde que l'ascenseur peut remonter. */
export function liftCapacity(liftLevel: number): number {
  return LIFT.level1BallsPerSecond + LIFT.perLevelBallsPerSecond * (liftLevel - 1);
}

/** Billes lâchées par seconde : le distributeur ne limite pas ; une pièce saturée ne ralentit personne. */
function flowOf(state: GameState, k: Kinematics): { flow: number; limit: 'balls' | 'lift' } {
  const balls = state.balls / cycleTime(state, k);
  const lift = liftCapacity(state.liftLevel) / traceTrip(state).liftLoad;
  return lift < balls ? { flow: lift, limit: 'lift' } : { flow: balls, limit: 'balls' };
}

/** Valeur encaissée pour une bille lâchée (moyenne, au débit actuel). */
export function valuePerTrip(state: GameState, k: Kinematics = DEFAULT_KINEMATICS): Num {
  return num(MATERIALS.bronze.value).mul(traceValue(state, flowOf(state, k).flow).factor);
}

/**
 * Débit de lâcher. Une pièce à capacité saturée ne bloque pas (débordement) : `limit` vaut alors
 * 'capacity' si l'ascenseur ne limite pas déjà, pour informer le joueur que le surplus passe sans bonus.
 */
export function throughput(state: GameState, k: Kinematics = DEFAULT_KINEMATICS): Throughput {
  const { flow, limit } = flowOf(state, k);
  if (limit === 'balls' && traceValue(state, flow).saturated) {
    return { ballsPerSecond: flow, limit: 'capacity' };
  }
  return { ballsPerSecond: flow, limit };
}

export function incomePerSecond(state: GameState, k: Kinematics = DEFAULT_KINEMATICS): Num {
  const { flow } = flowOf(state, k);
  return num(MATERIALS.bronze.value).mul(traceValue(state, flow).factor).mul(flow);
}

export interface FloorIncomes {
  /** Gain de revenu apporté par chaque étage (floors[i]) : débit × valeur de base × (s après l'étage −
   * s avant l'étage). Négatif si l'étage fait perdre de la valeur (diviseur sans anneau derrière). */
  floors: Num[];
  /** Revenu des billes sans aucun bonus (débit × valeur de base) : encaissé au collecteur. */
  base: Num;
}

/** Revenu par étage, même source que incomePerSecond : somme des étages + base = incomePerSecond. */
export function incomeByFloor(state: GameState, k: Kinematics = DEFAULT_KINEMATICS): FloorIncomes {
  const { flow } = flowOf(state, k);
  const unit = num(MATERIALS.bronze.value).mul(flow);
  const { afterFloor } = traceValue(state, flow);
  let before = num(1);
  const floors = afterFloor.map((after) => {
    const gain = unit.mul(after.sub(before));
    before = after;
    return gain;
  });
  return { floors, base: unit };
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

export function floorCost(state: GameState): Num {
  return costAt(COSTS.newFloor, state.floors.length - START.floors);
}

/** Un seul compteur pour toute la tour : chaque +1 de côté, sur n'importe quel étage, compte. */
export function gridExpandCost(state: GameState): Num {
  let n = 0;
  for (const floor of state.floors) n += floor.size - GRID_START_SIZE;
  return costAt(COSTS.gridExpand, n);
}

export function ringCapacityCost(state: GameState): Num {
  return costAt(COSTS.ringCapacity, state.ringLevel - START.ringLevel);
}

export type BuyablePieceId = keyof typeof PIECE_BASE_COST;

export function pieceCost(state: GameState, pieceId: BuyablePieceId): Num {
  let n = 0;
  for (const floor of state.floors) for (const p of floor.pieces) if (p.pieceId === pieceId) n++;
  return costAt({ base: PIECE_BASE_COST[pieceId], growth: PIECE_COST_GROWTH }, n);
}
