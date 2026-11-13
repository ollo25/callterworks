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
  bead: 12,
  coin: 20,
  pedestal: 48,
} as const;

/** Socle (au centre) et tapis (à gauche) : tous deux dessus à la hauteur `topY`. */
export const BOARD = {
  pedestal: { x: 0, radius: 1.1, height: 0.2 },
  belt: { xMin: -8.4, xMax: -2.5, depth: 1.6, height: 0.2 },
  /** Places de la file, de la plus proche du socle à la plus éloignée (la 4e : la Grande achetée quand la file est pleine). */
  slotX: [-2.7, -4.2, -5.7, -7.1],
  /** Apparition d'une poupée sur le tapis (hors champ à gauche). */
  spawnX: -8.0,
} as const;

/**
 * Tasseaux du tapis (le tapis défile quand il tourne et s'arrête net quand la file est pleine) : écart (unités), largeur,
 * hauteur au-dessus du tapis et vitesse (unités par seconde, celle de la poupée qui avance vers la file) ; `noteX`, `noteZ` = place du
 * mot « tapis arrêté », à l'entrée visible du tapis.
 */
export const BELT_SLATS = {
  spacing: 0.9,
  width: 0.1,
  height: 0.03,
  speed: 1.5,
  noteX: -4.4,
  noteZ: 1.3,
} as const;

/** Pièces : rayon, épaisseur, point visé par le vol (le compteur), en coordonnées d'écran normalisées. */
export const COIN = { radius: 0.2, thickness: 0.05, targetNdc: [-0.86, 0.86] } as const;

/**
 * Disposition des peintures de la poupée (styles peints en code), en hauteur normalisée (1 = poupée entière) et en
 * degrés autour de la poupée (0 = face à la caméra). Les billes en relief des styles s'y alignent.
 */
export const DOLL_LAYOUT = {
  /** Visage : centre, demi-angle, demi-hauteur ; yeux et joues (angle, hauteur, rayon) ; bouche. */
  faceY: 0.8,
  faceHalfAngle: 36,
  faceHalfHeight: 0.115,
  eyeY: 0.825,
  eyeAngle: 15,
  eyeRadius: 0.014,
  cheekY: 0.76,
  cheekAngle: 25,
  cheekRadius: 0.026,
  mouthY: 0.72,
  mouthRadius: 0.025,
  /** Foulard : bord bas (le nœud), bande de bord, et semis de pois. */
  scarfEdgeY: 0.625,
  scarfEdgeHeight: 0.035,
  dotRowStep: 0.07,
  dotColumnStepDegrees: 24,
  dotRadius: 0.012,
  /** Jupe : bandeau d'ourlet, tablier de face (bas, haut, demi-angle), fleur de face. */
  hemHeight: 0.055,
  apronBottom: 0.08,
  apronTop: 0.5,
  apronHalfAngle: 58,
  flowerY: 0.41,
  flowerRadius: 0.042,
  /** Petites fleurs de côté : angles (degrés), hauteur et taille relative. */
  sideFlowerAngles: [-105, 105, 180],
  sideFlowerY: 0.3,
  sideFlowerScale: 0.8,
  /** Bande de la coupe. */
  seamHeight: 0.022,
} as const;

/** Répétitions de la texture de relief (pâte à modeler) autour et sur la hauteur de chaque objet. */
export const BUMP_REPEAT = {
  doll: [4, 3],
  pedestal: [4, 1],
  belt: [3, 1],
  coin: [1, 1],
} as const;

/**
 * Poupée peinte en or (fiche peinture-doree.md §3) : rayures obliques sur tout le corps (le sens ne dépend pas de la
 * couleur) : largeur et période (px de texture), opacité de l'or, opacité du liseré sombre entre les rayures.
 */
export const GILD_STRIPES = {
  width: 30,
  period: 78,
  alpha: 0.72,
  lineAlpha: 0.55,
  lineWidth: 4,
} as const;

/** Taille (px) des textures peintes en code : poupée (angle × hauteur), sol, relief. */
export const TEXTURE_SIZES = {
  dollWidth: 1024,
  dollHeight: 512,
  ground: 1024,
  bump: 256,
} as const;

/**
 * Tapis, bout visible : abscisse où une poupée arrivée attend derrière le socle (centre de la poupée) et écart entre deux
 * poupées qui attendent. Établi : épaisseur du feutre (son dessus reste sous le dessus du socle) et du comptoir (dessus à
 * hauteur du socle), anneau de sélection (rayon en hauteurs de poupée, épaisseur) et hauteur dont la poupée saisie est soulevée.
 */
export const WORKBENCH_LOOK = {
  beltWait: { x: -2.6, spacing: 1.4 },
  /** Avec « Deux mains » le 2e socle occupe le bout du tapis : les poupées qui attendent reculent de ce nombre d'unités. */
  beltWaitTwoHandsShift: 0.8,
  feltThickness: 0.16,
  counterThickness: 0.2,
  ring: { radius: 0.5, margin: 0.12, tube: 0.035, lift: 0.01 },
  grabLift: 0.35,
  /**
   * Coins de garde (nœuds M1 et M2) dessinés sur le feutre : épaisseur du disque (unités de la scène) et épaisseur de l'anneau
   * qui le borde. Le disque porte la matière du comptoir, l'anneau celle de l'anneau de sélection.
   */
  guard: { disc: 0.03, tube: 0.04 },
  /** Hauteur (au-dessus du dessus du socle) du plan où le curseur saisit la poupée : à mi-hauteur, elle reste sous le curseur. */
  grabPlane: 0.7,
  /** Lissage (par seconde) du déplacement d'une poupée posée vers sa place : elle glisse au lieu de sauter. */
  settleRate: 22,
} as const;
