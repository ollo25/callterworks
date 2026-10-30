// Économie : fonctions pures, sans état interne (utilisées par tick, sim et hors ligne).
// Un passage rapporte BASE × longueur × variété × combos × niveaux (0 si la tâche n'est pas atteinte) ;
// revenu/s = score ÷ ((durée de la chaîne + réarmement) / TICKS_PER_SECOND). Calcul exact : mêmes durées
// (core/timing.ts) et même propagation (core/machine.ts) que tick.ts.
import {
  COSTS,
  GRID_START_SIZE,
  MECHANISM_COST_GROWTH,
  SCORE,
  START,
  TICKS_PER_SECOND,
  type CostCurve,
} from '../data/balance.ts';
import { MECHANISMS, type MechanismId } from '../data/mechanisms.ts';
import { compileMachine, runPassage, type PassageResult } from './machine.ts';
import { num, type Num } from './numbers.ts';
import type { GameState } from './state.ts';
import { rearmTicks } from './timing.ts';

/** Résultat d'un passage de la machine du joueur. */
export function passageOf(state: GameState): PassageResult {
  return runPassage(compileMachine(state.floors));
}

/** Multiplicateur des niveaux de mécanismes. 1 pour l'instant (montée en niveau : étape 24). */
export function levelMultiplier(state: GameState): Num {
  void state; // les niveaux viendront de l'état (étape 24)
  return num(1);
}

/** Facteur de variété : 1 + varietyBonus × (types différents − 1). */
export function varietyFactor(kinds: number): Num {
  return num(SCORE.varietyBonus)
    .mul(Math.max(0, kinds - 1))
    .add(1);
}

/** Facteur de combos : 1 + comboBonus × nombre de ticks à déclenchements simultanés. */
export function comboFactor(comboTicks: number): Num {
  return num(SCORE.comboBonus).mul(comboTicks).add(1);
}

/** Score d'un passage ; 0 si la tâche n'est pas atteinte. */
export function passageScore(state: GameState, result: PassageResult): Num {
  if (!result.reached) return num(0);
  let score = num(SCORE.baseScore)
    .mul(result.length)
    .mul(varietyFactor(result.kinds))
    .mul(comboFactor(result.comboTicks))
    .mul(levelMultiplier(state));
  // Amplificateurs : champ `scoreMultiplier` des types déclenchés (cloche…).
  for (const factor of result.scoreFactors) score = score.mul(factor);
  return score;
}

/** Ticks entre deux déclenchements du départ : durée de la chaîne + réarmement ; null si non atteinte
 * (la machine rapporte 0). */
export function cycleTicks(result: PassageResult): number | null {
  return result.taskTick === null ? null : result.taskTick + rearmTicks();
}

/** Durée d'un cycle en secondes (null si la tâche n'est pas atteinte). */
export function cycleSeconds(state: GameState): number | null {
  const ticks = cycleTicks(passageOf(state));
  return ticks === null ? null : ticks / TICKS_PER_SECOND;
}

export function incomeOf(state: GameState, result: PassageResult): Num {
  const ticks = cycleTicks(result);
  if (ticks === null) return num(0);
  return passageScore(state, result).mul(TICKS_PER_SECOND).div(ticks);
}

export function incomePerSecond(state: GameState): Num {
  return incomeOf(state, passageOf(state));
}

/** Coût de l'achat n° n (n = achats déjà faits). */
export function costAt(curve: CostCurve, n: number): Num {
  return num(curve.growth).pow(n).mul(curve.base);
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

/** Coût du prochain mécanisme de ce type : base × croissance^(exemplaires déjà posés). */
export function mechanismCost(state: GameState, id: MechanismId): Num {
  let n = 0;
  for (const floor of state.floors) for (const m of floor.mechanisms) if (m.id === id) n++;
  return costAt({ base: MECHANISMS[id].baseCost, growth: MECHANISM_COST_GROWTH }, n);
}
