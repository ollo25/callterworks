// Sons provisoires synthétisés (Web Audio, aucun fichier). Données pures : aucune logique.
// PROVISOIRE – gains normalisés par mesure (sonie alignée à ±1 dB, 2026-10-27), remplacés par de vrais enregistrements plus tard.

/** Voix jouées en même temps, tous sons confondus ; au-delà, le son est ignoré. */
export const MAX_VOICES = 8;

export const MASTER_VOLUME = 0.35;

/** Limiteur (DynamicsCompressorNode) placé avant la sortie : threshold en dB, attack et release en s. */
export const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 } as const;

export type SoundId = 'drop' | 'hit' | 'landing' | 'cash';

export interface SoundSpec {
  /** Volume d'une voix (0 à 1, avant MASTER_VOLUME). */
  readonly gain: number;
  /** Écart minimal entre deux voix de ce son, en ms : au-delà, les événements sont regroupés. */
  readonly minIntervalMs: number;
  /** Fréquences de base (Hz) ; une est tirée au hasard à chaque voix. */
  readonly pitches: readonly number[];
  /** Variation aléatoire de hauteur, ± fraction. */
  readonly detune: number;
  /** Variation aléatoire de hauteur à chaque voix, ± demi-tons (0 = hauteurs fixées par `pitches`). */
  readonly semitones: number;
  /** Durée de la décroissance, en s. */
  readonly decay: number;
}

export const SOUNDS: Record<SoundId, SoundSpec> = {
  // Bille lâchée au clic : petit « toc » boisé.
  drop: { gain: 0.22, minIntervalMs: 40, pitches: [520], detune: 0.05, semitones: 3, decay: 0.08 },
  // Cliquetis : passage dans une pièce à effet.
  hit: {
    gain: 0.15,
    minIntervalMs: 70,
    pitches: [2400, 2700, 3000],
    detune: 0.04,
    semitones: 2,
    decay: 0.05,
  },
  // Atterrissage après une chute.
  landing: {
    gain: 0.22,
    minIntervalMs: 80,
    pitches: [330, 370],
    detune: 0.06,
    semitones: 3,
    decay: 0.07,
  },
  // Encaissement : tintement sur une gamme pentatonique (do, ré, mi, sol, la).
  cash: {
    gain: 0.155,
    minIntervalMs: 160,
    pitches: [1046.5, 1174.7, 1318.5, 1568.0, 1760.0],
    detune: 0,
    semitones: 0,
    decay: 0.35,
  },
};

/** Volume d'une voix qui regroupe n événements : gain × min(maxBoost, 1 + log2(n) × step). */
export const GROUP_BOOST = { step: 0.15, maxBoost: 1.6 } as const;

/** Baisse aléatoire du gain de chaque voix, de 0 à cette fraction (jamais de hausse : la crête mesurée reste la borne). */
export const GAIN_DIP = 0.25;
