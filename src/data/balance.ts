// Équilibrage de la boucle de base (fiche docs/mecaniques/boucle-de-base.md, révision 2). Données pures.
// Toutes ces valeurs sont des cibles de départ : l'équilibreur les règle au simulateur.

/**
 * Notes visibles d'une poupée (indice 1 à 5 = position + 1) : nom affiché, facteur de prix et poids du tirage
 * (somme = 1). Le poids ne change pas le contenu : seulement la fréquence de la note.
 */
export const NOTES = [
  { name: 'Abîmée', factor: 0.4, weight: 0.2 },
  { name: 'Ordinaire', factor: 0.7, weight: 0.2 },
  { name: 'Belle', factor: 1, weight: 0.25 },
  { name: 'Très belle', factor: 1.3, weight: 0.25 },
  { name: 'Superbe', factor: 2, weight: 0.1 },
] as const;

/** Valeur de base de la couche d : `base × growth^(d−1)`. */
export const DOLL_VALUE = { base: 10, growth: 1.6 } as const;

/** Dernière couche (« le cœur ») : elle ne contient jamais de poupée. */
export const MAX_LAYER = 5;

/**
 * Probabilités du contenu, par couche (position 0 = couche 1). Chaque ligne somme à 1.
 * Le trésor n'existe qu'au cœur. Ces valeurs servent au tirage ET à l'affichage : aucune correction cachée.
 */
export const CONTENT_ODDS = [
  { doll: 0.65, coins: 0.3, treasure: 0, trap: 0, empty: 0.05 },
  { doll: 0.65, coins: 0.2, treasure: 0, trap: 0.06, empty: 0.09 },
  { doll: 0.62, coins: 0.16, treasure: 0, trap: 0.08, empty: 0.14 },
  { doll: 0.62, coins: 0.12, treasure: 0, trap: 0, empty: 0.26 },
  { doll: 0, coins: 0.3, treasure: 0.22, trap: 0, empty: 0.48 },
] as const;

/**
 * Piège (fiche docs/mecaniques/piege.md) : amende = arrondi(`fine` × base(couche)), jamais de dette (on retire au plus
 * l'argent possédé). Tiré avant le vide dans le même tirage : poupées, pièces et trésors ne changent pas pour une graine.
 */
export const TRAP = { fine: 0.6 } as const;

/** Pièces trouvées : entier uniforme entre `min × base(d)` et `max × base(d)` (arrondis, bornes incluses). */
export const COINS_RANGE = { min: 0.4, max: 0.8 } as const;

/** Trésor du cœur : entier uniforme entre `min × base(MAX_LAYER)` et `max × base(MAX_LAYER)` (arrondis). */
export const TREASURE_RANGE = { min: 2.4, max: 4.0 } as const;

/**
 * Tapis de livraison : une poupée toutes les `intervalSeconds`, dans une file de `queueSize` places.
 * `instantWhenEmpty` : option de MESURE du simulateur (fiche progression-15-min §3.2) : si le socle et la file sont
 * vides, la poupée suivante est livrée tout de suite. Jamais activée en jeu (défaut faux).
 */
export const DELIVERY: {
  readonly intervalSeconds: number;
  readonly queueSize: number;
  readonly startQueue: number;
  readonly instantWhenEmpty: boolean;
} = { intervalSeconds: 3.6, queueSize: 3, startQueue: 2, instantWhenEmpty: false };

/**
 * Loupe (fiche loupe.md) : charges au départ, maximum, poupées posées entre deux recharges, et dernière couche où l'on
 * peut regarder (le cœur ne se regarde jamais). Les paliers de la boutique changent `max` et `rechargeDolls`.
 */
export const LOUPE = { startCharges: 3, max: 3, rechargeDolls: 8, lastPeekLayer: 4 } as const;

/** Simulateur : poupées par stratégie, graine fixe, temps de décision du joueur par choix (s). */
export const SIM = { dolls: 10000, seed: 20261107, decisionSeconds: 0.8 } as const;

/**
 * Mode progression du simulateur (fiche progression-15-min §6) : durée (min), nombre de graines (graine de base + 0..N−1),
 * temps de lecture ajouté quand le joueur se sert d'un outil (s).
 */
