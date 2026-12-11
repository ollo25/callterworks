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
/**
 * Refus « une main à la fois » : la poupée visée frémit (secousse horizontale amortie) ; durée (s), amplitude (unités de la
 * scène) et nombre d'oscillations par seconde.
 */
export const REFUSAL_FX = { seconds: 0.35, amplitude: 0.12, hz: 14 } as const;

/**
 * Secouer (nœud R3) : la poupée secouée se balance pendant le geste (`SHAKE.seconds`). Oscillations par seconde, inclinaison
 * maximale (radians) et glissement horizontal maximal (unités de la scène) ; l'amplitude retombe à zéro à la fin du geste.
 */
export const SHAKE_FX = { hz: 9, roll: 0.22, slide: 0.07 } as const;

/**
 * Poupée gardée qui remplit la commande en cours (RG3) : elle pulse (agrandissement relatif maximal, battements par seconde)
 * pour dire « livre-moi » ; l'interface y ajoute le mot et la marque ✓ (jamais le mouvement seul).
 */
export const GUARD_MATCH_FX = { scale: 0.05, hz: 1.4 } as const;

export const DOLL_HEIGHT = { first: 1.8, shrink: 0.85 } as const;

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
  /**
   * « Boing » : le ressort jaillit vite (part de la révélation), puis sa longueur oscille (dépassement en part de la
   * longueur, décroissance en 1/s, fréquence en Hz) pendant que la tête s'allonge / s'écrase (part, volume gardé).
   */
  riseShare: 0.4,
  boingOvershoot: 0.4,
  boingDecay: 4.5,
  boingHz: 3.4,
  headStretch: 0.3,
  /** Chaque disque qui quitte le compteur : coup vers le bas du ressort du compteur (négatif) et lueur « danger ». */
  counterDip: 0.5,
  dangerGlow: 1,
  /** Mélange maximal de la couleur « danger » dans le fond du compteur (0 à 1) : le texte reste lisible. */
  dangerMix: 0.45,
  /** Secousse de la caméra au jaillissement (en plus de l'affaissement). */
  popShake: 0.02,
  /** Éclair « danger » très discret (opacité) au jaillissement. */
  popFlash: 0.04,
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
  /** « renoncé : N » d'un trésor : paraît après la queue du trésor et reste cette durée (s). */
  forgoneHold: 1.4,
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

// ---------------------------------------------------------------------------------------------------------------
// Étape 4 : sensation des nouveautés (loupe, commande livrée, peinture dorée, achat). Plages de départ, à régler.
// Aucune de ces valeurs ne change une durée de la chronologie (DURATIONS) : aucun temps de décision rallongé.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Loupe : la moitié haute devient translucide (opacité finale, durée du fondu) et laisse voir une silhouette du
 * contenu (petite poupée, tas de disques, ressort) ; une lentille (anneau + manche) apparaît devant la poupée, balaie
 * un peu, puis disparaît. Tailles en part de la hauteur de la poupée regardée.
 */
export const PEEK_FX = {
  ghostOpacity: 0.28,
  ghostSeconds: 0.2,
  /** Silhouette : échelle de la petite poupée, hauteur de son pied au-dessus de la coupe, flottement (hauteur, Hz). */
  dollScale: 0.36,
  lift: 0.04,
  bob: 0.012,
  bobHz: 1.3,
  /** Disques : rayon (part de la hauteur de poupée), nombre maximal, pile (épaisseur relative), rotation (rad/s). */
  coinRadius: 0.1,
  coinsMax: 5,
  coinSpin: 1.2,
  /** Ressort comprimé : échelle (part de la hauteur) et longueur et oscillation (Hz, amplitude en part de la longueur). */
  trapScale: 1,
  trapCoil: 0.2,
  trapHz: 3,
  trapAmp: 0.12,
  /** Lentille : rayon, épaisseur du tore, longueur du manche, avance vers la caméra (parts de la hauteur). */
  lensRadius: 0.3,
  lensTube: 0.03,
  lensHandle: 0.3,
  lensFront: 0.45,
  lensLift: 0.22,
  lensTilt: 1.5,
  /** Lentille : arrivée (s, avec dépassement), durée totale (s), balayage latéral (part de la hauteur, Hz). */
  lensIn: 0.16,
  lensOvershoot: 1.18,
  lensSeconds: 0.7,
  lensSweep: 0.14,
  lensSweepHz: 1.4,
  lensOpacity: 0.95,
  /** Étincelles au moment de regarder : nombre, taille. */
  sparkles: { count: 7, size: 0.045 },
} as const;

