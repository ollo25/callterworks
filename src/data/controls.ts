// Touches associées aux actions (valeurs de KeyboardEvent.code). Données pures.
// Manette : table PAD dans data/workbench.ts (A ouvrir, X vendre, B annuler, LB / RB sélection, gâchette droite saisir,
// croix ↑ loupe, croix ↓ peinture, croix → Grande, Y garder, gâchette gauche secouer). Arbre : touches 1, 2, 3 (les 3 premiers
// nœuds de la liste).

export const KEYS = {
  sell: ['KeyV'],
  open: ['Space', 'KeyO'],
  /** Flèches : vendre (←) et ouvrir (→) ; en mode saisie, déplacer la poupée d'un pas (le core décide). */
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  /** Tab : poupée suivante ; Maj + Tab : précédente. */
  select: ['Tab'],
  /** Entrée : saisit la poupée sélectionnée, puis la pose. */
  grab: ['Enter', 'NumpadEnter'],
  /** Échap : annule le déplacement en cours. */
  cancel: ['Escape'],
  peek: ['KeyL'],
  paint: ['KeyP'],
  /** Garder la poupée visée au coin de garde libre le plus proche (nœud M1). */
  keep: ['KeyR'],
  /** Secouer la poupée visée (nœud R3). */
  shake: ['KeyS'],
  /** Dans l'ordre : nœud 1, 2, 3 de la liste de l'arbre. */
  buy: ['Digit1', 'Digit2', 'Digit3'],
  /** Acheter la Grande offerte (fiche la-grande.md). */
  grande: ['KeyG'],
} as const;

/** Paramètre d'adresse de la graine (ex. /?seed=42) : rejoue la même partie. */
export const SEED_PARAM = 'seed';

/** Appuis gardés entre deux ticks de logique (au-delà, les suivants sont perdus). */
export const MAX_QUEUED_ACTIONS = 8;

/** Paramètres d'adresse de l'intensité d'accessibilité, de 0 (aucun effet) à 1 (plein) : ?shake=0.5&flash=0. */
export const FEEL_PARAMS = { shake: 'shake', flash: 'flash' } as const;
