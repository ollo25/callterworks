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

/** Caméra perspective : champ vertical en degrés, plans de coupe, position et point visé (x, y, z). */
export const CAMERA = {
  fov: 40,
  near: 0.1,
  far: 100,
  position: [0, 7, 10],
  target: [0, 0, 0],
} as const;

/**
 * Plongée de la caméra vers la poupée posée (fiche §R2.2) : facteur de distance par couche, durée de l'avance
 * (secondes de phase, écourtée avec elle) et du retour à la couche 1 (secondes).
 */
export const CAMERA_DIVE = { perLayer: 0.82, inSeconds: 0.4, outSeconds: 0.6 } as const;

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