export const SIM_PROGRESS = {
  minutes: 15,
  seeds: 20,
  toolReadSeconds: 0.4,
  /** Minutes (de jeu) où l'on relève les pièces gagnées, et durée (min) des tranches de rythme qui s'y terminent. */
  checkpointMinutes: [3, 6, 9, 12, 15],
  sliceMinutes: 3,
  /** Gain minimal (pièces) d'une charge de loupe pour la dépenser quand la loupe n'est pas pleine (fiche loupe.md §5). */
  peekGainThreshold: 8,
} as const;

/**
 * Profils de joueur (fiche §6.1) : temps de décision depuis l'étiquette (s), écourte les animations, stratégie forcée.
 */
export const PLAYER_PROFILES = {
  pose: { decisionSeconds: 0.8, rushes: false },
  lent: { decisionSeconds: 1.5, rushes: false },
  presse: { decisionSeconds: 0.8, rushes: true },
  marteleur: { decisionSeconds: 0.25, rushes: true, forced: 'ouvrir' },
} as const;

/** Critères du simulateur (fiche §6.4). */
export const SIM_CRITERIA = {
  /** 1. La meilleure stratégie fixe vaut au plus ce rapport de la stratégie optimale (par poupée ET par minute). */
  fixedOverOptimalMax: 0.9,
  /** 3. Une case est « serrée » si l'écart relatif prix / valeur d'ouverture est sous ce seuil… */
  tightGap: 0.1,
  /** … et il faut au moins ce nombre de cases serrées. */
  tightCellsMin: 3,
  /** 4. Avec la stratégie optimale : part des poupées qui atteignent cette couche, part qui atteint le cœur, minutes de jeu par trésor. */
  depthLayer: 4,
  depthShareMin: 0.15,
  coreShareMin: 0.05,
  minutesPerTreasureMax: 10,
  /** 5. « Toujours ouvrir » doit valoir au moins ce rapport de « toujours vendre » (par poupée). */
  openOverSellMin: 1.2,
  /** 6a. `belles` au plus ce rapport de l'optimale : par poupée, puis par minute. */
  bellesOverOptimalMax: 0.9,
  bellesOverOptimalPerMinuteMax: 0.95,
  /** 6b. La meilleure stratégie « note seule » au plus ce rapport de l'optimale (par poupée). */
  noteOnlyOverOptimalMax: 0.95,
  /** 6c. Nombre minimal de notes dont la décision optimale change selon la couche. */
  layerSensitiveNotesMin: 2,
  /** 7. Part maximale du temps où le socle est vide avec la stratégie optimale. */
  idleShareMax: 0.05,
} as const;

/** Critères de la progression (fiche progression-15-min §6.4), en secondes ou en rapports. */
export const PROGRESS_CRITERIA = {
  /** P1 : premier achat, pire graine (s) pour pose et lent ; médiane pose (s). */
  firstBuyWorstSeconds: 60,
  firstBuyMedianSeconds: 35,
  /** P2 : écart maximal (s) entre deux nouveautés (4b). */
  noveltyGapSeconds: 300,
  /** P3a : plus longue attente continue socle vide ≤ intervalle du tapis + cette marge (s). */
  idleMarginSeconds: 0.6,
  /** P3b : plus long écart entre deux achats (s) : pose (médiane), lent (pire graine). */
  buyGapPoseSeconds: 150,
  buyGapLentSeconds: 210,
  /** P4 : part maximale de socle vide après Tapis rapide : presse + optimale+, marteleur. */
  idlePresseMax: 0.15,
  idleMarteleurMax: 0.35,
  /** P5 : optimale+ ≥ ce rapport × belles+ (pièces à 15:00, médiane) pour pose et presse. */
  readingPaysMin: 1.08,
  /** P6 : gain minimal de la loupe (rapport − 1), de la minute d'achat à 15:00. */
  loupeGainMin: 0.04,
  /** P7 L1 : au moins ce nombre de cases (couche, note) avec G ≥ part × meilleur G. */
  loupeCellsMin: 3,
  loupeCellShare: 0.6,
} as const;

/** Graines de démonstration : nombre cherché et limite de recherche (graines 1, 2, 3…). */
export const SIM_DEMO = { count: 3, searchLimit: 200000 } as const;