/**
 * Commande livrée : la poupée file vers la carte (arc, rotation en tours, échelle d'arrivée), puis le tampon « Livré »
 * tombe sur la carte et le montant arrive au compteur. Graduation par le multiplicateur de la commande (de 1 au
 * maximum `multMax`) : plus il est grand, plus il y a d'éclats et de secousse ; une commande dorée a sa gerbe or.
 * `targetNdc` : repli (écran normalisé) tant que l'interface n'a pas donné la position réelle de la carte.
 */
export const DELIVERY_FX = {
  targetNdc: [-0.72, 0.72],
  arcHeight: 0.9,
  spinTurns: 0.75,
  endScale: 0.18,
  flightPower: 2,
  multMax: 4,
  /** Éclats à l'arrivée sur la carte : nombre à mult 1 et au maximum, taille, supplément des commandes dorées. */
  particlesMin: 6,
  particlesMax: 16,
  particleSize: 0.06,
  goldenExtra: 8,
  /** Secousse de la caméra à l'arrivée (à mult 1 et au maximum) et éclair or d'une commande dorée. */
  shakeMin: 0.01,
  shakeMax: 0.04,
  goldenFlash: 0.1,
  /** Coup de ressort du compteur à l'arrivée du montant (à mult 1 et au maximum). */
  counterKickMin: 1,
  counterKickMax: 2.4,
  /** Taille du « +N × M » (multiple de la police de base) à mult 1 et au maximum. */
  amountScaleMin: 1.15,
  amountScaleMax: 1.6,
} as const;

/**
 * Peinture dorée : un anneau d'or balaie la poupée du haut vers le bas (durée, épaisseur, marge au-dessus de la
 * silhouette) ; la moitié haute passe à l'or dès le début (`upperAt`, part du balayage), la moitié basse quand
 * l'anneau passe la coupe. Une brillance (émissive) retombe ensuite. Écailles d'or d'un vide peint : nombre, taille.
 */
export const PAINT_FX = {
  sweepSeconds: 0.35,
  ringTube: 0.035,
  ringMargin: 0.04,
  ringOpacity: 0.95,
  /** Part de la hauteur couverte par l'anneau (il s'arrête près du pied). */
  sweepSpan: 0.95,
  upperAt: 0.08,
  glintStrength: 0.55,
  glintSeconds: 0.6,
  sparkles: { count: 12, size: 0.05 },
  flash: 0.08,
  punch: 0.015,
  flakes: { count: 18, size: 0.1 },
} as const;

/** Achat : le compteur descend en roulant (s), coup de ressort vers le bas du compteur (négatif). */
export const PURCHASE_FX = {
  rollSeconds: 0.45,
  counterDip: 1.5,
  /** Paliers du compteur qui roule (le texte n'est réécrit que lorsque la valeur change). */
  rollSteps: 24,
} as const;

// ---------------------------------------------------------------------------------------------------------------
// Étape 5 : sensation de la Grande (la-grande.md §3). Plages de départ, à régler en regardant les captures.
// Aucune de ces valeurs ne change une durée de la chronologie (DURATIONS) : la Grande a le même rythme que les autres
// poupées, en plus lourd. Graduation : l'impact de la Grande dépasse celui des pièces ordinaires mais reste sous le
// trésor (shake 0,14) ; seul le trésor de la Grande dépasse le trésor ordinaire (événement rare, 2,6 % des Grandes).
// ---------------------------------------------------------------------------------------------------------------

