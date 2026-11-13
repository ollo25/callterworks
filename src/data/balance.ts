// Équilibrage de la boucle de base (fiche docs/mecaniques/boucle-de-base.md, révision 2). Données pures.
// Toutes ces valeurs sont des cibles de départ : l'équilibreur les règle au simulateur.

/**
 * Notes visibles d'une poupée (indice 1 à 5 = position + 1) : nom affiché, facteur de prix et poids du tirage
 * (somme = 1). Le poids ne change pas le contenu : seulement la fréquence de la note.
 */
export const NOTES = [
  { name: 'Abîmée', factor: 0.1, weight: 0.25 },
  { name: 'Ordinaire', factor: 0.2, weight: 0.22 },
  { name: 'Belle', factor: 1.3, weight: 0.25 },
  { name: 'Très belle', factor: 2.2, weight: 0.2 },
  { name: 'Superbe', factor: 5, weight: 0.08 },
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
  { doll: 0.65, coins: 0.2, treasure: 0, trap: 0.05, empty: 0.1 },
  { doll: 0.62, coins: 0.16, treasure: 0, trap: 0.04, empty: 0.18 },
  { doll: 0.62, coins: 0.12, treasure: 0, trap: 0, empty: 0.26 },
  { doll: 0, coins: 0.3, treasure: 0.37, trap: 0, empty: 0.33 },
] as const;

/**
 * Piège (fiche docs/mecaniques/piege.md, révision 1) : amende = arrondi(`priceFactor` × prix de vente de la poupée
 * ouverte), jamais de dette (on retire au plus l'argent possédé). Tiré avant le vide dans le même tirage : poupées,
 * pièces et trésors ne changent pas pour une graine.
 */
export const TRAP = { priceFactor: 1 } as const;

/** Pièces trouvées : entier uniforme entre `min × base(d)` et `max × base(d)` (arrondis, bornes incluses). */
export const COINS_RANGE = { min: 0.4, max: 0.8 } as const;

/** Trésor du cœur : entier uniforme entre `min × base(MAX_LAYER)` et `max × base(MAX_LAYER)` (arrondis). */
export const TREASURE_RANGE = { min: 1.4, max: 2.3 } as const;

/**
 * Arrivée des poupées (fiche arbre-de-competences.md §2.4, étape 7). Une poupée part du début du tapis quand il reste au
 * plus `maxClosedAhead` poupées fermées devant soi (socle, feutre, tapis ; la Grande ne compte pas) ET qu'il s'est écoulé
 * au moins `intervalSeconds` (= A) depuis le départ précédent. Elle met A secondes à venir. Si le socle est occupé, elle
 * s'arrête derrière lui et glisse dessus en `glideSeconds` (= g) dès qu'il se libère. « Deux mains » (nœud M3) porte la limite à
 * `twoHandsClosedAhead`. Une poupée gardée à un coin de garde (nœuds M1, M2) ne compte pas.
 * Début de partie : aucune poupée en réserve ; la 1re est posée au bout de DURATIONS.startDeliver.
 */
export const DELIVERY: {
  readonly intervalSeconds: number;
  readonly glideSeconds: number;
  readonly maxClosedAhead: number;
  readonly twoHandsClosedAhead: number;
} = { intervalSeconds: 4.0, glideSeconds: 0.3, maxClosedAhead: 1, twoHandsClosedAhead: 2 };

/** Secouer (nœud R3, fiche arbre-de-competences.md §4.1) : durée du geste (s). Pendant ce temps la poupée ne se vend ni ne s'ouvre. */
export const SHAKE = { seconds: 0.6 } as const;

/**
 * Loupe (fiche loupe.md) : charges au départ, maximum, poupées posées entre deux recharges, et dernière couche où l'on
 * peut regarder (le cœur ne se regarde jamais). Les paliers de la boutique changent `max` et `rechargeDolls`.
 */
