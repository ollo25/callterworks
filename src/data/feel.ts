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
  /** Vide : moitié basse vide gardée à l'écran après la révélation. */
  emptyHold: 0.8,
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
  /** Pièces : nombre maximal de disques visibles, hauteur du jaillissement et étalement. */
  maxCoins: 12,
  /** Trésor : disques visibles et nombre de vagues. */
  maxTreasureCoins: 40,
  treasureWaves: 2,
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