export const GRANDE_FEEL = {
  /** Hauteur au-dessus du socle (unités de la scène) d'où part la poussière. */
  groundLift: 0.05,
  /** Un ressort amorti est considéré au repos quand exp(−settled) < 1 % de son amplitude. */
  settled: 5,
  /**
   * Achat : le compteur plonge, la Grande fait un saut sur son socle (hauteur en hauteurs de poupée, durée en s), un
   * nuage de poussière et des étincelles or partent du socle, légère secousse et éclair or.
   */
  buy: {
    counterDip: 2.4,
    shake: 0.035,
    flash: 0.05,
    hop: 0.16,
    hopSeconds: 0.4,
    /** Part de `shake` à l'atterrissage du saut, hauteur des étincelles (en hauteurs de poupée de la Grande). */
    landShakeShare: 0.6,
    sparkleHeight: 0.5,
    dust: { count: 10, size: 0.3, speed: 0.8, rise: 0.4, gravity: -0.2, life: 0.9 },
    sparkles: { count: 18, size: 0.1 },
  },
  /**
   * Arrivée sur le socle de jeu : elle glisse du socle de droite (courbe lente puis freinée, arc bas en hauteurs de poupée,
   * roulis en degrés), puis se tasse à l'atterrissage (part de la hauteur, décroissance en 1/s, fréquence en Hz : un ressort
   * plus lent que celui d'une poupée normale), secousse et nuage de poussière au contact.
   */
  arrive: {
    arc: 0.1,
    rollDegrees: 3,
    landSquash: 0.2,
    landDecay: 7,
    landHz: 2.2,
    /** Profondeur (z) de la poussière au contact du socle de jeu. */
    dustDepth: 0.2,
    shake: 0.08,
    punch: 0.04,
    dust: { count: 14, size: 0.32, speed: 0.9, rise: 0.4, gravity: -0.2, life: 1 },
  },
  /**
   * Anticipation (même durée que les autres poupées) : balancement plus lent et plus ample, tassement plus fort, détente
   * plus lourde (ressort plus lent), grondement de la caméra (`rumble.count` petites secousses qui montent de `from` à `to`,
   * étalées sur l'anticipation).
   */
  anticipation: {
    rollStart: 0.2,
    rollMult: 1.5,
    oscillations: 2,
    squashMult: 1.8,
    releaseStretchMult: 1.5,
    releaseDecayMult: 0.55,
  },
  rumble: { count: 4, from: 0.004, to: 0.022 },
  /** Impact : le même pour tous les contenus (le joueur ne devine rien) ; pause d'impact plus longue que celle du trésor. */
  impact: {
    shake: 0.09,
    punch: 0.1,
    flash: 0.14,
    hitstop: 0.15,
    particles: 18,
    particleSize: 0.11,
    counterKick: 0,
    numberScale: 1,
  } satisfies ImpactPreset,
  /**
   * Révélation : graduée par la valeur relative du contenu (de `low` à `high`), jamais au-dessus du trésor. `dollGrade` : part
   * de la graduation donnée à une poupée révélée selon sa note (de la plus basse à la plus haute).
   */
  reveal: {
    low: {
      shake: 0.015,
      punch: 0.01,
      flash: 0.04,
      hitstop: 0,
      particles: 8,
      particleSize: 0.08,
      counterKick: 1.4,
      numberScale: 1.15,
    } satisfies ImpactPreset,
    high: {
      shake: 0.07,
      punch: 0.06,
      flash: 0.14,
      hitstop: 0,
      particles: 24,
      particleSize: 0.11,
      counterKick: 2.6,
      numberScale: 1.7,
    } satisfies ImpactPreset,
  },
  dollGrade: { min: 0.2, max: 0.6 },
  /** Trésor de la Grande : un cran au-dessus du trésor ordinaire. */
  treasure: {
    shake: 0.18,
    punch: 0.2,
    flash: 0.36,
    hitstop: 0,
    particles: 34,
    particleSize: 0.11,
    counterKick: 3.4,
    numberScale: 2.2,
  } satisfies ImpactPreset,
  /** Le « +N » d'une Grande jaillit plus fort (dépassement de l'échelle, au lieu de `NUMBER_POP.overshoot`). */
  numberOvershoot: 1.45,
  /** Poupée révélée dans la Grande : « vaut N × 96 » (durée en s, taille en part de la police de base). */
  worth: { seconds: 1.1, scaleMin: 1.1, scaleMax: 1.5 },
  /**
   * Retour des moitiés en trophée : vol (s), arc (hauteurs de poupée), échelle de départ (part de l'échelle de la Grande),
   * tassement à l'atterrissage, secousse, poussière et étincelles or au contact.
   */
  trophy: {
    seconds: 0.55,
    arc: 0.9,
    startScale: 0.5,
    landSquash: 0.18,
    landDecay: 8,
    landHz: 2.4,
    /** Hauteur des étincelles au contact ; moitiés qui se rouvrent : part de `GRANDE_VISUAL.trophy.gap` (basse, haute). */
    sparkleLift: 0.4,
    lowerSlide: 0.5,
    upperSlide: 0.7,
    shake: 0.04,
    dust: { count: 8, size: 0.22, speed: 0.6, rise: 0.3, gravity: -0.2, life: 0.8 },
    sparkles: { count: 12, size: 0.06 },
  },
} as const;

