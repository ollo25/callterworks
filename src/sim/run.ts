// Simulateur : un joueur idle (aucun clic) qui achète toujours l'option au meilleur retour sur investissement.
// Calcul analytique (formules de core/economy.ts) : on saute directement au moment où l'achat choisi devient abordable.
// Fonction pure et déterministe : aucun hasard, aucune horloge.
import {
  ballCost,
  incomePerSecond,
  liftCost,
  pieceCost,
  throughput,
  type BuyablePieceId,
  type ThroughputLimit,
} from '../core/economy.ts';
import { num, type Num } from '../core/numbers.ts';
import { createInitialState, type GameState, type PlacedPiece } from '../core/state.ts';
import { LAYOUTS, type Layout } from './layouts.ts';

export type MilestoneId =
  | 'secondBall'
  | 'firstRing'
  | 'firstLiftLevel'
  | 'liftSaturated'
  | 'firstSplitter'
  | 'income10'
  | 'income100'
  | 'income1k';

export const MILESTONE_LABELS: Record<MilestoneId, string> = {
  secondBall: '2e bille',
  firstRing: '1er anneau',
  firstLiftLevel: '1er niveau d’ascenseur',
  liftSaturated: 'ascenseur saturé',
  firstSplitter: '1er diviseur',
  income10: 'revenu ≥ 10/s',
  income100: 'revenu ≥ 100/s',
  income1k: 'revenu ≥ 1 K/s',
};

const MILESTONE_ORDER = Object.keys(MILESTONE_LABELS) as MilestoneId[];

export interface Milestone {
  id: MilestoneId;
  /** Secondes depuis le début de la partie. */
  time: number;
  income: Num;
  limit: ThroughputLimit;
}

/** ballAndLift : bille et niveau d'ascenseur ensemble, quand les deux limites sont à égalité (sinon aucun des deux ne rapporte seul). */
export type PurchaseKind = 'ball' | 'lift' | 'ballAndLift' | 'layout';

export interface Purchase {
  time: number;
  kind: PurchaseKind;
  cost: Num;
  /** Nom de la disposition, pour kind = 'layout'. */
  layout?: string;
}

export interface SimOptions {
  /** Durée simulée maximum, en minutes (30 par défaut). */
  maxMinutes?: number;
  /** Dispositions essayées dans l'ordre (LAYOUTS par défaut). */
  layouts?: readonly Layout[];
}

export interface SimResult {
  /** Paliers atteints, dans l'ordre chronologique. */
  milestones: Milestone[];
  purchases: Purchase[];
  /** Temps simulé à la fin, en secondes (= durée maximum). */
  endTime: number;
  /** Moment où plus aucun achat ne fait gagner de revenu ; null si le robot achète jusqu'au bout. */
  stalledAt: number | null;
  finalState: GameState;
}

interface Candidate {
  kind: PurchaseKind;
  cost: Num;
  next: GameState;
  layoutIndex?: number;
}

function withFloorPieces(state: GameState, pieces: PlacedPiece[]): GameState {
  const [first, ...rest] = state.floors;
  return { ...state, floors: [{ size: first!.size, pieces }, ...rest] };
}

function samePiece(a: PlacedPiece, b: PlacedPiece): boolean {
  return a.pieceId === b.pieceId && a.x === b.x && a.y === b.y && a.rotation === b.rotation;
}

/** Passage à une disposition : les pièces absentes sont retirées (sans remboursement), puis les nouvelles posées dans l'ordre. */
function layoutCandidate(state: GameState, layout: Layout): { cost: Num; next: GameState } {
  const current = state.floors[0]!.pieces;
  const kept = layout.pieces.filter((p) => current.some((c) => samePiece(c, p)));
  const added = layout.pieces.filter((p) => !current.some((c) => samePiece(c, p)));
  let next = withFloorPieces(state, [...kept]);
  let cost = num(0);
  for (const p of added) {
    cost = cost.add(pieceCost(next, p.pieceId as BuyablePieceId));
    next = withFloorPieces(next, [...next.floors[0]!.pieces, { ...p }]);
  }
  return { cost, next: { ...next, coins: state.coins } };
}