export const LOUPE = { startCharges: 3, max: 3, rechargeDolls: 8, lastPeekLayer: 4 } as const;

/**
 * Peinture dorée (fiche peinture-doree.md) : facteur sur les pièces et le trésor trouvés dans la chaîne peinte, pots au
 * départ de l'achat, maximum de base (« Second pot » le monte) et poupées posées entre deux pots.
 */
export const PAINT = { factor: 3.5, startPots: 1, max: 1, rechargeDolls: 10 } as const;

/**
 * Les deux versions de la peinture au carrefour A5 (fiche etape-09.md §1.5). `varnish` (nœud A5a « Vernis ») : facteur
 * plus bas, et un pot rendu quand la poupée peinte s'ouvre vide. `fineGilding` (nœud A5b « Dorure fine ») : facteur plus
 * haut, mais peindre une poupée de couche inférieure à `minLayer` est refusé. Plages : vernis [2 ; 3], dorure [4 ; 6].
 */
export const PAINT_VARIANTS = {
  varnish: { factor: 2.5, refundPots: 1 },
  fineGilding: { factor: 5, minLayer: 3 },
} as const;

/**
 * Vitrine des Superbes (nœud V1, fiche etape-09.md §1.1) : une case par couche, une Superbe fermée de la couche y reste. Chaque
 * case pleine vaut `perCase` copeau au recul ; les cases toutes pleines en ajoutent `fullBonus`.
 */
export const VITRINE = { perCase: 1, fullBonus: 3 } as const;

/**
 * Copeaux (fiche etape-09.md §2) : comptés et affichés, pas encore dépensés. Au recul : ⌊√(pièces gagnées dans le monde /
 * `coinDivisor`)⌋ + les copeaux de la vitrine (`VITRINE`).
 */
export const COPEAUX = { coinDivisor: 2500 } as const;

/**
 * Poupées maudites (nœud A4, fiche etape-09.md §1.4). Une poupée du tapis sur `1 / share` arrive maudite (flux à part
 * `seedSalt` : contenu, note et poupées intérieures ne changent pas pour une graine). Vendue fermée, elle vaut `sellFactor`
 * × son prix ; toute poupée sortie de sa chaîne vaut `priceFactor` × son prix (pièces, trésors, amendes inchangés). L'ouvrir
 * déclenche un malus de `malusDolls` poupées posées, choisi parmi `malusOrder` limité aux outils possédés.
 * Plages : share [1/20 ; 1/8], priceFactor [3 ; 5], malusDolls [5 ; 12].
 */
export const CURSE = {
  share: 1 / 12,
  priceFactor: 4,
  sellFactor: 0.5,
  malusDolls: 8,
  malusOrder: ['loupe', 'pinceau', 'clients'],
  seedSalt: 0x637572,
} as const;

/** Les trois malus d'une maudite : loupe aveugle, pinceau sec, clients absents. */
export type CurseMalus = (typeof CURSE.malusOrder)[number];

/**
 * Le collectionneur (nœud C4, fiche etape-09.md §1.6) : toutes les `everyDolls` poupées posées, s'il y a au moins une case
 * pleine, il en veut une (case tirée dans un flux à part `seedSalt`) pour `mult` × le prix d'une Superbe de cette couche ;
 * l'offre dure `delay` poupées posées. Plages : mult [3 ; 6], everyDolls [40 ; 90], delay [6 ; 12].
 */
export const COLLECTOR = { mult: 4, everyDolls: 60, delay: 8, seedSalt: 0x636f6c } as const;

/** Une commande de client (fiche commandes.md) : couche exacte, note minimale, multiplicateur du prix, délai en poupées posées. */
export interface OrderSpec {
  readonly id: string;
  readonly layer: number;
  /** Note minimale (1 à NOTES.length). */
  readonly minNote: number;
  readonly mult: number;
  readonly delay: number;
  /** Vrai : la chaîne doit être peinte pour livrer (commande dorée). */
  readonly painted: boolean;
  /** Poids du tirage dans sa table. */
  readonly weight: number;
}

