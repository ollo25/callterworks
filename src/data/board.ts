// Formes et disposition du plateau (rendu). Données pures, unités de la scène.

/** Profil de la poupée (rayon, hauteur) normalisé sur une hauteur de 1, de bas en haut. */
export const DOLL_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.3, 0],
  [0.36, 0.08],
  [0.38, 0.3],
  [0.33, 0.5],
  [0.24, 0.62],
  [0.26, 0.75],
  [0.24, 0.9],
  [0.14, 0.98],
  [0, 1],
];

/** Hauteur de la coupe (normalisée) : moitié basse [0 ; cut], moitié haute [cut ; 1]. */
export const DOLL_CUT = 0.55;

/**
 * Pastilles de note (5 emplacements en arc sur le ventre, face à la caméra) : hauteur relative, demi-angle de
 * l'arc (degrés), rayon (en hauteur de poupée), épaisseur relative de l'anneau des pastilles vides, décalage
 * vers l'extérieur (hauteur de poupée). Les n premières sont pleines (n = note), les autres vides.
 */
export const DOLL_DOTS = {
  y: 0.3,
  arcDegrees: 40,
  radius: 0.035,
  hollowInner: 0.72,
  outset: 0.004,
} as const;

/** Finesse des formes : segments de révolution et du tore. */
export const SEGMENTS = {
  lathe: 40,
  dot: 20,
  coin: 20,
  pedestal: 48,
} as const;

/** Socle (au centre) et tapis (à gauche) : tous deux dessus à la hauteur `topY`. */
export const BOARD = {
  pedestal: { x: 0, radius: 1.1, height: 0.2 },
  belt: { xMin: -8.4, xMax: -1.9, depth: 1.6, height: 0.2 },
  /** Places de la file, de la plus proche du socle à la plus éloignée. */
  slotX: [-2.7, -4.2, -5.7],
  /** Apparition d'une poupée sur le tapis (hors champ à gauche). */
  spawnX: -8.0,
} as const;

/** Pièces : rayon, épaisseur, point visé par le vol (le compteur), en coordonnées d'écran normalisées. */
export const COIN = { radius: 0.2, thickness: 0.05, targetNdc: [-0.86, 0.86] } as const;
