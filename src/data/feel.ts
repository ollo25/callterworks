// Durées (secondes), amplitudes et tailles des animations. Données pures.
// Le core convertit les durées en ticks ; le rendu et le simulateur lisent les mêmes valeurs.

export const DURATIONS = {
  /** Livraison file → socle (la file avance en même temps). */
  deliver: 0.6,
  /** Arrivée de la toute première poupée après le chargement. */
  startDeliver: 0.5,
  /** Vente : la poupée glisse et rétrécit. */
  sell: 0.4,
  /** Texte « +N » qui monte et s'efface. */
  floatText: 0.6,
  /** Ouverture : tremblement, puis séparation des deux moitiés. */
  shake: 0.25,
  split: 0.35,
  /** Révélation (poupée, pièces ou vide). */
  reveal: 0.4,
  /** Pièces : vol jusqu'au compteur, après la révélation. */
  coinFlight: 0.5,
  /** Piège : les disques repartent du compteur vers la poupée (comme le vol des pièces, jamais plus long). */
  trapFlight: 0.5,
  /** Vide : moitié basse vide gardée à l'écran après la révélation (plus court que le vol des pièces : le vide ne doit pas être le résultat le plus long). */
  emptyHold: 0.4,
  /** Les deux moitiés de l'ancienne poupée glissent sur les côtés et disparaissent. */
  halvesFade: 0.4,
  /** Trésor : vol des pièces après la révélation (deux vagues), écart entre les vagues. */
  treasureTail: 1.4,
  treasureWaveGap: 0.5,
  /** Texte « TRÉSOR » affiché avant « +N ». */
  treasureText: 1,
  /** Bulle « Dedans » après une vente : durée totale et fondu à chaque bout. */
  saleReveal: 1.2,
  saleFade: 0.15,
  /** Bulles d'aide uniques : à l'achat d'une nouveauté et au premier piège (s). */
  tipBuy: 2,
  tipTrap: 2.5,
  /** Fondu de l'étiquette et du panneau. */
  labelFade: 0.12,
} as const;

export const AMPLITUDES = {
  /** Tremblement en roulis (degrés) et nombre d'oscillations. */
  shakeRollDegrees: 6,
  shakeOscillations: 3,
  /** Moitié haute : montée (en hauteur de poupée) et bascule vers l'arrière (degrés). */
  splitRise: 0.6,
  splitTiltDegrees: 15,
  /** La petite poupée sort à cette échelle puis grossit jusqu'à 1. */
  innerStartScale: 0.6,
  /** Moitiés qui s'écartent : distance (en hauteur de poupée). */
  halvesSlide: 0.9,
  /** Vente : distance de glissement (unités de scène) et échelle finale. */
  sellSlide: 2.4,
  sellEndScale: 0.2,
  /** Trésor : disques visibles et nombre de vagues (pour les pièces, voir COIN_FLIGHT). */
  maxTreasureCoins: 40,
  treasureWaves: 2,
  /** Pièces : hauteur du jaillissement et étalement. */
  coinBurstHeight: 0.9,
  coinSpread: 0.7,
  /** Pièces : rayon minimal de chute (part de coinSpread), aplatissement en profondeur, rétrécissement pendant le vol. */
  coinSpreadMin: 0.55,
  /** Nombre d'anneaux de dispersion des pièces (répartition i % N). */
  coinSpreadRings: 4,
  /** Pas de temps maximal d'une animation de rendu, en secondes (évite les sauts après une pause). */
  maxAnimStep: 0.1,
  coinDepth: 0.6,
  coinFlightShrink: 0.3,
  /** Petite poupée : hauteur de départ sous le socle (en hauteur de l'ancienne poupée). */
  innerRise: 0.15,
  /** Vente : puissance de la courbe d'accélération (2 = départ lent, fin rapide). */
  sellEasePower: 2,
  /** Vitesse de rapprochement des poupées vers leur place (1/s) : plus grand = plus rapide. */
  slideRate: 10,
} as const;

/** Taille des poupées : hauteur de la couche 1 et facteur par couche (hauteur = first × shrink^(d−1)). */
export const DOLL_HEIGHT = { first: 1.6, shrink: 0.85 } as const;

/**
 * Appuis pendant les animations (fiche §R2.1) : délai de lecture minimal après l'apparition de la poupée lisible (s),
 * et vitesse (×) du reste d'une phase qu'un appui écourte.
 */
export const INPUT = { minReadSeconds: 0.25, rushRate: 3 } as const;

