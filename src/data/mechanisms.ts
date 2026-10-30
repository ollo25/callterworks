// Types de mécanismes (docs/concept.md, « Les mécanismes »). Données pures : aucune logique.
// Durées en ticks entiers (TICKS_PER_SECOND par seconde) : toute la logique du temps est exacte.
// Orientation de base : entrée au sud, sortie au nord (tout droit) ; le levier sort à l'est (virage).
// Une instance peut être tournée (rotation) et en miroir (est ↔ ouest, avant la rotation).
import { BELL_BONUS, MECHANISM_BASE_COST } from './balance.ts';

/** Côtés d'une case de la grille, vue de dessus. */
export type Dir = 'N' | 'E' | 'S' | 'W';

export type MechanismId =
  'domino' | 'rampe' | 'levier' | 'seau' | 'ballon' | 'cloche' | 'fourche' | 'porteET';

export interface Mechanism {
  readonly id: MechanismId;
  /** Ticks entre le déclenchement du mécanisme et le déclenchement de ses sorties (≥ 1). */
  readonly durationTicks: number;
  /** Côtés d'entrée, orientation de base. Plusieurs entrées = toutes doivent arriver (porte ET). */
  readonly inputs: readonly Dir[];
  /** Côtés de sortie, orientation de base. Plusieurs sorties = branches parallèles (fourche). */
  readonly outputs: readonly Dir[];
  /** Coût du premier exemplaire. */
  readonly baseCost: number;
  /** false = existe dans le modèle et les tests, mais ne se pose pas encore dans le jeu. */
  readonly available: boolean;
  /** Facteur appliqué au score du passage pour chaque exemplaire déclenché (1 = aucun effet). */
  readonly scoreMultiplier: number;
}

export const MECHANISMS = {
  // Le moins cher : tout droit.
  domino: {
    id: 'domino',
    durationTicks: 10,
    inputs: ['S'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.domino,
    available: true,
    scoreMultiplier: 1,
  },
  // Bille sur rampe : rapide, transport.
  rampe: {
    id: 'rampe',
    durationTicks: 6,
    inputs: ['S'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.rampe,
    available: true,
    scoreMultiplier: 1,
  },
  // Virage à 90° (à droite ; en miroir : à gauche).
  levier: {
    id: 'levier',
    durationTicks: 14,
    inputs: ['S'],
    outputs: ['E'],
    baseCost: MECHANISM_BASE_COST.levier,
    available: true,
    scoreMultiplier: 1,
  },
  // Seau qui se remplit : lent (style « grande cascade »).
  seau: {
    id: 'seau',
    durationTicks: 30,
    inputs: ['S'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.seau,
    available: true,
    scoreMultiplier: 1,
  },
  ballon: {
    id: 'ballon',
    durationTicks: 20,
    inputs: ['S'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.ballon,
    available: true,
    scoreMultiplier: 1,
  },
  // Amplificateur : chaque cloche déclenchée multiplie le score du passage.
  cloche: {
    id: 'cloche',
    durationTicks: 8,
    inputs: ['S'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.cloche,
    available: true,
    scoreMultiplier: 1 + BELL_BONUS,
  },
  fourche: {
    id: 'fourche',
    durationTicks: 12,
    inputs: ['S'],
    outputs: ['E', 'W'],
    baseCost: MECHANISM_BASE_COST.fourche,
    available: false,
    scoreMultiplier: 1,
  },
  porteET: {
    id: 'porteET',
    durationTicks: 8,
    inputs: ['E', 'W'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.porteET,
    available: false,
    scoreMultiplier: 1,
  },
} as const satisfies Record<MechanismId, Mechanism>;