/**
 * Carnet de commandes (fiche commandes.md) : une commande à la fois. `gap` = poupées posées entre une commande finie
 * (remplie ou partie) et la suivante ; `firstGap` = idem à l'achat du carnet ; `goldenShare` = part des commandes
 * dorées après « Commandes dorées » ; `patientFactor` = délai × facteur (arrondi au supérieur) après « Clients patients » ;
 * `seedSalt` mêle la graine pour que les commandes aient leur propre flux, sans toucher aux poupées. `keptShare` = part des
 * commandes non dorées tirées parmi les entrées de `table` qu'une poupée gardée remplit (fiche arbre-de-competences.md, RG2 ;
 * plage permise [0,25 ; 0,5]).
 */
export const ORDERS = {
  keptShare: 0.34,
  gap: 1,
  firstGap: 0,
  goldenShare: 1 / 3,
  patientFactor: 1.5,
  /**
   * « Clients pressés » (nœud C3b, fiche etape-09.md §1.3) : délais × `delayFactor` (arrondi au supérieur, au moins `minDelay`
   * poupées) et multiplicateurs × `multFactor` (table normale, commandes taillées et dorées ; jamais le collectionneur).
   * Plages : delayFactor [0,4 ; 0,7], multFactor [1,2 ; 1,8].
   */
  hurried: { delayFactor: 0.5, multFactor: 1.5, minDelay: 3 },
  seedSalt: 0x6f7264,
  table: [
    { id: 'o1', layer: 2, minNote: 3, mult: 2, delay: 10, painted: false, weight: 0.15 },
    { id: 'o2', layer: 3, minNote: 3, mult: 2.5, delay: 12, painted: false, weight: 0.25 },
    { id: 'o3', layer: 3, minNote: 4, mult: 2.5, delay: 14, painted: false, weight: 0.15 },
    { id: 'o4', layer: 4, minNote: 3, mult: 1.3, delay: 15, painted: false, weight: 0.2 },
    { id: 'o5', layer: 4, minNote: 4, mult: 2.5, delay: 18, painted: false, weight: 0.1 },
    { id: 'o6', layer: 5, minNote: 2, mult: 2, delay: 20, painted: false, weight: 0.15 },
  ],
  golden: [
    { id: 'g1', layer: 4, minNote: 3, mult: 4.5, delay: 20, painted: true, weight: 0.5 },
    { id: 'g2', layer: 3, minNote: 4, mult: 4.5, delay: 20, painted: true, weight: 0.5 },
  ],
} as const satisfies {
  readonly gap: number;
  readonly firstGap: number;
  readonly goldenShare: number;
  readonly keptShare: number;
  readonly patientFactor: number;
  readonly hurried: {
    readonly delayFactor: number;
    readonly multFactor: number;
    readonly minDelay: number;
  };
  readonly seedSalt: number;
  readonly table: readonly OrderSpec[];
  readonly golden: readonly OrderSpec[];
};

/** Simulateur : poupées par stratégie, graine fixe, temps de décision du joueur par choix (s). */
export const SIM = { dolls: 10000, seed: 20261107, decisionSeconds: 0.8 } as const;

/**
 * Mode progression du simulateur (fiche progression-15-min §6) : durée (min), nombre de graines (graine de base + 0..N−1),
 * temps de lecture ajouté quand le joueur se sert d'un outil (s). M1 (§R1.3) : `m1Seeds` graines pour comparer
 * `reflechie` et `marteler` ; `reflechieSalt` mêle la graine du générateur des temps de lecture de `reflechie`
 * (flux à part : il ne touche jamais aux poupées).
 */