// ---------------------------------------------------------------------------------------------------------------
// Étape 3 : sensation de l'ouverture. Toutes les valeurs ci-dessous sont des plages de départ, à régler en regardant
// le GIF ; aucune ne change une durée de la chronologie (DURATIONS), donc aucune ne rallonge le temps de décision.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Intensité d'une ouverture, de 0 (rien) à 1 (le plus gros gain en pièces du jeu, échelle logarithmique). Le trésor
 * a son propre réglage (TREASURE_FX) et ne passe pas par cette échelle. `stakeMin` : part de l'anticipation à la
 * couche 1 (1 au cœur) ; l'anticipation dépend de la couche, jamais du contenu (le joueur ne doit rien deviner).
 */
export const GRADE = { stakeMin: 0.55 } as const;

/** Réglage d'un impact : valeurs à l'intensité 0 et 1 (secousse, éclair, pause, éclats, taille du texte, rebond du compteur). */
export interface ImpactPreset {
  /** Secousse de la caméra (unités de la scène, à la distance de référence) et poussée vers l'avant. */
  shake: number;
  punch: number;
  /** Éclair plein écran (opacité maximale). */
  flash: number;
  /** Pause d'impact (s) : la moitié haute reste figée ce temps après le tremblement. */
  hitstop: number;
  /** Éclats : nombre et taille (unités). */
  particles: number;
  particleSize: number;
  /** Coup de ressort du compteur à l'arrivée d'une pièce. */
  counterKick: number;
  /** Échelle du texte « +N » (1 = taille de base). */
  numberScale: number;
}

/** Pièces : interpolation entre le plus petit (`low`) et le plus gros (`high`) gain du jeu. */
export const COINS_IMPACT: { low: ImpactPreset; high: ImpactPreset } = {
  low: {
    shake: 0.015,
    punch: 0,
    flash: 0.04,
    hitstop: 0,
    particles: 4,
    particleSize: 0.05,
    counterKick: 1,
    numberScale: 0.95,
  },
  high: {
    shake: 0.07,
    punch: 0.05,
    flash: 0.18,
    hitstop: 0.06,
    particles: 14,
    particleSize: 0.08,
    counterKick: 2.2,
    numberScale: 1.6,
  },
};

/** Les autres contenus ont un réglage fixe. Poupée plus petite : sobre (la suite est le prochain choix). */
export const DOLL_IMPACT: ImpactPreset = {
  shake: 0.012,
  punch: 0,
  flash: 0.03,
  hitstop: 0,
  particles: 4,
  particleSize: 0.045,
  counterKick: 0,
  numberScale: 1,
};

/** Vide : pas d'éclair, pas de pause, seulement un affaissement (EMPTY_FX). */
export const EMPTY_IMPACT: ImpactPreset = {
  shake: 0,
  punch: 0,
  flash: 0,
  hitstop: 0,
  particles: 0,
  particleSize: 0.05,
  counterKick: 0,
  numberScale: 1,
};

/** Piège : sobre (un « boing » et un nuage, pas de récompense) ; l'étape « sensation » l'affinera. */
export const TRAP_IMPACT: ImpactPreset = {
  shake: 0.03,
  punch: 0,
  flash: 0.05,
  hitstop: 0,
  particles: 6,
  particleSize: 0.05,
  counterKick: 0,
  numberScale: 1.1,
};

/**
 * Piège (fiche piege.md §3), formes simples : un ressort (anneaux empilés) sous une tête ronde jaillit de la poupée à la
 * révélation (hauteur en hauteurs de poupée) ; `discs` disques repartent du compteur vers la poupée (sens inverse des
 * pièces), étalés sur la part `staggerShare` de la durée ; ils arrivent tous à la fin de l'ouverture.
 */
export const TRAP_FX = {
  rings: 5,
  height: 0.5,
  ringRadius: 0.1,
  ringTube: 0.022,
  headRadius: 0.11,
  /** Balancement de la tête : amplitude (hauteurs de poupée), fréquence (Hz) et décroissance (1/s). */
  swing: 0.08,
  swingHz: 4,
  swingDecay: 3,
  discs: 6,
  staggerShare: 0.4,
  arcHeight: 0.8,
  /** Éclats du nuage à l'apparition du ressort. */
  puff: { count: 8, size: 0.16, speed: 0.5, rise: 0.4, gravity: -0.2, life: 0.7 },
} as const;

