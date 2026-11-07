// Touches associées aux actions (valeurs de KeyboardEvent.code). Données pures.
// Manette (plus tard) : A = ouvrir, X = vendre.

export const KEYS = {
  sell: ['KeyV', 'ArrowLeft'],
  open: ['Space', 'KeyO', 'ArrowRight'],
} as const;

/** Paramètre d'adresse de la graine (ex. /?seed=42) : rejoue la même partie. */
export const SEED_PARAM = 'seed';

/** Appuis gardés entre deux ticks de logique (au-delà, les suivants sont perdus). */
export const MAX_QUEUED_ACTIONS = 8;