export const SIM_PROGRESS = {
  /** Étape 9 : 35 minutes (fiche etape-09.md §6) ; l'étape 10 y ajoutera T1, T2, T7. */
  minutes: 35,
  /** Garder (K1, K2) : on garde une poupée si `M max × prix` ≥ cette marge × sa valeur en continuant. */
  keepMargin: 1.1,
  /** K2 : durée (min) et nombre de graines de la comparaison avec et sans garde (nœuds M1 et C1 donnés, sans autre achat). */
  keep: { minutes: 10, seeds: 20 },
  /**
   * Gain minimal (pièces) de secouer une poupée = la valeur du geste de 0,6 s au revenu de `pose` dans les 10 premières minutes
   * (≈ 500 pièces par minute). La fiche disait 6,5 (revenu du réfléchi en fin de période) et attendait 3 cases « oui » et 7 « non » ;
   * le calcul exact (`shakeGain`) donne 1 case à 6,5 : voir S1.
   */
  shakeGainThreshold: 5,
  /** La réserve pour la Grande (R3.3) commence quand l'argent atteint cette part du prix de la Grande offerte. */
  grandeReserveShare: 0.5,
  /** Ch1 (fenêtre de choix) : minutes de revenu, nœuds achetables et branches minimales. */
  ch1: { windowMinutes: 3, minNodes: 2, minBranches: 2 },
  /** D2 (Deux mains) : durée (min) et nombre de graines de la comparaison avec et sans le nœud M3. */
  d2: { minutes: 6, seeds: 20 },
  /** Critère A1 : place du feutre où le marteleur déplace chaque poupée avant de l'ouvrir. */
  moveAllSpot: { x: 0.5, z: 1.8 },
  seeds: 20,
  m1Seeds: 100,
  reflechieSalt: 0x726566,
  toolReadSeconds: 0.4,
  /** Minutes (de jeu) où l'on relève les pièces gagnées, et durée (min) des tranches de rythme qui s'y terminent. */
  checkpointMinutes: [5, 10, 15, 20, 25, 30, 35],
  sliceMinutes: 5,
  /**
   * Étape 9 (fiche etape-09.md §2 et §6) : minute du recul supposé (τ = minutes restantes), valeur d'un copeau en pièces pour
   * le simulateur seulement (K_c ; l'équilibreur la remplace par pièces gagnées mesurées à 35:00 × 55 / 35 / 8), et Superbes vues
   * par minute pour chaque couche (r_L : la fiche estimait 1 ; 0,5 ; 0,25 ; 0,1 ; 0,03, V1'a les mesure : 1,14 ; 0,71 ; 0,40 ; 0,23 ; 0,13,
   * posé, 20 graines, 2026-11-13) ; le collectionneur cède si
   * `(mult − 1) × prix(L) ≥ K_c × e^(−r_L × τ)`.
   */
  reculMinute: 55,
  copeauCoinValue: 5000,
  superbeRates: [1.14, 0.71, 0.4, 0.23, 0.13],
  /**
   * Coût en pièces d'un malus de maudite pour le joueur simulé, mesuré par `measureMalusCosts` (parties dédoublées du joueur
   * posé, 2 min après le malus, 60 paires par malus, 2026-11-13) : loupe aveugle ≈ 16 ; pinceau sec ≈ 5, et ≈ 140 de plus si une
   * commande dorée est en cours (on ne peut plus la remplir) ; clients absents ≈ 0 sans commande dorée (le coût d'une commande
   * ordinaire n'est pas mesurable : écart ≈ −15 ± bruit), ≈ 210 avec une commande dorée (elle part). La fiche estimait 10, 15 et 35 à 60.
   */
  malusCost: { loupe: 16, pinceau: 5, pinceauGolden: 140, clients: 0, clientsGolden: 210 },
  /**
   * Mesure du coût d'un malus (MA1) : minutes de jeu comparées après le lancement, et minutes de jeu où il est lancé. P6' compte
   * les usages par tranche de `usageMinutes` minutes ; P8' mesure le revenu par minute sur les `rateWindowMinutes` dernières minutes.
   */
  malusProbe: { windowMinutes: 2, atMinutes: [10, 14, 18] },
  usageMinutes: 5,
  rateWindowMinutes: 5,
  /** Parties dédoublées (P6', Ch2, L2) : durée de la comparaison (min) et graines. Elles durent `forkMinutes` après l'achat. */
  fork: { minutes: 10, seeds: 20 },
  /** Gain minimal (pièces) d'une charge de loupe pour la dépenser quand la loupe n'est pas pleine (fiche loupe.md §5). */
  peekGainThreshold: 8,
  /** Peinture (fiche peinture-doree.md §5) : gain minimal de peindre ; seuil si le pot est plein depuis `paintFullDolls` poupées ; seuil avec une commande dorée active. */
  paintGainThreshold: 60,
  paintGainThresholdFull: 40,
  paintFullDolls: 15,
  paintGainThresholdGolden: 150,
  /** D1 : variantes `peindre-coeur` (cœur seulement, seuil) et `peindre-c4` (couche 4 seulement) ; poupées visées (minutes de jeu déduites). */
  paintHeartThreshold: 85,
  paintVariantMinutes: 600,
  paintVariantSeeds: 2,
  /** Réserve pour la Grande (R3) : charges de loupe / pots de peinture gardés ; une poupée normale n'en reçoit que s'il y en a plus. */
  grandeReserveCount: 1,
} as const;

