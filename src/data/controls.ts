// Touches associées aux actions (valeurs de KeyboardEvent.code). Données pures.
// Manette : table PAD dans data/workbench.ts (A ouvrir, X vendre, B annuler, LB / RB sélection, gâchette droite saisir,
// croix ↑ loupe, croix ↓ peinture, croix → Grande, croix ← livrer, Y garder, gâchette gauche secouer). Arbre : touches 1, 2, 3 (les 3 premiers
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
  /** Livrer la poupée visée ou gardée qui remplit la commande en cours (la plus chère). */
  deliver: ['KeyC'],
  /** Secouer la poupée visée (nœud R3). */
  shake: ['KeyS'],
  /** Ranger la Superbe visée dans sa case de la vitrine (nœud V1) : définitif. */
  showcase: ['KeyE'],
  /** Céder la Superbe demandée au collectionneur (nœud C4). */
  collector: ['KeyD'],
  /** Dans l'ordre : nœud 1, 2, 3 de la liste de l'arbre. */
  buy: ['Digit1', 'Digit2', 'Digit3'],
  /** Acheter la Grande offerte (fiche la-grande.md). */
  grande: ['KeyG'],
} as const;

/**
 * Panneau de l'arbre. T l'ouvre et le ferme (toujours) ; ouvert, les flèches déplacent le curseur, Entrée achète le nœud visé,
 * Échap ferme. Manette : bouton Menu (`PAD.buttons.tree`) l'ouvre et le ferme ; ouvert, la croix déplace, A achète, B ferme.
 */
export const TREE_KEYS = {
  toggle: ['KeyT'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  buy: ['Enter', 'NumpadEnter'],
  close: ['Escape'],
} as const;

/** Paramètre d'adresse de la graine (ex. /?seed=42) : rejoue la même partie. */
export const SEED_PARAM = 'seed';

/**
 * Paramètre d'adresse « partie neuve » (ex. /?neuf) : ne lit ni n'écrit la sauvegarde (tests dans le navigateur). `?seed=N`
 * en fait autant : rejouer une graine ne doit ni charger la partie du joueur ni l'écraser.
 */
export const NEW_GAME_PARAM = 'neuf';

/** Appuis gardés entre deux ticks de logique (au-delà, les suivants sont perdus). */
export const MAX_QUEUED_ACTIONS = 8;

/** Paramètres d'adresse de l'intensité d'accessibilité, de 0 (aucun effet) à 1 (plein) : ?shake=0.5&flash=0. */
export const FEEL_PARAMS = { shake: 'shake', flash: 'flash' } as const;
