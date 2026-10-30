// Réglages graphiques (préréglages bas / moyen / haut : étape 12). Données pures : aucune logique.

/** Matériaux de la tour (bois et laiton, sans texture). */
export const TOWER_MATERIALS = {
  slab: { color: 0x8a5a33, roughness: 0.85, metalness: 0 },
  gridLine: 0x5b3a20,
  brass: { color: 0xb5893a, roughness: 0.35, metalness: 0.85 },
} as const;

// Style « jouets en bois et laiton » (étape 22) : matériaux partagés par type, couleurs en 0xRRGGBB.
export const TOY_MATERIALS = {
  woodLight: { color: 0xdcb87e, roughness: 0.8, metalness: 0 },
  woodMid: { color: 0xa9743f, roughness: 0.8, metalness: 0 },
  brass: { color: 0xc9a24a, roughness: 0.3, metalness: 0.85 },
  steel: { color: 0xc8ccd2, roughness: 0.2, metalness: 0.9 },
  iron: { color: 0x3b3b40, roughness: 0.5, metalness: 0.7 },
  /** Dominos : noir et points blancs (couleurs de sommets). */
  vertex: { roughness: 0.5, metalness: 0 },
  water: { color: 0x4aa3df, roughness: 0.2, metalness: 0, opacity: 0.8 },
  balloon: { color: 0xd1303a, roughness: 0.3, metalness: 0 },
  string: { color: 0xf0ead8, roughness: 0.9, metalness: 0 },
  arrow: { color: 0x3a2412 },
} as const;

/** Couleurs des sommets des dominos. */
export const DOMINO_COLORS = { body: 0x1d1d1f, pip: 0xf4f0e6 } as const;

/** Lampe de la tâche finale : matières, ampoule, halo et lumière ponctuelle ; la table est sous le tube. */
export const LAMP = {
  shade: { color: 0xe8d9a8, roughness: 0.6, metalness: 0.1 },
  bulbOff: 0x5a5040,
  bulbLit: 0xfff2a8,
  /** Émission de l'ampoule allumée. */
  bulbIntensity: 3,
  light: { color: 0xffc777, intensity: 6, distance: 6, decay: 2 },
  halo: { color: 0xffd9a0, size: 1.6, opacity: 0.85 },
  /** Hauteur de la table sous le point d'arrivée du tube, en cases. */
  tableDrop: 0.95,
} as const;

/** Caméra qui suit la réaction : vitesse de glissement (1/s, plus grand = plus rapide) et pas de temps maximal (s). */
export const FOLLOW = { rate: 2.5, maxDt: 0.1 } as const;

/** Tube de liaison entre deux étages, déclencheur et tâche finale (rayons en cases). */
export const LINK_TUBE = {
  radius: 0.12,
  opacity: 0.35,
  color: 0xc9a24a,
  roughness: 0.3,
  metalness: 0.8,
  segments: 16,
} as const;

/** Mode debug : nombre de ticks sur lesquels est lissé le temps moyen d'un tick affiché. */
export const DEBUG_TICK_AVERAGE_SAMPLES = 100;

/** Rafraîchissements du HUD par seconde (le DOM n'est pas réécrit à chaque image). */
export const HUD_REFRESH_PER_SECOND = 5;

/** Limites d'images par seconde proposées (0 = illimité), dans l'ordre du cycle. */
export const FRAME_LIMITS: readonly number[] = [30, 60, 0];

/** Limite par défaut (doit figurer dans FRAME_LIMITS). */
export const DEFAULT_FRAME_LIMIT = 60;

/** Images par seconde quand la fenêtre est visible mais n'a pas le focus. */
export const INACTIVE_FPS = 10;

/** Avance (ms) acceptée sur l'échéance d'une image : les images d'écran tombent par pas de vsync. */
export const FRAME_INTERVAL_TOLERANCE_MS = 2;

/** Retard maximal rattrapé en ticks par image ; le reste est crédité par core/offline.ts (catchUp). */
export const MAX_FRAME_SECONDS = 0.25;