/**
 * Profils de joueur (fiche progression-15-min §6.1 et §R1.2). `decisionSeconds` = temps de décision depuis l'étiquette
 * (s) ; `reflechie` tire un entier de ticks entre `decisionMinSeconds` et `decisionMaxSeconds` (inclus) à chaque
 * poupée lisible ; `rushes` = écourte les animations ; `marteleur` appuie sur Ouvrir toutes les `pressSeconds`.
 */
export type PlayerProfile =
  | { readonly decisionSeconds: number; readonly rushes: boolean }
  | {
      readonly decisionMinSeconds: number;
      readonly decisionMaxSeconds: number;
      readonly rushes: false;
    }
  | { readonly pressSeconds: number; readonly forced: 'ouvrir' };

export const PLAYER_PROFILES = {
  pose: { decisionSeconds: 0.8, rushes: false },
  lent: { decisionSeconds: 1.5, rushes: false },
  presse: { decisionSeconds: 0.8, rushes: true },
  reflechie: { decisionMinSeconds: 0.8, decisionMaxSeconds: 1.5, rushes: false },
  /**
   * Joueur humain mesuré (joueur-critique, étape 8, 2026-11-12) : décide en 0,9 à 2 s mais gagne 362 pièces par minute sur 12 min,
   * contre 632 pour `pose` : gestes (souris, double-clic, déplacement), regards, hésitations s'ajoutent au temps de décision.
   * 2,5 s reproduit 373 pièces par minute sur 12 min et ses achats (R1 0:24, C1 1:37, A1 5:50, M3 10:19 ; mesurés 0:22, 1:39, 4:59, 9:11)
   * avec l'arbre d'avant le réglage de A3 (A3 1 500). Le sim ne simule pas les gestes un à un : ce temps les résume.
   */
  humain: { decisionSeconds: 2.5, rushes: false },
  marteleur: { pressSeconds: 0.15, forced: 'ouvrir' },
} as const satisfies Record<string, PlayerProfile>;

