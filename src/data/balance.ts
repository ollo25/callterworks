// Équilibrage (docs/concept.md, « Économie d'un passage »). Données pures : aucune logique.
// Montants en number ici, convertis en Decimal dans core/economy.ts. Durées en ticks entiers.

/** Coût du n-ième achat = base × growth^n. */
export interface CostCurve {
  readonly base: number;
  readonly growth: number;
}

export const TICKS_PER_SECOND = 20;

// PROVISOIRE – réglé à l'étape 24
export const COSTS = {
  gridExpand: { base: 2000, growth: 4 },
  newFloor: { base: 150, growth: 6 },
} as const satisfies Record<string, CostCurve>;

/** Croissance du coût de chaque exemplaire d'un même mécanisme (base : MECHANISM_BASE_COST). */
export const MECHANISM_COST_GROWTH = 1.15;

// PROVISOIRE – réglé à l'étape 24
export const MECHANISM_BASE_COST = {
  domino: 2,
  rampe: 3,
  levier: 5,
  ballon: 8,
  seau: 12,
  cloche: 20,
  fourche: 50,
  porteET: 50,
} as const;

// PROVISOIRE – réglé à l'étape 24
/** Chaque cloche déclenchée dans un passage multiplie le score par (1 + BELL_BONUS). */
export const BELL_BONUS = 0.2;

/** Côté de la grille d'un étage, en cases. */
export const GRID_START_SIZE = 3;
export const GRID_MAX_SIZE = 6;

// PROVISOIRE – réglé à l'étape 24
/** Délais fixes de la tour, en ticks. */
export const TIMING = {
  /** Du déclencheur (en haut) à l'entrée de l'étage du haut. */
  triggerTicks: 4,
  /** De la sortie d'un étage à l'entrée de l'étage suivant (chute dans le tube). */
  floorFallTicks: 6,
  /** De la sortie du dernier étage à la tâche finale. */
  taskFallTicks: 6,
  /** Du déclenchement de la tâche à la relance du déclencheur (réarmement). */
  rearmTicks: 20,
} as const;

// PROVISOIRE – réglé à l'étape 24
/**
 * Score d'un passage = baseScore × longueur × variété × combos × niveaux.
 * variété = 1 + varietyBonus × (types différents − 1) ; combos = 1 + comboBonus × (ticks où au moins
 * 2 mécanismes se déclenchent ensemble).
 */
export const SCORE = {
  baseScore: 1,
  varietyBonus: 0.5,
  comboBonus: 0.25,
} as const;

/** État d'une nouvelle partie (monnaie en number, convertie dans core/). */
export const START = {
  coins: 0,
  /** Étages de taille GRID_START_SIZE. */
  floors: 1,
  /** Machine minimale posée sur l'étage du haut : une colonne de dominos, entrée au sud, sortie au nord. */
  machine: [
    { id: 'domino', x: 1, y: 2, rotation: 0, mirror: false },
    { id: 'domino', x: 1, y: 1, rotation: 0, mirror: false },
    { id: 'domino', x: 1, y: 0, rotation: 0, mirror: false },
  ],
} as const;

/** Orientation automatique de la pose : points gagnés par liaison (à égalité, la rotation demandée est gardée). */
export const AUTO_ORIENT = {
  /** Une entrée reçoit une sortie voisine (ou l'entrée de l'étage, côté S). */
  linkInput: 10,
  /** Une sortie atteint une entrée voisine (ou la sortie de l'étage, côté N). */
  linkOutput: 4,
  /** Sans liaison, la sortie rapproche de la sortie de l'étage. */
  towardExit: 1,
} as const;