/** Trésor du cœur : le plus fort de tout le jeu, et le seul à utiliser la couleur « rare ». */
export const TREASURE_IMPACT: ImpactPreset = {
  shake: 0.14,
  punch: 0.16,
  flash: 0.32,
  hitstop: 0.12,
  particles: 28,
  particleSize: 0.09,
  counterKick: 3,
  /** « +N » du trésor : 1,9 × la police de base (28 px) = 53 px, le plus grand nombre du jeu. */
  numberScale: 1.9,
};

/**
 * Anticipation : le tremblement grossit jusqu'au relâchement, la poupée se tasse, puis se détend d'un coup
 * (étirement amorti par un ressort : décroissance en 1/s et fréquence en Hz).
 */
export const ANTICIPATION = {
  /** Part de l'amplitude du roulis au tout début (elle monte jusqu'à 1). */
  rollStart: 0.45,
  /** Tassement (part de la hauteur) et élargissement associé (part du tassement). */
  squash: 0.1,
  squashWidth: 0.6,
  /** Étirement au relâchement (part de la hauteur), élargissement inverse, ressort. */
  releaseStretch: 0.14,
  releaseDecay: 12,
  releaseHz: 3,
  /** Lueur « rare » (opacité maximale) qui monte pendant le tremblement au cœur, quel que soit le contenu. */
  coreTease: 0.3,
  /** Extinction de cette lueur quand le cœur est vide ou ne donne que des pièces (décroissance en 1/s). */
  coreTeaseCollapse: 14,
} as const;

/**
 * Secousse de la caméra : fréquences (Hz) des deux axes, décroissance (1/s) de la secousse, de la poussée, de l'affaissement.
 * `shakePhaseY` : déphasage (rad) de l'axe vertical, pour que les deux axes ne bougent pas ensemble.
 * `forgetAfter` : temps (s) après lequel une secousse ou un éclair n'est plus visible et est oublié.
 */
export const CAMERA_FX = {
  shakeHzX: 23,
  shakeHzY: 31,
  shakePhaseY: 1.3,
  forgetAfter: 1.5,
  shakeDecay: 9,
  punchDecay: 7,
  sagDecay: 6,
  /** Distance de référence (caméra de la couche 1) : l'amplitude est ramenée à cette distance. */
  referenceDistance: 12.2,
} as const;

/** Éclair plein écran : décroissance (1/s). */
export const FLASH_FX = { decay: 14 } as const;

/**
 * Pièces : nombre de disques visibles (selon l'intensité), part de la queue pendant laquelle les départs sont
 * étalés (les pièces arrivent une à une), hauteur de l'arc du vol, puissance de l'accélération.
 */
export const COIN_FLIGHT = {
  visibleMin: 3,
  visibleMax: 16,
  staggerShare: 0.4,
  arcHeight: 1.1,
  easePower: 2,
} as const;

/** Compteur : ressort (raideur, amortissement), lueur (décroissance en 1/s) et plafond de l'échelle. */
export const COUNTER_FX = {
  stiffness: 220,
  damping: 13,
  glowDecay: 5,
  maxScale: 1.45,
  /** Coup de ressort d'une pièce (part de `counterKick`) et de la dernière (multiple de `counterKick`). */
  hitShare: 0.15,
  finale: 2,
  /** Écart d'échelle minimal du ressort (le compteur ne rétrécit pas de plus de 20 %). */
  minOffset: -0.2,
  /** Lueur du compteur à l'arrivée d'une pièce : valeur minimale d'une pièce ordinaire, et de la dernière. */
  hitGlow: 0.5,
  lastHitGlow: 1,
} as const;

/** Texte « +N » : dépassement de l'échelle à l'apparition, et instants (en % de la durée) du pic et du retour. */
export const NUMBER_POP = { startScale: 0.5, overshoot: 1.25, peakAt: 12, settleAt: 26 } as const;

/**
 * Le « +N » d'une ouverture reste, opaque et à taille pleine, jusqu'à l'arrivée de la dernière pièce au compteur
 * (événement `coinsArrived`), puis s'efface : `popSeconds` = durée de l'apparition (rebond inclus), `fadeSeconds` =
 * durée de l'effacement, `treasureDelay` = retard du « +N » du trésor après le mot TRÉSOR (s).
 */
export const NUMBER_HOLD = {
  popSeconds: 0.16,
  fadeSeconds: 0.25,
  treasureDelay: 0.35,
  /** Retard du « −N » du piège après le mot « Piège » (s). */
  trapDelay: 0.15,
} as const;

