// Réglages sonores génériques (Web Audio). Les sons du jeu viendront à l'étape 3 : aucun son ici.
// Données pures : aucune logique.

export const MASTER_VOLUME = 0.7;

/** Limiteur (DynamicsCompressorNode) placé avant la sortie : threshold en dB, attack et release en s. */
export const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 } as const;

/** Variation aléatoire de hauteur de chaque voix, ± fraction. */
export const PITCH_JITTER = 0.04;

/** Réglages internes de la synthèse (audio/synth.ts). */
export const SYNTH = {
  /** Souffle de bruit : attaque, marge d'arrêt après sa décroissance, début de lecture aléatoire (≤ s). */
  burst: { attack: 0.002, stopMargin: 0.05, offsetMax: 0.5 },
} as const;
