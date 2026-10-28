// Réglages graphiques (préréglages bas / moyen / haut : étape 12). Données pures : aucune logique.

/** Nombre maximal de billes dessinées ; au-delà, elles comptent dans la logique sans être affichées. */
export const RENDER_BALL_BUDGET = 5000;

/** Mode debug : billes ajoutées à chaque appui sur la touche de test de charge (B). */
export const DEBUG_LOAD_BALLS = 5000;

/** Mode debug : nombre de ticks sur lesquels est lissé le temps moyen d'un tick affiché. */
export const DEBUG_TICK_AVERAGE_SAMPLES = 100;

/** Rafraîchissements du HUD par seconde (le DOM n'est pas réécrit à chaque image). */
export const HUD_REFRESH_PER_SECOND = 5;

// PROVISOIRE – réglé à l'œil (étape 11)
/** Tangage des billes qui roulent : oscillation latérale, en cases, et sa fréquence en Hz. */
export const BALL_WOBBLE = { amplitude: 0.025, hz: 2.2 } as const;

/** Couleurs des billes : achetées (bronze) et lâchées au clic. */
export const BALL_COLORS = { normal: 0xb87333, bonus: 0xffd27a } as const;

// PROVISOIRE – réglé à l'œil (étape 17)
/** Teinte d'une bille selon sa valeur, en multiple de la valeur de départ : le dernier palier dont
 * `minRatio` est atteint s'applique. Ordre croissant. */
export const BALL_VALUE_TIERS: readonly {
  readonly minRatio: number;
  readonly color: number;
  /** Palier de la bille « normale » (valeur de départ) : la bille lâchée au clic y garde sa couleur bonus. */
  readonly plain?: true;
}[] = [
  { minRatio: 0, color: 0x7d5a40 },
  { minRatio: 0.9, color: 0xb87333, plain: true },
  { minRatio: 1.3, color: 0xdc9a3c },
  { minRatio: 2, color: 0xffc83d },
  { minRatio: 4, color: 0xfff0a0 },
];

/** Écart latéral (en cases) des deux billes issues d'un diviseur, et vitesse à laquelle elles s'écartent (cases/s). */
export const SPLIT_LANE = { offset: 0.1, speed: 0.6 } as const;

/** Chiffres flottants (DOM, éléments réutilisés) : nombre maximal affiché en même temps, délai minimal
 * entre deux chiffres d'une même case (un seul chiffre par intervalle, pas un par bille), durée et montée. */
export const FLOATERS = {
  poolSize: 24,
  minIntervalSeconds: 0.5,
  durationMs: 1200,
  risePx: 44,
} as const;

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

/** Matériaux de la tour (bois et laiton, sans texture). */
export const TOWER_MATERIALS = {
  slab: { color: 0x8a5a33, roughness: 0.85, metalness: 0 },
  /** Dalle d'un étage cassé : translucide pour montrer la goulotte dessous. */
  slabBroken: { color: 0x8a5a33, roughness: 0.85, metalness: 0, opacity: 0.45 },
  gridLine: 0x5b3a20,
  track: { color: 0xc9a24a, roughness: 0.35, metalness: 0.85 },
  ring: { color: 0xe0b84f, roughness: 0.25, metalness: 0.9 },
  splitter: { color: 0xb07a3a, roughness: 0.35, metalness: 0.85 },
  brass: { color: 0xb5893a, roughness: 0.35, metalness: 0.85 },
  chute: { color: 0xa06a32, roughness: 0.5, metalness: 0.6 },
  lift: { color: 0xb5893a, roughness: 0.4, metalness: 0.8, shaftOpacity: 0.18 },
} as const;

/** Bille : métal brillant. */
export const BALL_MATERIAL = { roughness: 0.15, metalness: 0.95 } as const;

/** Trou ouvert dans la dalle d'un étage cassé : demi-côté autour du point de chute, en cases. */
export const BREAK_HOLE_HALF = 0.3;

/** Flèche de sens posée sur chaque pièce orientée (vue de dessus). */
export const ARROW = { color: 0x3a2412, size: 0.11 } as const;

/** Case où le circuit casse : rouge, forte en édition, discrète en vue normale. */
export const BREAK_MARK = { color: 0xe03a30, opacityEdit: 0.55, opacityView: 0.2 } as const;

/** Tube de liaison entre deux étages (étape 16) : enveloppe la chute de la bille. Rayons et hauteurs en cases. */
export const LINK_TUBE = {
  radius: 0.2,
  /** Le tube dépasse au-dessus du départ (étages) pour recevoir la bille qui roule. */
  topExtension: 0.25,
  /** Rayon des tuyaux horizontaux collecteur → ascenseur → distributeur. */
  pipeRadius: 0.16,
  opacity: 0.35,
  color: 0xc9a24a,
  roughness: 0.3,
  metalness: 0.8,
  segments: 16,
} as const;

/** Durée du clignotement du compteur de billes bonus quand la limite est atteinte (ms). */
export const BONUS_FLASH_MS = 600;

/** Surlignage de l'étage visé par « Agrandir » (couleur hex, opacité de la dalle). */
export const GRID_PREVIEW = { color: 0x4fc3f7, opacity: 0.35, margin: 0.25 } as const;
