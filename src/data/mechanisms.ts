// Types de mécanismes (docs/concept.md, « Les mécanismes »). Données pures : aucune logique.
// PROVISOIRE – domino, rampe et levier sont des mécanismes génériques ; les 6 vrais viennent à l'étape 21.
// Durées en ticks entiers (TICKS_PER_SECOND par seconde) : toute la logique du temps est exacte.
import { MECHANISM_BASE_COST } from './balance.ts';

/** Côtés d'une case de la grille, vue de dessus. */
export type Dir = 'N' | 'E' | 'S' | 'W';

export type MechanismId = 'domino' | 'rampe' | 'levier' | 'levierG' | 'fourche' | 'porteET';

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
}

export const MECHANISMS = {
  domino: {
    id: 'domino',
    durationTicks: 10,
    inputs: ['S'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.domino,
    available: true,
  },
  rampe: {
    id: 'rampe',
    durationTicks: 6,
    inputs: ['S'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.rampe,
    available: true,
  },
  // Sortie à angle droit : sert de virage.
  levier: {
    id: 'levier',
    durationTicks: 14,
    inputs: ['S'],
    outputs: ['E'],
    baseCost: MECHANISM_BASE_COST.levier,
    available: true,
  },
  // Virage à gauche (symétrique du levier) : modèle et tests seulement.
  levierG: {
    id: 'levierG',
    durationTicks: 14,
    inputs: ['S'],
    outputs: ['W'],
    baseCost: MECHANISM_BASE_COST.levierG,
    available: false,
  },
  fourche: {
    id: 'fourche',
    durationTicks: 12,
    inputs: ['S'],
    outputs: ['E', 'W'],
    baseCost: MECHANISM_BASE_COST.fourche,
    available: false,
  },
  porteET: {
    id: 'porteET',
    durationTicks: 8,
    inputs: ['E', 'W'],
    outputs: ['N'],
    baseCost: MECHANISM_BASE_COST.porteET,
    available: false,
  },
} as const satisfies Record<MechanismId, Mechanism>;
