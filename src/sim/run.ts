// Robots du simulateur (étape 24) : deux joueurs idle qui n'achètent que des décisions (src/sim/builder.ts).
// - naïf : achète toujours l'action la moins chère possible (jamais de remplacement) ;
// - stratégie : meilleur gain de revenu/s par coût, avec un peu d'anticipation pour les déblocages, les
//   grilles et les étages (leur gain est celui du meilleur achat qu'ils rendent possible).
// Calcul analytique (formules de core/economy.ts, gain exact par morceaux avec les niveaux à l'usage) ;
// pur et déterministe : aucun hasard, aucune horloge.
import { advance, cycleSeconds, incomePerSecond, levelOfUses } from '../core/economy.ts';
import { LEVELS } from '../data/balance.ts';
import { num, type Num } from '../core/numbers.ts';
import { createInitialState, type GameState } from '../core/state.ts';
import { rearmTicks } from '../core/timing.ts';
import {
  actionsOf,
  apply,
  costOf,
  describe,
  incomeAfter,
  stateAfter,
  type Action,
} from './builder.ts';

export type RobotId = 'naif' | 'strategie';

export interface Snapshot {
  /** Minutes de jeu. */
  minute: number;
  income: Num;
  unlocks: number;
  rearmLevel: number;
  rearmTicks: number;
  floors: number;
  gridSize: number;
  mechanisms: number;
  purchases: number;
  /** Dernier achat avant ce point. */
  last: string;
}

export interface RobotRun {
  robot: RobotId;
  snapshots: Snapshot[];
  finalState: GameState;
  purchases: number;
  /** Instants (secondes) de chaque achat, dans l'ordre. */
  purchaseTimes: number[];
  /** Instant du premier achat ; null s'il n'y en a pas. */
  firstPurchase: number | null;
  /** Plus longue période sans aucun achat, du début à la fin de la partie, tous types compris. */
  longestGap: { start: number; end: number };
  /** Instant de chaque déblocage (levier, ballon, seau, cloche, dans l'ordre d'achat). */
  unlockTimes: number[];
  /** Premier instant où un mécanisme est au niveau laiton, puis or (précision : MAX_CHUNK secondes). */
  firstBrass: number | null;
  firstGold: number | null;
}

/** Instants du rapport, en minutes. */
export const CHECKPOINT_MINUTES = [1, 5, 10, 15] as const;

/** Plus petit coût pris en compte (un remplacement peut rembourser plus qu'il ne coûte). */
const MIN_COST = num(0.01);
const ZERO = num(0);
/** Garde-fou : nombre maximal d'achats par partie simulée. */
const MAX_STEPS = 2000;

/** Plus grand nombre de déclenchements d'un mécanisme posé. */
function topUses(state: GameState): number {
  return Math.max(0, ...state.floors.flatMap((f) => f.mechanisms.map((m) => m.uses)));
}

function snapshot(state: GameState, minute: number, purchases: number, last: string): Snapshot {
  const first = state.floors[0];
  return {
    minute,
    income: incomePerSecond(state),
    unlocks: state.unlocks,
    rearmLevel: state.rearmLevel,
    rearmTicks: rearmTicks(state.rearmLevel),
    floors: state.floors.length,
    gridSize: first?.size ?? 0,
    mechanisms: state.floors.reduce((n, f) => n + f.mechanisms.length, 0),
    purchases,
    last,
  };
}

/** Naïf : l'action la moins chère. */
function chooseNaive(state: GameState): Action | null {
  let best: Action | null = null;
  let bestCost = num(Infinity);
  for (const action of actionsOf(state, false)) {
    const cost = costOf(state, action);
    if (cost.lt(bestCost)) {
      best = action;
      bestCost = cost;
    }
  }
  return best;
}

/** Le plus grand de deux montants. */
const maxNum = (a: Num, b: Num): Num => (a.gt(b) ? a : b);

/** Valeur d'une action : gain de revenu/s par pièce dépensée ; un déblocage, une grille ou un étage valent
 * le meilleur achat qu'ils rendent possible (gain et coût cumulés). */
function ratioOf(state: GameState, action: Action, income: Num): Num {
  const cost = maxNum(MIN_COST, costOf(state, action));
  if (!cost.isFinite()) return ZERO;
  if (action.kind === 'floor' || (action.kind === 'unlock' && state.unlocks > 0)) {
    const next = stateAfter(state, action);
    if (next === null) return ZERO;
    let best = ZERO;
    for (const follow of actionsOf(next, true)) {
      if (follow.kind === 'unlock' || follow.kind === 'grid' || follow.kind === 'floor') continue;
      const after = incomeAfter(next, follow);
      if (after === null) continue;
      const total = cost.add(maxNum(MIN_COST, costOf(next, follow)));
      best = maxNum(best, after.sub(income).div(total));
    }
    return best;
  }
  const after = incomeAfter(state, action);
  return after === null ? ZERO : after.sub(income).div(cost);
}

