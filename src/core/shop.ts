// Achats hors mécanismes : nouvel étage, agrandissement de grille (poser un mécanisme : core/edit.ts, au
// prix de economy.mechanismCost). Pur, testé (tests/shop.test.ts). « Achetable » = comparaison Decimal
// ici, jamais le texte affiché. Après un achat réussi, l'appelant doit appeler invalidateMachine(sim).
import { GRID_MAX_SIZE, GRID_START_SIZE } from '../data/balance.ts';
import {
  floorCost,
  gridExpandCost,
  incomePerSecond,
  rearmCost,
  rearmUpgradeUseful,
  unlockCost,
} from './economy.ts';
import { num, type Num } from './numbers.ts';
import type { GameState } from './state.ts';

export type Purchase =
  /** Étage vide ajouté sous la tour (au-dessus de la tâche finale). */
  | { kind: 'floor' }
  /** +1 de côté pour l'étage `floor`. */
  | { kind: 'grid'; floor: number }
  /** Débloque le prochain mécanisme (UNLOCKS.order). */
  | { kind: 'unlock' }
  /** +1 niveau de réarmement (réarmement plus rapide). */
  | { kind: 'rearm' };

export type BuyResult = 'ok' | 'tooPoor' | 'maxed' | 'noFloor';

export function purchaseCost(state: GameState, p: Purchase): Num {
  switch (p.kind) {
    case 'floor':
      return floorCost(state);
    case 'grid':
      return gridExpandCost(state);
    case 'unlock':
      return unlockCost(state) ?? num(0);
    case 'rearm':
      return rearmCost(state);
  }
}

/** Raison pour laquelle l'achat échouerait, ou 'ok'. Ne modifie rien. */
export function canBuy(state: GameState, p: Purchase): BuyResult {
  if (p.kind === 'grid') {
    const floor = state.floors[p.floor];
    if (floor === undefined) return 'noFloor';
    if (floor.size >= GRID_MAX_SIZE) return 'maxed';
  }
  if (p.kind === 'unlock' && unlockCost(state) === null) return 'maxed';
  if (p.kind === 'rearm' && !rearmUpgradeUseful(state)) return 'maxed';
  return state.coins.gte(purchaseCost(state, p)) ? 'ok' : 'tooPoor';
}

/**
 * Agrandit la grille d'une case de côté. Les mécanismes sont décalés en x pour rester alignés sur la
 * colonne d'entrée/sortie (mid = ⌊size/2⌋) ; la nouvelle rangée est en bas (y = size − 1, côté entrée).
 * Une machine complète devient donc cassée jusqu'à ce que le joueur la reprolonge jusqu'à l'entrée.
 */
function expandGrid(state: GameState, f: number): void {
  const floor = state.floors[f];
  if (floor === undefined) return;
  const dx = Math.floor((floor.size + 1) / 2) - Math.floor(floor.size / 2);
  floor.size += 1;
  for (const m of floor.mechanisms) m.x += dx;
}

/** Applique l'effet sans payer. */
function apply(state: GameState, p: Purchase): void {
  switch (p.kind) {
    case 'floor':
      state.floors.push({ size: GRID_START_SIZE, mechanisms: [] });
      return;
    case 'grid':
      expandGrid(state, p.floor);
      return;
    case 'unlock':
      state.unlocks += 1;
      return;
    case 'rearm':
      state.rearmLevel += 1;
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

/** Copie indépendante (étages et mécanismes copiés ; les Decimal sont immuables). */
export function cloneState(state: GameState): GameState {
  return {
    ...state,
    floors: state.floors.map((f) => ({
      size: f.size,
      mechanisms: f.mechanisms.map((m) => ({ ...m })),
    })),
  };
}

export interface PurchasePreview {
  result: BuyResult;
  cost: Num;
  incomeBefore: Num;
  /** Revenu/s juste après l'achat (avant toute reconstruction de la machine). */
  incomeAfter: Num;
}

/** Effet de l'achat sur le revenu/s, calculé par economy.ts sur une copie. Ne modifie rien. */
export function previewPurchase(state: GameState, p: Purchase): PurchasePreview {
  const result = canBuy(state, p);
  const after = cloneState(state);
  if (result !== 'maxed' && result !== 'noFloor') apply(after, p);
  return {
    result,
    cost: purchaseCost(state, p),
    incomeBefore: incomePerSecond(state),
    incomeAfter: incomePerSecond(after),
  };
}
