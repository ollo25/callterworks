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
  // PROVISOIRE – réglé à l'étape 13b
  ringCapacity: { base: 300, growth: 3 },
} as const satisfies Record<string, CostCurve>;

/** Croissance du coût de chaque exemplaire d'une même pièce (base : PIECE_BASE_COST). */
export const PIECE_COST_GROWTH = 1.15;

/** Côté de la grille d'un étage, en cases. */
export const GRID_START_SIZE = 3;
export const GRID_MAX_SIZE = 6;

// Réglé à l'étape 7 (simulateur)
export const PIECE_BASE_COST = {
  rail: 2,
  virage: 2,
  anneau: 10,
  diviseur: 1200,
} as const;

// Réglage de sensation, pas levier de rythme (choisi à l'œil avec ?speed=X).
// Il change le temps de cycle, donc l'économie : le rythme se règle avec les coûts, l'ascenseur et START.
export const BALL_SPEED_CELLS_PER_SECOND = 0.6;

// Réglé à l'étape 7 (simulateur)
export const RING_CAPACITY_BALLS_PER_SECOND = 30;

// PROVISOIRE – réglé à l'étape 13b
/** Billes/s ajoutées à la capacité de chaque anneau par niveau d'amélioration. */
export const RING_CAPACITY_PER_LEVEL = 10;

// Réglé à l'étape 7 (simulateur)
/** Débit de l'ascenseur = level1BallsPerSecond + perLevelBallsPerSecond × (niveau − 1). */
export const LIFT = {
  level1BallsPerSecond: 6,
  perLevelBallsPerSecond: 8,
} as const;

// PROVISOIRE – réglé à l'étape 13b
/** Billes lâchées au clic (un seul trajet) en jeu en même temps, copies du diviseur comprises. */
export const BONUS_BALLS_MAX = 5;

// PROVISOIRE – réglé à l'étape 7
export const DISPENSER_BALLS_PER_SECOND = 1;

// Réglé à l'étape 7 (simulateur)
/** État d'une nouvelle partie (pièces de monnaie en number, converties dans core/). */
export const START = {
  coins: 4,
  balls: 1,
  liftLevel: 1,
  /** Niveaux d'amélioration de capacité de l'anneau. */
  ringLevel: 0,
  /** Étages vides de taille GRID_START_SIZE. */
  floors: 1,
} as const;