// ---------------------------------------------------------------------------------------------------------------
// Étape 9, corrections du critique : ranger une Superbe dans la vitrine et la céder au collectionneur. Plages de départ,
// à régler en regardant le GIF. Ces gestes se font 3 à 8 fois par partie : rien ici ne rallonge un temps de décision
// (le core agit tout de suite ; seuls l'image, le son et l'affichage du compteur suivent).
// ---------------------------------------------------------------------------------------------------------------

/**
 * Ranger (nœud V1) : la poupée glisse vers sa case (`glideSeconds`, courbe de puissance `easePower` : part doucement, arrive
 * vite) sur un arc (`arc`, en hauteurs de miniature), rétrécit jusqu'à la miniature, puis s'écrase à l'arrivée (`landSquash`,
 * ressort amorti) pendant que l'anneau de la case pulse (`ringPulse`). L'impact d'arrivée est un petit impact (`land`) ;
 * compléter la vitrine (5e case, événement rare) a le sien (`complete`, plus fort, étincelles or en plus). Le « +1 copeau » qui
 * jaillit de la case : taille (part de la police des nombres) et durée (s).
 */
export const SHELF_FX = {
  glideSeconds: 0.4,
  arc: 0.7,
  easePower: 1.8,
  landSquash: 0.2,
  landDecay: 12,
  landHz: 3.4,
  ringPulse: 0.35,
  ringPulseDecay: 9,
  land: {
    shake: 0.025,
    punch: 0,
    flash: 0.05,
    hitstop: 0,
    particles: 9,
    particleSize: 0.05,
    counterKick: 0,
    numberScale: 1,
  } satisfies ImpactPreset,
  complete: {
    shake: 0.08,
    punch: 0.04,
    flash: 0.18,
    hitstop: 0,
    particles: 26,
    particleSize: 0.08,
    counterKick: 0,
    numberScale: 1,
  } satisfies ImpactPreset,
  copeau: { scale: 0.85, seconds: 1.2, completeScale: 1.2, completeSeconds: 1.8, liftPx: 6 },
  /**
   * Céder (nœud C4) : la miniature se soulève et enfle un instant (anticipation `liftSeconds`, `lift` en hauteurs de miniature,
   * `liftScale`), puis éclate en pièces : de `coinsMin` (la cession la moins chère) à `coinsMax` (la plus chère), qui jaillissent
   * (`burstSeconds`, `burstHeight`, `spread`), partent l'une après l'autre (`staggerSeconds`) et volent jusqu'au compteur
   * (`flightSeconds`, `arcHeight`). L'impact est gradué par le montant, entre les deux bornes de `cedeGrade`, toujours sous celui
   * du trésor ; le compteur monte pièce par pièce (l'argent est versé tout de suite par le core).
   */
  cede: {
    liftSeconds: 0.16,
    lift: 0.25,
    liftScale: 1.2,
    /** Après l'anticipation, la miniature disparaît en rétrécissant pendant ce temps (s) : elle a éclaté en pièces. */
    vanishSeconds: 0.08,
    coinsMin: 10,
    coinsMax: 24,
    burstSeconds: 0.22,
    staggerSeconds: 0.35,
    flightSeconds: 0.5,
    burstHeight: 0.8,
    spread: 0.55,
    /** Rayon minimal de dispersion (part de `spread`) et nombre d'anneaux de dispersion (répartition i % N). */
    spreadMin: 0.5,
    spreadRings: 4,
    /** Les pièces attendent leur départ en flottant à cette hauteur au-dessus de la case (hauteurs de miniature) et tournent (tours/s). */
    hoverHeight: 1.15,
    spinRate: 6,
    arcHeight: 1.1,
    impact: {
      low: {
        shake: 0.06,
        punch: 0.03,
        flash: 0.12,
        hitstop: 0,
        particles: 14,
        particleSize: 0.07,
        counterKick: 2.2,
        numberScale: 1.5,
      } satisfies ImpactPreset,
      high: {
        shake: 0.11,
        punch: 0.08,
        flash: 0.24,
        hitstop: 0,
        particles: 24,
        particleSize: 0.09,
        counterKick: 3,
        numberScale: 1.8,
      } satisfies ImpactPreset,
    },
  },
} as const;