function chooseStrategy(state: GameState): Action | null {
  const income = incomePerSecond(state);
  let best: Action | null = null;
  let bestRatio = ZERO;
  let bestCost = num(Infinity);
  for (const action of actionsOf(state, true)) {
    const ratio = ratioOf(state, action, income);
    const cost = costOf(state, action);
    if (ratio.gt(bestRatio) || (ratio.eq(bestRatio) && ratio.gt(0) && cost.lt(bestCost))) {
      best = action;
      bestRatio = ratio;
      bestCost = cost;
    }
  }
  return best;
}

/** Joue `minutes` minutes de jeu avec le robot ; rapport aux instants CHECKPOINT_MINUTES. */
export function runRobot(robot: RobotId, minutes = 15): RobotRun {
  const state = createInitialState();
  const choose = robot === 'naif' ? chooseNaive : chooseStrategy;
  const end = minutes * 60;
  const checkpoints = CHECKPOINT_MINUTES.filter((m) => m <= minutes);
  const snapshots: Snapshot[] = [];
  let t = 0;
  let purchases = 0;
  let last = '—';
  let next = 0;
  const purchaseTimes: number[] = [];
  const unlockTimes: number[] = [];
  let firstBrass: number | null = null;
  let firstGold: number | null = null;

  /** Laisse passer `seconds` secondes (gain exact par morceaux), en notant les points du rapport. */
  const elapse = (seconds: number): void => {
    let remaining = seconds;
    while (remaining > 1e-9) {
      const target = next < checkpoints.length ? (checkpoints[next] as number) * 60 : end;
      const dt = Math.min(remaining, Math.max(0, target - t));
      if (dt > 0) {
        const topBefore = topUses(state);
        const period = cycleSeconds(state);
        state.coins = state.coins.add(advance(state, dt));
        // Instant du premier laiton / or : le mécanisme le plus usé franchit le seuil après
        // (seuil − usage) passages, la machine ne changeant pas pendant ce laps de temps.
        const topAfter = topUses(state);
        const levels = LEVELS.thresholds;
        if (period !== null) {
          if (firstBrass === null && levelOfUses(topAfter) >= 1) {
            firstBrass = t + Math.max(0, ((levels[0] ?? 0) - topBefore) * period);
          }
          if (firstGold === null && levelOfUses(topAfter) >= 2) {
            firstGold = t + Math.max(0, ((levels[1] ?? 0) - topBefore) * period);
          }
        }
        t += dt;
        remaining -= dt;
      }
      if (next < checkpoints.length && t >= (checkpoints[next] as number) * 60 - 1e-9) {
        snapshots.push(snapshot(state, checkpoints[next] as number, purchases, last));
        next++;
      } else if (dt <= 0) {
        break;
      }
    }
  };

  for (let step = 0; step < MAX_STEPS && t < end; step++) {
    const action = choose(state);
    if (action === null) break;
    const cost = costOf(state, action);
    const missing = cost.sub(state.coins);
    if (missing.gt(0)) {
      const income = incomePerSecond(state);
      if (income.lte(0)) break;
      // Durée d'attente (secondes) : seule conversion en number, ce n'est pas un montant.
      elapse(Math.min(end - t, missing.div(income).toNumber()));
      if (t >= end) break;
    }
    if (!apply(state, action)) {
      // Refus malgré l'argent (arrondi) : on laisse passer un instant.
      elapse(Math.min(end - t, 1));
      continue;
    }
    purchases++;
    purchaseTimes.push(t);
    if (action.kind === 'unlock') unlockTimes.push(t);
    last = describe(action);
  }
  elapse(end - t);
  let longestGap = { start: 0, end: 0 };
  let from = 0;
  for (const at of [...purchaseTimes, end]) {
    if (at - from > longestGap.end - longestGap.start) longestGap = { start: from, end: at };
    from = at;
  }
  return {
    robot,
    snapshots,
    finalState: state,
    purchases,
    purchaseTimes,
    firstPurchase: purchaseTimes[0] ?? null,
    longestGap,
    unlockTimes,
    firstBrass,
    firstGold,
  };
}