function hasPiece(state: GameState, pieceId: string): boolean {
  return state.floors.some((f) => f.pieces.some((p) => p.pieceId === pieceId));
}

/** Une bille de plus ne rapporte rien parce que l'ascenseur est plein (égalité billes = ascenseur comprise). */
function liftBlocksNextBall(state: GameState, income: Num): boolean {
  const next = { ...state, balls: state.balls + 1 };
  return throughput(next).limit === 'lift' && incomePerSecond(next).lte(income);
}

function reached(id: MilestoneId, state: GameState, income: Num, limit: ThroughputLimit): boolean {
  switch (id) {
    case 'secondBall':
      return state.balls >= 2;
    case 'firstRing':
      return hasPiece(state, 'anneau');
    case 'firstLiftLevel':
      return state.liftLevel >= 2;
    case 'liftSaturated':
      return limit === 'lift' || liftBlocksNextBall(state, income);
    case 'firstSplitter':
      return hasPiece(state, 'diviseur');
    case 'income10':
      return income.gte(10);
    case 'income100':
      return income.gte(100);
    case 'income1k':
      return income.gte(1000);
  }
}

export function runSimulation(options: SimOptions = {}): SimResult {
  const maxTime = (options.maxMinutes ?? 30) * 60;
  const layouts = options.layouts ?? LAYOUTS;
  let state = createInitialState();
  let layoutIndex = -1;
  let time = 0;
  const milestones: Milestone[] = [];
  const purchases: Purchase[] = [];
  const done = new Set<MilestoneId>();

  const record = (): void => {
    const income = incomePerSecond(state);
    const { limit } = throughput(state);
    for (const id of MILESTONE_ORDER) {
      if (!done.has(id) && reached(id, state, income, limit)) {
        done.add(id);
        milestones.push({ id, time, income, limit });
      }
    }
  };
  record();

  let stalledAt: number | null = null;
  for (;;) {
    const income = incomePerSecond(state);

    const candidates: Candidate[] = [
      { kind: 'ball', cost: ballCost(state), next: { ...state, balls: state.balls + 1 } },
      { kind: 'lift', cost: liftCost(state), next: { ...state, liftLevel: state.liftLevel + 1 } },
      {
        kind: 'ballAndLift',
        cost: ballCost(state).add(liftCost(state)),
        next: { ...state, balls: state.balls + 1, liftLevel: state.liftLevel + 1 },
      },
    ];
    // Dispositions suivantes qui rapportent plus, toutes candidates (le score choisit) : depuis 9b, la
    // colonne de rails rapporte à peine plus qu'un étage cassé et ne doit pas masquer l'anneau.
    // Les dispositions traversées sont payées aussi.
    let walk = state;
    let total = num(0);
    for (let i = layoutIndex + 1; i < layouts.length; i++) {
      const step = layoutCandidate(walk, layouts[i]!);
      total = total.add(step.cost);
      walk = step.next;
      if (incomePerSecond(walk).gt(income)) {
        candidates.push({ kind: 'layout', cost: total, next: walk, layoutIndex: i });
      }
    }

    let best: { c: Candidate; wait: number; score: number } | null = null;
    for (const c of candidates) {
      const gain = incomePerSecond(c.next).sub(income);
      if (gain.lte(0)) continue;
      const wait = Math.max(0, c.cost.sub(state.coins).div(income).toNumber());
      const score = wait + c.cost.div(gain).toNumber();
      if (best === null || score < best.score) best = { c, wait, score };
    }
    if (best === null) {
      stalledAt = time;
      break;
    }
    if (time + best.wait > maxTime) break;

    time += best.wait;
    const coins = state.coins.add(income.mul(best.wait)).sub(best.c.cost);
    state = { ...best.c.next, coins: coins.lt(0) ? num(0) : coins };
    const purchase: Purchase = { time, kind: best.c.kind, cost: best.c.cost };
    if (best.c.layoutIndex !== undefined) {
      layoutIndex = best.c.layoutIndex;
      purchase.layout = layouts[layoutIndex]!.name;
    }
    purchases.push(purchase);
    record();
  }

  return { milestones, purchases, endTime: maxTime, stalledAt, finalState: state };
}
