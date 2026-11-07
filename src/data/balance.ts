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
  { doll: 0.65, coins: 0.3, treasure: 0, empty: 0.05 },
  { doll: 0.65, coins: 0.2, treasure: 0, empty: 0.15 },
  { doll: 0.62, coins: 0.16, treasure: 0, empty: 0.22 },
  { doll: 0.62, coins: 0.12, treasure: 0, empty: 0.26 },
  { doll: 0, coins: 0.3, treasure: 0.22, empty: 0.48 },
] as const;

/** Pièces trouvées : entier uniforme entre `min × base(d)` et `max × base(d)` (arrondis, bornes incluses). */
export const COINS_RANGE = { min: 0.4, max: 0.8 } as const;

/** Trésor du cœur : entier uniforme entre `min × base(MAX_LAYER)` et `max × base(MAX_LAYER)` (arrondis). */
export const TREASURE_RANGE = { min: 2.4, max: 4.0 } as const;

/** Tapis de livraison : une poupée toutes les `intervalSeconds`, dans une file de `queueSize` places. */
export const DELIVERY = { intervalSeconds: 3.65, queueSize: 3, startQueue: 2 } as const;

/** Simulateur : poupées par stratégie, graine fixe, temps de décision du joueur par choix (s). */
export const SIM = { dolls: 10000, seed: 20261107, decisionSeconds: 0.8 } as const;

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

/** Graines de démonstration : nombre cherché et limite de recherche (graines 1, 2, 3…). */
export const SIM_DEMO = { count: 3, searchLimit: 200000 } as const;
