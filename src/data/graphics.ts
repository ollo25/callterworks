// Réglages graphiques (préréglages bas / moyen / haut : étape 12). Données pures : aucune logique.

/** Nombre maximal de billes dessinées ; au-delà, elles comptent dans la logique sans être affichées. */
export const RENDER_BALL_BUDGET = 5000;

/** Rafraîchissements du HUD par seconde (le DOM n'est pas réécrit à chaque image). */
export const HUD_REFRESH_PER_SECOND = 5;

// PROVISOIRE – réglé à l'œil (étape 11)
/** Tangage des billes qui roulent : oscillation latérale, en cases, et sa fréquence en Hz. */
export const BALL_WOBBLE = { amplitude: 0.025, hz: 2.2 } as const;

/** Couleurs des billes : achetées (bronze) et lâchées au clic. */
export const BALL_COLORS = { normal: 0xb87333, bonus: 0xffd27a } as const;
