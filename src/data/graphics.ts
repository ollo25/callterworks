// Réglages graphiques et de cadence. Données pures : aucune logique, aucune couleur (voir palette.ts).

/** Limite d'images par seconde en jeu (0 = illimité). */
export const FRAME_LIMIT = 60;

/** Images par seconde quand la fenêtre est visible mais n'a pas le focus. */
export const INACTIVE_FPS = 10;

/** Avance (ms) acceptée sur l'échéance d'une image : les images d'écran tombent par pas de vsync. */
export const FRAME_INTERVAL_TOLERANCE_MS = 2;

/** Rapport de pixels maximal du rendu (au-delà, le coût monte sans gain lisible). */
export const MAX_PIXEL_RATIO = 2;

/** Options du rendu WebGL. */
export const RENDERER = { antialias: true, shadows: true } as const;

/** Paramètre d'adresse qui active le mode debug (ex. /?debug). */
export const DEBUG_PARAM = 'debug';

/**
 * Caméra perspective : champ vertical en degrés, plans de coupe, position et point visé (x, y, z). Le cadre est décalé
 * vers la gauche (cadrage L1, progression-15-min §R2.5) : à 1280×800, les 3 places de la file, l'entrée du tapis et la
 * poupée en approche (dans sa dernière seconde) sont entières dans l'image.
 */
export const CAMERA = {
  fov: 40,
  near: 0.1,
  far: 100,
  position: [-0.4, 7, 10],
  target: [-0.4, 0, 0],
} as const;

/**
 * La Grande dans la scène (la-grande.md §3) : échelle visuelle de la poupée en jeu (et de toutes ses couches), socle de la
 * Grande offerte (place x, z, échelle du disque), trophées (une paire de moitiés par Grande finie : décalage du premier
 * par rapport au socle, pas, profondeur, échelle, inclinaison des moitiés hautes en radians, écart en hauteurs de poupée).
 */
export const GRANDE_VISUAL = {
  scale: 1.6,
  pedestal: { x: 1.05, z: -3.4, scale: 0.9 },
  trophy: { x: -2.1, z: -1.5, step: -1.6, scale: 0.65, tilt: -1.35, gap: 0.55 },
} as const;

/**
 * Plongée de la caméra vers la poupée posée (fiche §R2.2) : facteur de distance par couche, durée de l'avance
 * (secondes de phase, écourtée avec elle) et du retour à la couche 1 (secondes).
 * Étape 8b : plus la poupée est loin du socle, moins la caméra plonge (`offCenterEase` = part de l'avance retirée à
 * `offCenterRadius` unités du socle et au-delà), pour que le comptoir et les coins de garde ne passent jamais sous les
 * boutons du bas ni les cartes de droite (mesuré à 1280x800, voir docs/journal/etape-08.md).
 * Étape 9b, avec la vitrine (nœud V1) : les cinq cases sont à droite du feutre ; à 0,82 par couche elles sortent de l'écran dès
 * la couche 3 (mesuré à 1280x800). `withVitrine` règle la plongée une fois V1 acheté : `perLayer` plus doux et une plongée qui
 * vise un point décalé de (`aimX`, `aimZ`) unités vers la vitrine. La transition dure `easeSeconds` (pas de saut de caméra à l'achat).
 */
export const CAMERA_DIVE = {
  perLayer: 0.82,
  inSeconds: 0.4,
  outSeconds: 0.6,
  offCenterEase: 0.6,
  offCenterRadius: 2,
  withVitrine: { perLayer: 0.88, aimX: 2.5, aimZ: 0, easeSeconds: 0.6 },
} as const;

/** Sol : côté du carré, en unités de la scène. */
export const FLOOR = { size: 40 } as const;

/**
 * Lumière principale (directionnelle, avec ombre) et lumière d'ambiance (hémisphérique).
 * `shadow.extent` = demi-côté de la zone couverte par la carte d'ombre ; `shadow.radius` = flou des bords.
 */
export const LIGHTS = {
  sun: {
    intensity: 2.2,
    position: [5, 9, 4],
    shadow: { mapSize: 2048, extent: 8, near: 1, far: 30, radius: 4, bias: -0.0004 },
  },
  hemisphere: { intensity: 0.9 },
} as const;
