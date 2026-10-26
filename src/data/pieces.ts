// Pièces de l'ère 1 (docs/concept.md, « Pièces de l'ère 1 »). Données pures : aucune logique.
// Fusionneur, accélérateur et entonnoir à clous : ajoutés à leur étape du plan.
import { PIECE_BASE_COST, RING_CAPACITY_BALLS_PER_SECOND } from './balance.ts';

/** Côtés d'une case de la grille, vue de dessus. */
export type Dir = 'N' | 'E' | 'S' | 'W';

export type PieceId = 'rail' | 'virage' | 'anneau' | 'diviseur' | 'collecteur';

export type PieceEffect =
  | { readonly kind: 'multiplyValue'; readonly factor: number }
  | { readonly kind: 'multiplyBalls'; readonly factor: number }
  | { readonly kind: 'multiplyLiftLoad'; readonly factor: number }
  | { readonly kind: 'capacity'; readonly ballsPerSecond: number }
  | { readonly kind: 'collect' };

export interface Piece {
  readonly id: PieceId;
  /** Côté d'entrée, orientation de base. */
  readonly entry: Dir;
  /** Côté de sortie, orientation de base ; null = la bille ne ressort pas. */
  readonly exit: Dir | null;
  /** Coût du premier exemplaire ; null = non achetable. */
  readonly baseCost: number | null;
  /** false = ne peut pas être posée par le joueur sur la grille. */
  readonly placeable: boolean;
  /** true = traversable dans les deux sens (sortie → entrée aussi). */
  readonly reversible: boolean;
  /** Liste vide = transporte seulement. */
  readonly effects: readonly PieceEffect[];
}

export const PIECES = {
  rail: {
    id: 'rail',
    entry: 'S',
    exit: 'N',
    baseCost: PIECE_BASE_COST.rail,
    placeable: true,
    reversible: true,
    effects: [],
  },
  virage: {
    id: 'virage',
    entry: 'S',
    exit: 'E',
    baseCost: PIECE_BASE_COST.virage,
    placeable: true,
    reversible: true,
    effects: [],
  },
  anneau: {
    id: 'anneau',
    entry: 'S',
    exit: 'N',
    baseCost: PIECE_BASE_COST.anneau,
    placeable: true,
    reversible: false,
    effects: [
      { kind: 'multiplyValue', factor: 1.5 },
      { kind: 'capacity', ballsPerSecond: RING_CAPACITY_BALLS_PER_SECOND },
    ],
  },
  // Sortie unique : les 2 billes repartent par le même côté.
  diviseur: {
    id: 'diviseur',
    entry: 'S',
    exit: 'N',
    baseCost: PIECE_BASE_COST.diviseur,
    placeable: true,
    reversible: false,
    effects: [
      { kind: 'multiplyBalls', factor: 2 },
      { kind: 'multiplyValue', factor: 0.6 },
      { kind: 'multiplyLiftLoad', factor: 2 },
    ],
  },
  collecteur: {
    id: 'collecteur',
    entry: 'S',
    exit: null,
    baseCost: null,
    placeable: false,
    reversible: false,
    effects: [{ kind: 'collect' }],
  },
} as const satisfies Record<PieceId, Piece>;
