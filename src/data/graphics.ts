import type { MechanismId } from './mechanisms.ts';

// Réglages graphiques (préréglages bas / moyen / haut : étape 12). Données pures : aucune logique.

/** Matériaux de la tour (bois et laiton, sans texture). */
export const TOWER_MATERIALS = {
  slab: { color: 0x8a5a33, roughness: 0.85, metalness: 0 },
  gridLine: 0x5b3a20,
  brass: { color: 0xb5893a, roughness: 0.35, metalness: 0.85 },
} as const;

// PROVISOIRE – boîtes colorées en attendant les vrais modèles (étape 22). Couleurs en 0xRRGGBB.
export const MECHANISM_COLORS = {
  domino: 0xd9c9a3,
  rampe: 0x6fa8dc,
  levier: 0xe07a5f,
  seau: 0x4f7cac,
  ballon: 0xd1495b,
  cloche: 0xedae49,
  fourche: 0x81b29a,
  porteET: 0xb8a1d9,
} as const satisfies Record<MechanismId, number>;

/** Boîte d'un mécanisme (largeur et hauteur en cases) et éclairage bref quand il se déclenche. */
export const MECHANISM_BOX = { size: 0.7, height: 0.4 } as const;
/** Lampe de la tâche finale : éteinte, puis allumée (couleur d'émission). */
export const LAMP = { offColor: 0x4a4030, litColor: 0xfff2a8, litIntensity: 2 } as const;
export const MECHANISM_FLASH = { durationMs: 450, intensity: 1.2, color: 0xffffff } as const;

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