/** Critères du simulateur (fiche §6.4). */
export const SIM_CRITERIA = {
  /** 1. La meilleure stratégie fixe vaut au plus ce rapport de la stratégie optimale (par poupée ET par minute). */
  fixedOverOptimalMax: 0.9,
  /** 3. Une case est « serrée » si l'écart relatif prix / valeur d'ouverture est sous ce seuil… */
  tightGap: 0.13,
  /** … et il faut au moins ce nombre de cases serrées. */
  tightCellsMin: 2,
  /** 4. Avec la stratégie optimale : part des poupées qui atteignent cette couche, part qui atteint le cœur, minutes de jeu par trésor. */
  depthLayer: 4,
  depthShareMin: 0.15,
  coreShareMin: 0.05,
  minutesPerTreasureMax: 10,
  /** 5. « Toujours ouvrir » doit valoir au moins ce rapport de « toujours vendre » (par poupée). */
  openOverSellMin: 1.0,
  /** 6a. `belles` au plus ce rapport de l'optimale par poupée (par minute : imprimé pour information, sans seuil). */
  bellesOverOptimalMax: 0.95,
  /** 6b. La meilleure stratégie « note seule » au plus ce rapport de l'optimale (par poupée). */
  noteOnlyOverOptimalMax: 0.95,
  /** 6c. Nombre minimal de notes dont la décision optimale change selon la couche. */
  layerSensitiveNotesMin: 2,
  /** 7. Part maximale du temps où le socle est vide avec la stratégie optimale. */
  idleShareMax: 0.05,
} as const;

