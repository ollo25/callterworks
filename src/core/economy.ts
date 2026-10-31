// Économie : fonctions pures, sans état interne (utilisées par tick, sim et hors ligne).
// Un passage rapporte BASE × poids × variété × combos × cloches (0 si la tâche n'est pas atteinte), où le
// poids = somme des multiplicateurs de niveau des mécanismes déclenchés (niveau selon l'usage) ;
// revenu/s = score ÷ ((durée de la chaîne + réarmement) / TICKS_PER_SECOND). Calcul exact : mêmes durées
// (core/timing.ts) et même propagation (core/machine.ts) que tick.ts.
import {
  COSTS,
  GRID_START_SIZE,
  LEVELS,
  MECHANISM_COST_GROWTH,
  REARM,
  SAVE_LIMITS,
  SCORE,
  START,
  START_UNLOCKED,
  TICKS_PER_SECOND,
  UNLOCKS,
  type CostCurve,
} from '../data/balance.ts';
import { MECHANISMS, type MechanismId } from '../data/mechanisms.ts';
import { compileMachine, runPassage, type PassageResult } from './machine.ts';
import { num, type Num } from './numbers.ts';
import type { GameState, PlacedMechanism } from './state.ts';
import { rearmTicks } from './timing.ts';

/** Résultat d'un passage de la machine du joueur. */
export function passageOf(state: GameState): PassageResult {
  return runPassage(compileMachine(state.floors));
}

/** Niveau d'un mécanisme selon son nombre de déclenchements : 0 = bois, 1 = laiton, 2 = or. */
export function levelOfUses(uses: number): number {
  let level = 0;
  for (const threshold of LEVELS.thresholds) if (uses >= threshold) level++;
  return level;
}

/** Compteur d'usage borné : une très longue absence ne doit jamais produire une sauvegarde illisible
 * (SAVE_LIMITS.maxUses, bien au-dessus du dernier seuil de niveau). */
export function boundedUses(uses: number): number {
  return Math.min(uses, SAVE_LIMITS.maxUses);
}

/** Déclenchements restants avant le niveau suivant ; Infinity au niveau maximal. */
export function usesToNextLevel(uses: number): number {
  const threshold = LEVELS.thresholds[levelOfUses(uses)];
  return threshold === undefined ? Infinity : threshold - uses;
}

/** Le mécanisme posé à la case (étage, x, y), s'il existe. */
function placedAt(
  state: GameState,
  cell: { floor: number; x: number; y: number },
): PlacedMechanism | undefined {
  return state.floors[cell.floor]?.mechanisms.find((m) => m.x === cell.x && m.y === cell.y);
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

/** Poids du passage : somme des multiplicateurs de niveau des mécanismes déclenchés (= leur nombre au niveau 0). */
export function passageWeight(state: GameState, result: PassageResult): number {
  let weight = 0;
  for (const cell of result.cells) {
    const m = placedAt(state, cell);
    weight += LEVELS.multipliers[levelOfUses(m?.uses ?? 0)] ?? 1;
  }
  return weight;
}

/** Facteur de longueur : poids^exposant (exposant 1 = linéaire). */
export function lengthFactor(weight: number, exponent: number = SCORE.lengthExponent): Num {
  return num(weight).pow(exponent);
}

/** Score d'un passage ; 0 si la tâche n'est pas atteinte. */
export function passageScore(state: GameState, result: PassageResult): Num {
  if (!result.reached) return num(0);
  let score = num(SCORE.baseScore)
    .mul(lengthFactor(passageWeight(state, result)))
    .mul(varietyFactor(result.kinds))
    .mul(comboFactor(result.comboTicks));
  // Amplificateurs : champ `scoreMultiplier` des types déclenchés (cloche…).
  for (const factor of result.scoreFactors) score = score.mul(factor);
  return score;
}

/** Ticks entre deux déclenchements du départ : durée de la chaîne + réarmement (`rearm`, par défaut au
 * niveau 0 ; utiliser rearmTicks(state.rearmLevel)) ; null si non atteinte (la machine rapporte 0). */
export function cycleTicks(result: PassageResult, rearm: number = rearmTicks()): number | null {
  return result.taskTick === null ? null : result.taskTick + rearm;
}

/** Durée d'un cycle en secondes (null si la tâche n'est pas atteinte). */
export function cycleSeconds(state: GameState): number | null {
  const ticks = cycleTicks(passageOf(state), rearmTicks(state.rearmLevel));
  return ticks === null ? null : ticks / TICKS_PER_SECOND;
}

export function incomeOf(state: GameState, result: PassageResult): Num {
  const ticks = cycleTicks(result, rearmTicks(state.rearmLevel));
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

/** Coût du prochain déblocage ; null si tout est débloqué. */
export function unlockCost(state: GameState): Num | null {
  const cost = UNLOCKS.costs[state.unlocks];
  return cost === undefined || state.unlocks >= UNLOCKS.order.length ? null : num(cost);
}

/** Prochain mécanisme à débloquer ; null si tout est débloqué. */
export function nextUnlock(state: GameState): MechanismId | null {
  return UNLOCKS.order[state.unlocks] ?? null;
}

/** Vrai si le joueur peut poser ce type : posable dans le jeu et débloqué. */
export function isUnlocked(state: GameState, id: MechanismId): boolean {
  if (!MECHANISMS[id].available) return false;
  return START_UNLOCKED.includes(id) || UNLOCKS.order.slice(0, state.unlocks).includes(id);
}

/** Coût du prochain niveau de réarmement. */
export function rearmCost(state: GameState): Num {
  return costAt(REARM.cost, state.rearmLevel);
}

/** Vrai si un niveau de réarmement de plus raccourcirait encore le réarmement. */
export function rearmUpgradeUseful(state: GameState): boolean {
  return rearmTicks(state.rearmLevel + 1) < rearmTicks(state.rearmLevel);
}

/**
 * Gain exact sur `seconds` secondes de jeu, et avance les compteurs d'usage des mécanismes (ne touche pas
 * à l'argent : l'appelant ajoute le gain). Calcul par morceaux : tant qu'un mécanisme ne franchit pas un
 * seuil de niveau, le score d'un passage est constant ; on traite les passages jusqu'au prochain
 * franchissement, puis on recalcule. Le dernier passage inachevé est crédité au prorata (revenu continu).
 * Utilisé par le hors ligne et le simulateur ; tick.ts fait la même chose pas à pas.
 */
export function advance(state: GameState, seconds: number): Num {
  let gain = num(0);
  if (!Number.isFinite(seconds) || seconds <= 0) return gain;
  const result = passageOf(state);
  const period = cycleTicks(result, rearmTicks(state.rearmLevel));
  if (!result.reached || period === null) return gain;
  let remaining = seconds * TICKS_PER_SECOND;
  for (let guard = 0; guard < 100_000 && remaining > 0; guard++) {
    const placed = result.cells.map((c) => placedAt(state, c));
    const perPassage = passageScore(state, result);
    let untilLevelUp = Infinity;
    for (const m of placed) untilLevelUp = Math.min(untilLevelUp, usesToNextLevel(m?.uses ?? 0));
    const full = Math.floor(remaining / period);
    const take = Math.min(untilLevelUp, full);
    if (take >= 1) {
      gain = gain.add(perPassage.mul(take));
      for (const m of placed) if (m !== undefined) m.uses = boundedUses(m.uses + take);
      remaining -= take * period;
    } else {
      // Moins d'un passage entier : crédit continu, comme le revenu/s.
      gain = gain.add(perPassage.mul(remaining / period));
      break;
    }
  }
  return gain;
}
