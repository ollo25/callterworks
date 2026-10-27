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