/** Critères de la progression (fiche progression-15-min §6.4), en secondes ou en rapports. */
export const PROGRESS_CRITERIA = {
  /** P1 : premier achat, pire graine (s) pour pose et lent ; médiane pose (s). Le premier achat est R1, la loupe. */
  firstBuyWorstSeconds: 60,
  firstBuyMedianSeconds: 35,
  /** P2' : écart maximal (s) entre deux nœuds « façon de jouer » (tous sauf les chiffres N), de 0 jusqu'à la fin de la partie simulée. */
  noveltyGapSeconds: 300,
  /** Ch1 : part minimale du temps (relevés par seconde, hors « sans objet ») où le choix existe. */
  choiceShareMin: 0.8,
  /** D2 : avec Deux mains, `reflechie` pose au moins ce rapport de poupées en plus par minute, `marteleur` au plus ce rapport. */
  twoHandsReflechieMin: 0.15,
  twoHandsMarteleurMax: 0.02,
  /** K1 : part minimale des poupées gardées qui sont livrées. K2 : gain minimal de pièces espérées avec la garde (sur `SIM_PROGRESS.keep.minutes` min). */
  keptDeliveredMin: 0.6,
  keepGainMin: 0.02,
  /** S1 : cases (couche, note) où secouer rapporte plus que son temps, et cases où il rapporte moins (au moins chacune). */
  shakeCellsYesMin: 3,
  shakeCellsNoMin: 3,
  /** M1d : tranches de cette durée (min) ; `reflechie` ≥ `m1MinuteMin` × `marteleur` dans chacune. */
  m1SliceMinutes: 5,
  /** P3a : plus longue attente continue socle vide ≤ intervalle du tapis + cette marge (s). */
  idleMarginSeconds: 0.6,
  /** H1 : le joueur `humain` (2,5 s par décision, 362 pièces par minute mesurées) achète la Grande avant cette minute (médiane des graines). */
  humainGrandeMinutes: 10,
  /** P3b : plus long écart entre deux achats (s) : pose (médiane), lent (pire graine). */
  buyGapPoseSeconds: 150,
  buyGapLentSeconds: 210,
  /** A1 (arbre §10) : écart relatif maximal des poupées posées entre le marteleur qui déplace tout et celui qui joue au socle. */
  a1Gap: 0.02,
  /**
   * G1 (la-grande.md §7, calcul statique) : valeur de la Grande ouverte et jouée au mieux / prix payé dans [min ; max] ;
   * valeur de la Grande ouverte à l'aveugle / prix payé ≤ blindMax.
   */
  grandeEvMin: 1.05,
  grandeEvMax: 1.3,
  grandeBlindMax: 0.6,
  /** Contrôle R3 : limite du biais = ce nombre d'erreurs-types sur la moyenne de (réel − espéré). */
  expectedBiasStdErrors: 2,
  /**
   * M1 (fiche §R1.3, marteler ne paie pas) : `reflechie` ≥ `m1TotalMin` × `marteler` en pièces gagnées à 15:00 (M1a) et
   * dans chacune des minutes 1 à `m1Minutes` (M1b, `m1MinuteMin`) ; `lent` ≥ `m1LentMin` × `marteler` (M1c).
   */
  m1TotalMin: 1.5,
  m1MinuteMin: 1.5,
  m1Minutes: 5,
  m1LentMin: 1.25,
  /** M2 (chaque indice rapporte, par poupée, boucle de base) : couche seule, note seule, optimale contre la note seule. */
  m2LayerOnlyMin: 1.15,
  m2NoteOnlyMin: 1.5,
  m2OptimalOverNoteMin: 1.04,
  /** P6 : gain minimal (rapport − 1), de la minute d'achat à 15:00 : loupe, commandes, peinture, commandes dorées. */
  loupeGainMin: 0.04,
  ordersGainMin: 0.08,
  paintGainMin: 0.1,
  goldenGainMin: 0.02,
  /** P7 C1 : cases (commande, note) où livrer et ne pas livrer sont à moins de cet écart relatif, et nombre minimal de telles cases ; C2 : cases où ne pas livrer vaut mieux. */
  orderTightGap: 0.15,
  orderTightCellsMin: 2,
  orderKeepCellsMin: 1,
  /** P7 D1 : écart relatif maximal entre le gain par poupée de « peindre au cœur » et de « peindre à la couche 4 ». */
  paintVariantGapMax: 0.15,
  /** P7 L1 : au moins ce nombre de cases (couche, note) avec G ≥ part × meilleur G. */
  loupeCellsMin: 3,
  loupeCellShare: 0.6,
  /** Ch2 : écart relatif maximal entre les deux versions d'un carrefour (pièces espérées sur 10 min, à l'achat). */
  crossroadsGapMax: 0.15,
  /** P6' (parties dédoublées avec / sans le nœud, 10 min) : gain minimal de R4, gain de C4 (entre min et max), gain minimal de A4, gain maximal de A4 pour le marteleur. */
  earGainMin: 0.03,
  collectorGainMin: 0.03,
  collectorGainMax: 0.12,
  curseGainMin: 0,
  curseMarteleurMax: 0.02,
  /** P6' : cases pleines de la vitrine 10 min après l'achat (médiane), usages par 5 min (livraisons, peintures, maudites ouvertes). */
  vitrineCasesMin: 3,
  usagePer5MinMin: 1,
  /** S2 : avec R4, au moins ce nombre de cases (couche, note) où secouer rapporte au moins `earMoreThanShake` pièces de plus que R3 seul, et au moins ce nombre où non. */
  earCellsYesMin: 3,
  earCellsNoMin: 3,
  earMoreThanShake: 5,
  /** MA1 : part des maudites que la politique simulée ouvre, entre ces deux bornes. */
  curseOpenShareMin: 0.4,
  curseOpenShareMax: 0.9,
  /** L2 : après R4, part maximale du temps où la loupe est pleine (posé). */
  loupeFullAfterEarMax: 0.5,
  /** P8' : la banque est sous ce nombre de minutes de revenu à au moins cette part des relevés (posé, médiane). */
  bankMinutes: 5,
  bankShareMin: 0.8,
  /** V1'a : minutes restantes τ où la décision de céder est évaluée. */
  collectorTaus: [12, 5],
  /** V1'b (imprimé, pas un critère) : part des graines où la couche 5 de la vitrine est pleine à la fin, attendue entre ces bornes. */
  vitrineLayer5Share: [0.2, 0.8],
} as const;

/** Graines de démonstration : nombre cherché et limite de recherche (graines 1, 2, 3…). */
export const SIM_DEMO = { count: 3, searchLimit: 200000 } as const;
