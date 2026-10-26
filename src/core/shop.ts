// Achats hors pièces : bille, ascenseur, nouvel étage, agrandissement de grille, capacité de l'anneau.
// Pur, testé (tests/shop.test.ts). « Achetable » = comparaison Decimal ici, jamais le texte affiché.
// Après un achat réussi de 'floor', 'grid' ou 'ring', l'appelant doit appeler invalidateRoutes(sim).
import { GRID_MAX_SIZE, GRID_START_SIZE } from '../data/balance.ts';
import {
  ballCost,
  floorCost,
  gridExpandCost,
  incomePerSecond,
  liftCost,
  ringCapacityCost,
  throughput,
  type ThroughputLimit,
} from './economy.ts';
import { DEFAULT_KINEMATICS, type Kinematics } from './motion.ts';
import type { Num } from './numbers.ts';
import type { GameState } from './state.ts';

export type Purchase =
  | { kind: 'ball' }
  | { kind: 'lift' }
  /** Étage vide ajouté sous la tour (au-dessus du collecteur). */
  | { kind: 'floor' }
  /** +1 de côté pour l'étage `floor`. */
  | { kind: 'grid'; floor: number }
  | { kind: 'ring' };

export type BuyResult = 'ok' | 'tooPoor' | 'maxed' | 'noFloor';

export function purchaseCost(state: GameState, p: Purchase): Num {
  switch (p.kind) {
    case 'ball':
      return ballCost(state);
    case 'lift':
      return liftCost(state);
    case 'floor':
      return floorCost(state);
    case 'grid':
      return gridExpandCost(state);
    case 'ring':
      return ringCapacityCost(state);
  }
}

/** Raison pour laquelle l'achat échouerait, ou 'ok'. Ne modifie rien. */
export function canBuy(state: GameState, p: Purchase): BuyResult {
  if (p.kind === 'grid') {
    const floor = state.floors[p.floor];
    if (floor === undefined) return 'noFloor';
    if (floor.size >= GRID_MAX_SIZE) return 'maxed';
  }
  return state.coins.gte(purchaseCost(state, p)) ? 'ok' : 'tooPoor';
}

/**
 * Agrandit la grille d'une case de côté. Les pièces sont décalées en x pour rester alignées sur la
 * colonne d'entrée/sortie (mid = ⌊size/2⌋) ; la nouvelle rangée est en bas (y = size − 1, côté entrée).
 * Un circuit complet devient donc cassé jusqu'à ce que le joueur le reprolonge jusqu'à l'entrée.
 */
function expandGrid(state: GameState, f: number): void {
  const floor = state.floors[f];
  if (floor === undefined) return;
  const dx = Math.floor((floor.size + 1) / 2) - Math.floor(floor.size / 2);
  floor.size += 1;
  for (const p of floor.pieces) p.x += dx;
}

/** Applique l'effet sans payer. */
function apply(state: GameState, p: Purchase): void {
  switch (p.kind) {
    case 'ball':
      state.balls += 1;
      return;
    case 'lift':
      state.liftLevel += 1;
      return;
    case 'floor':
      state.floors.push({ size: GRID_START_SIZE, pieces: [] });
      return;
    case 'grid':
      expandGrid(state, p.floor);
      return;
    case 'ring':
      state.ringLevel += 1;
      return;
  }
}

export function buy(state: GameState, p: Purchase): BuyResult {
  const result = canBuy(state, p);
  if (result !== 'ok') return result;
  state.coins = state.coins.sub(purchaseCost(state, p));
  apply(state, p);
  return 'ok';
}

/** Copie indépendante (étages et pièces copiés ; les Decimal sont immuables). */
function cloneState(state: GameState): GameState {
  return {
    ...state,
    floors: state.floors.map((f) => ({ size: f.size, pieces: f.pieces.map((p) => ({ ...p })) })),
  };
}

export interface PurchasePreview {
  result: BuyResult;
  cost: Num;
  incomeBefore: Num;
  /** Revenu/s juste après l'achat (avant toute reconstruction du circuit). */
  incomeAfter: Num;
  /** Limite de débit active après l'achat. */
  limitAfter: ThroughputLimit;
}

/** Effet de l'achat sur le revenu/s, calculé par economy.ts sur une copie. Ne modifie rien. */
export function previewPurchase(
  state: GameState,
  p: Purchase,
  k: Kinematics = DEFAULT_KINEMATICS,
): PurchasePreview {
  const result = canBuy(state, p);
  const cost = purchaseCost(state, p);
  const incomeBefore = incomePerSecond(state, k);
  const after = cloneState(state);
  if (result !== 'maxed' && result !== 'noFloor') apply(after, p);
  return {
    result,
    cost,
    incomeBefore,
    incomeAfter: incomePerSecond(after, k),
    limitAfter: throughput(after, k).limit,
  };
}
