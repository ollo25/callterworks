// Simulateur : un joueur idle (aucun clic) qui achète toujours l'option au meilleur retour sur investissement.
// Calcul analytique (formules de core/economy.ts) : on saute directement au moment où l'achat choisi devient abordable.
// Fonction pure et déterministe : aucun hasard, aucune horloge.
import { GRID_MAX_SIZE } from '../data/balance.ts';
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
import { buy, purchaseCost, type Purchase as ShopPurchase } from '../core/shop.ts';
import { createInitialState, type GameState, type PlacedPiece } from '../core/state.ts';
import { layoutsFor, type Layout } from './layouts.ts';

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

/**
 * ballAndLift : bille et niveau d'ascenseur ensemble, quand les deux limites sont à égalité (sinon aucun
 * des deux ne rapporte seul). floor, grid : nouvel étage ou agrandissement, avec la disposition posée
 * dessus (un étage vide ou une grille agrandie seule ne rapporte rien : le circuit est cassé).
 */
export type PurchaseKind = 'ball' | 'lift' | 'ballAndLift' | 'layout' | 'floor' | 'grid' | 'ring';

export interface Purchase {
  time: number;
  kind: PurchaseKind;
  cost: Num;
  /** Nom de la disposition posée (layout, floor, grid). */
  layout?: string;
  /** Étage concerné (layout, floor, grid). */
  floor?: number;
}

export interface SimOptions {
  /** Durée simulée maximum, en minutes (30 par défaut). */
  maxMinutes?: number;
  /** Dispositions essayées pour un étage de côté donné (layoutsFor par défaut). */
  layoutsFor?: (size: number) => readonly Layout[];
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
  floor?: number;
  layout?: string;
}

function withFloorPieces(state: GameState, f: number, pieces: PlacedPiece[]): GameState {
  return {
    ...state,
    floors: state.floors.map((floor, i) => (i === f ? { size: floor.size, pieces } : floor)),
  };
}

function samePiece(a: PlacedPiece, b: PlacedPiece): boolean {
  return a.pieceId === b.pieceId && a.x === b.x && a.y === b.y && a.rotation === b.rotation;
}

/** Passage de l'étage f à une disposition : les pièces absentes sont retirées (sans remboursement), puis
 * les nouvelles posées dans l'ordre. Seules les pièces à poser sont payées. */
function layoutCandidate(
  state: GameState,
  f: number,
  layout: Layout,
): { cost: Num; next: GameState } {
  const current = state.floors[f]!.pieces;
  const kept = layout.pieces.filter((p) => current.some((c) => samePiece(c, p)));
  const added = layout.pieces.filter((p) => !current.some((c) => samePiece(c, p)));
  let next = withFloorPieces(state, f, [...kept]);
  let cost = num(0);
  for (const p of added) {
    cost = cost.add(pieceCost(next, p.pieceId as BuyablePieceId));
    next = withFloorPieces(next, f, [...next.floors[f]!.pieces, { ...p }]);
  }
  return { cost, next: { ...next, coins: state.coins } };
}

/** État après un achat de core/shop.ts (même effet que dans le jeu), sans toucher à `state`. */
function afterPurchase(state: GameState, p: ShopPurchase): { cost: Num; next: GameState } | null {
  const cost = purchaseCost(state, p);
  const next: GameState = {
    ...state,
    coins: cost,
    floors: state.floors.map((f) => ({ size: f.size, pieces: f.pieces.map((q) => ({ ...q })) })),
  };
  if (buy(next, p) !== 'ok') return null;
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
  const layoutsOf = options.layoutsFor ?? layoutsFor;
  let state = createInitialState();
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
    // Dispositions, agrandissements, étages : toutes les options sont candidates, le score choisit.
    // Un coût = ce qu'il faut réellement payer depuis l'état actuel (pièces à poser seulement).
    const bundle = (kind: PurchaseKind, base: { cost: Num; next: GameState }, f: number): void => {
      for (const layout of layoutsOf(base.next.floors[f]!.size)) {
        const step = layoutCandidate(base.next, f, layout);
        candidates.push({
          kind,
          cost: base.cost.add(step.cost),
          next: step.next,
          floor: f,
          layout: layout.name,
        });
      }
    };
    state.floors.forEach((floor, f) => {
      bundle('layout', { cost: num(0), next: state }, f);
      if (floor.size < GRID_MAX_SIZE) {
        const grid = afterPurchase(state, { kind: 'grid', floor: f });
        if (grid !== null) bundle('grid', grid, f);
      }
    });
    const newFloor = afterPurchase(state, { kind: 'floor' });
    if (newFloor !== null) bundle('floor', newFloor, state.floors.length);
    const ring = afterPurchase(state, { kind: 'ring' });
    if (ring !== null) candidates.push({ kind: 'ring', ...ring });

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
    if (best.c.layout !== undefined) purchase.layout = best.c.layout;
    if (best.c.floor !== undefined) purchase.floor = best.c.floor;
    purchases.push(purchase);
    record();
  }

  return { milestones, purchases, endTime: maxTime, stalledAt, finalState: state };
}