/**
 * Phrases du vide : une phrase seulement sur certaines ouvertures vides (motif répété, vrai = phrase), pour qu'elle
 * ne s'use pas ; deux vides de suite sans phrase au plus. Les notes du joueur se rangent en familles : de 1 à
 * `modestUpTo` « modeste », jusqu'à `niceUpTo` « belle », au-delà « luxe » (aucune phrase ne contredit la note) ;
 * le vide au cœur a sa famille.
 */
export const EMPTY_QUIP = {
  pattern: [true, false, true, false, false],
  modestUpTo: 2,
  niceUpTo: 3,
} as const;

/**
 * Vide au cœur (le seul vraiment frustrant) : même geste, plus marqué mais toujours doux. Multiplicateurs de
 * l'oscillation, de l'affaissement de la moitié basse et de la caméra, du nuage de poussière (nombre, taille, durée),
 * et taille du mot « Vide » affiché.
 */
export const EMPTY_HEART_FX = {
  wobble: 1.5,
  sag: 2,
  cameraSag: 2.2,
  dustCount: 2.2,
  dustSize: 1.4,
  dustLife: 1.4,
  wordScale: 1.25,
} as const;

/**
 * Vide (déception douce et drôle) : la moitié haute monte moins, retombe de travers (en s), puis oscille
 * (amplitude en degrés, décroissance en 1/s, fréquence en Hz) ; la moitié basse s'affaisse ; nuage de poussière ;
 * léger affaissement de la caméra.
 */
export const EMPTY_FX = {
  riseShare: 0.45,
  dropSeconds: 0.14,
  wobbleDegrees: 13,
  wobbleDecay: 5,
  wobbleHz: 2.4,
  sag: 0.09,
  sagDecay: 9,
  sagHz: 3,
  /** Poussière : vitesse minimale (part de `speed`) et gravité négative (les nuages montent doucement, en unités/s²). */
  dust: {
    count: 12,
    size: 0.2,
    speed: 0.55,
    speedMinShare: 0.4,
    rise: 0.5,
    gravity: -0.2,
    life: 0.9,
  },
  cameraSag: 0.05,
} as const;

/** Trésor : rayons, halo et anneau (couleur « rare », réservée à ce seul événement). */
export const TREASURE_FX = {
  /** Rayons : nombre, rayon (en hauteurs de poupée), vitesse de rotation (rad/s), opacité. */
  rays: 14,
  raysRadius: 2.4,
  raysSpin: 0.5,
  raysOpacity: 0.55,
  /** Halo : rayon (en hauteurs de poupée), opacité au centre, pulsation (Hz et part de l'opacité). */
  haloRadius: 1.5,
  haloOpacity: 0.7,
  pulseHz: 1.4,
  pulseShare: 0.2,
  /** Anneau d'impact : rayon final (en hauteurs de poupée), durée (s), opacité. */
  ringRadius: 2.6,
  ringSeconds: 0.55,
  ringOpacity: 0.8,
  /** Montée des rayons à la révélation et disparition à la fin (s). */
  fadeIn: 0.12,
  fadeOut: 0.3,
  /** Décalage du plan lumineux derrière la poupée, le long de l'axe de la caméra (unités). */
  behind: 0.6,
} as const;

/** Éclats (réserve unique de particules) : nombre maximal, gravité (unités/s²), durée de vie (s), vitesses (unités/s). */
export const PARTICLES = {
  pool: 72,
  gravity: 5.5,
  life: 0.55,
  speedMin: 0.8,
  speedMax: 2.2,
  upward: 2.4,
  /** Pluie d'éclats supplémentaire à la révélation du trésor. */
  treasureReveal: 24,
  /**
   * Variation aléatoire (déterministe) d'un éclat à l'autre : valeur = base × (min + étendue × tirage de 0 à 1).
   * Durée de vie, taille, vitesse verticale ; `depth` : part de la vitesse horizontale donnée à la profondeur.
   */
  lifeVariation: { min: 0.75, spread: 0.5 },
  sizeVariation: { min: 0.7, spread: 0.6 },
  upwardVariation: { min: 0.6, spread: 0.8 },
  depth: 0.6,
  /** Poussière : exposant de la courbe de gonflement (< 1 = gonfle vite, se dissipe lentement). */
  puffCurve: 0.6,
  /** Rotation des éclats (rad/s) autour de l'axe horizontal puis vertical. */
  spinX: 6,
  spinY: 4,
} as const;

/** Intensité d'accessibilité par défaut (0 à 1) : secousse (caméra, rebond du compteur) et éclair (éclair, lueurs). */
export const ACCESS_DEFAULTS = { shake: 1, flash: 1 } as const;