/** Clé localStorage de la préférence de limite d'images (hors sauvegarde de partie). */
export const FRAME_LIMIT_STORAGE_KEY = 'clatterworks-frame-limit';

// PROVISOIRE – ambiance minimale (étape 13c), style non final. Couleurs en 0xRRGGBB.
/** Fond du canvas : dégradé CSS vertical (haut → bas). */
export const BACKGROUND_GRADIENT = ['#5a4a3e', '#1f1a17'] as const;

/** Lumières : principale chaude (avec ombre), hémisphère, intensité de l'environnement généré en code. */
export const LIGHTS = {
  sun: { color: 0xffd9a8, intensity: 2.6, position: [6, 12, 8] },
  hemisphere: { sky: 0xffe8cc, ground: 0x4a3426, intensity: 0.5 },
  environmentIntensity: 0.6,
} as const;

/** Ombre de la lumière principale : taille de la carte et marge (en cases) autour de la tour. */
export const SHADOW = { mapSize: 2048, margin: 3, bias: -0.0004 } as const;

/** Flèche de sortie posée sur chaque mécanisme orienté (vue de dessus). */
export const ARROW = { color: 0x3a2412, size: 0.11 } as const;

/** Case où le circuit casse : rouge, forte en édition, discrète en vue normale. */
export const BREAK_MARK = { color: 0xe03a30, opacityEdit: 0.55, opacityView: 0.2 } as const;

/** Surlignage de l'étage visé par « Agrandir » (couleur hex, opacité de la dalle). */
export const GRID_PREVIEW = { color: 0x4fc3f7, opacity: 0.35, margin: 0.25 } as const;

/**
 * Mouvements des mécanismes (étape 22). Les instants sont des fractions de la durée du mécanisme
 * (0 = départ, 1 = départ + durationTicks, voir data/mechanisms.ts), les angles sont en radians, les
 * hauteurs en cases.
 */
export const ANIM = {
  /** Dominos : nombre, angle d'inclinaison final, décalage de départ entre deux dominos, durée d'une chute. */
  domino: { count: 4, fallAngle: 1.35, cascadeStep: 0.22, fallSpan: 0.34 },
  /** Levier : inclinaison de part et d'autre du repos et dépassement (inertie, petit rebond). */
  levier: { tilt: 0.32, overshoot: 1.6 },
  /** Seau : fin du remplissage (début du basculement), angle de bascule, fin de la vidange, hauteurs d'eau. */
  seau: { fillEnd: 0.7, tipAngle: 0.95, drainEnd: 0.9, restWater: 0.02, fullWater: 0.2 },
  /** Ballon : fin de la montée, début de la traction, de combien le poids se soulève, hauteurs. */
  ballon: { riseEnd: 0.8, tugStart: 0.8, tug: 0.05, restY: 0.3, rise: 0.48 },
  /** Cloche : instant de la frappe, angles du marteau (repos, frappe, fin), fin du recul, oscillation. */
  cloche: {
    strikeAt: 0.3,
    hammerRest: 0.7,
    hammerStrike: -1.0,
    hammerEnd: -0.1,
    recoilEnd: 0.5,
    bellAmplitude: 0.55,
    bellDecay: 3.2,
    bellCycles: 2.5,
  },
} as const;

/** Voisinage dans l'éditeur : barres de liaison (vert), flèche d'entrée (laiton) et de sortie (vert) de
 * l'étage ; tailles en cases. */
export const LINKS = {
  linkColor: 0x58c46a,
  entryColor: 0xe0b84f,
  exitColor: 0x58c46a,
  opacity: 0.9,
  barWidth: 0.12,
  barLength: 0.36,
  arrowSize: 0.2,
  /** Distance de la flèche au bord de la grille, hors de la grille. */
  markerOffset: 0.18,
  /** Hauteur au-dessus du sol de l'étage. */
  lift: 0.06,
} as const;
