// Équilibrage (docs/concept.md, « Économie »). Données pures : aucune logique.
// Montants en number ici, convertis en Decimal dans core/economy.ts.

/** Coût du n-ième achat = base × growth^n. */
export interface CostCurve {
  readonly base: number;
  readonly growth: number;
}

export const TICKS_PER_SECOND = 20;

export const COSTS = {
  ball: { base: 10, growth: 1.1 },
  liftLevel: { base: 100, growth: 1.25 },
  gridExpand: { base: 2000, growth: 4 },
  newFloor: { base: 500, growth: 6 },
} as const satisfies Record<string, CostCurve>;

/** Croissance du coût de chaque exemplaire d'une même pièce (base : PIECE_BASE_COST). */
export const PIECE_COST_GROWTH = 1.15;

/** Côté de la grille d'un étage, en cases. */
export const GRID_START_SIZE = 3;
export const GRID_MAX_SIZE = 6;

// PROVISOIRE – réglé à l'étape 7
export const PIECE_BASE_COST = {
  rail: 5,
  virage: 5,
  anneau: 50,
  diviseur: 200,
} as const;

// PROVISOIRE – réglé à l'étape 7
export const BALL_SPEED_CELLS_PER_SECOND = 2;

// PROVISOIRE – réglé à l'étape 7
export const RING_CAPACITY_BALLS_PER_SECOND = 5;

// PROVISOIRE – réglé à l'étape 7
/** Débit de l'ascenseur = level1BallsPerSecond + perLevelBallsPerSecond × (niveau − 1). */
export const LIFT = {
  level1BallsPerSecond: 2,
  perLevelBallsPerSecond: 1,
} as const;

// PROVISOIRE – réglé à l'étape 7
export const DISPENSER_BALLS_PER_SECOND = 1;

// PROVISOIRE – réglé à l'étape 7
/** État d'une nouvelle partie (pièces de monnaie en number, converties dans core/). */
export const START = {
  coins: 20,
  balls: 1,
  liftLevel: 1,
} as const;
