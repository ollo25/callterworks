import type { MechanismId } from './mechanisms.ts';

// Sons provisoires synthétisés (Web Audio, aucun fichier) : un son par mécanisme et un pour la lampe.
// Données pures : aucune logique. Gains alignés par mesure (tests/audio/loudness.html : sonie à ±3 dB,
// crête < 0 dBFS), remplacés par de vrais enregistrements plus tard.

/** Voix jouées en même temps, tous sons confondus ; au-delà, le son est ignoré. */
export const MAX_VOICES = 8;

export const MASTER_VOLUME = 0.7;

/** Limiteur (DynamicsCompressorNode) placé avant la sortie : threshold en dB, attack et release en s. */
export const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 } as const;

/** Un son par mécanisme (même ceux qui ne sont pas encore posables) et un pour la lampe : le typage garantit
 * qu'aucun événement n'est sans son. */
export type SoundId = MechanismId | 'lampe';

interface SoundBase {
  /** Volume d'une voix (0 à 1, avant MASTER_VOLUME). */
  readonly gain: number;
  /** Écart minimal entre deux voix de ce son, en ms : au-delà, les événements sont regroupés. */
  readonly minIntervalMs: number;
}

export type SoundSpec = SoundBase &
  (
    | {
        /** Domino : rafale de clics secs. */
        readonly kind: 'clicks';
        readonly count: number;
        readonly spacing: number;
        readonly freq: number;
        readonly decay: number;
      }
    | {
        /** Rampe : roulement bref (bruit filtré dont la fréquence monte). */
        readonly kind: 'roll';
        readonly duration: number;
        readonly freqFrom: number;
        readonly freqTo: number;
      }
    | {
        /** Levier : « clonk » de bois. */
        readonly kind: 'clonk';
        readonly freq: number;
        readonly decay: number;
      }
    | {
        /** Seau : glouglou puis éclaboussure. */
        readonly kind: 'water';
        readonly bubbles: number;
        readonly duration: number;
        readonly freqFrom: number;
        readonly freqTo: number;
        readonly splashAt: number;
        readonly splashDecay: number;
      }
    | {
        /** Ballon : couinement montant puis « pop » doux. */
        readonly kind: 'pop';
        readonly freqFrom: number;
        readonly freqTo: number;
        readonly sweep: number;
        readonly popDecay: number;
      }
    | {
        /** Cloche : « ding » de laiton (partiels inharmoniques, longue résonance). */
        readonly kind: 'ding';
        readonly delay: number;
        readonly freq: number;
        readonly partials: readonly number[];
        readonly decay: number;
      }
    | {
        /** Lampe : clic d'interrupteur puis accord chaud. */
        readonly kind: 'lamp';
        readonly clickFreq: number;
        readonly chord: readonly number[];
        readonly attack: number;
        readonly decay: number;
      }
  );

export const SOUNDS: Record<SoundId, SoundSpec> = {
  domino: {
    kind: 'clicks',
    gain: 0.64,
    minIntervalMs: 150,
    count: 4,
    spacing: 0.11,
    freq: 2400,
    decay: 0.03,
  },
  rampe: {
    kind: 'roll',
    gain: 0.88,
    minIntervalMs: 150,
    duration: 0.3,
    freqFrom: 250,
    freqTo: 900,
  },
  levier: { kind: 'clonk', gain: 0.315, minIntervalMs: 100, freq: 170, decay: 0.16 },
  seau: {
    kind: 'water',
    gain: 0.157,
    minIntervalMs: 200,
    bubbles: 8,
    duration: 1.0,
    freqFrom: 350,
    freqTo: 900,
    splashAt: 1.05,
    splashDecay: 0.35,
  },
  ballon: {
    kind: 'pop',
    gain: 0.205,
    minIntervalMs: 200,
    freqFrom: 450,
    freqTo: 1500,
    sweep: 0.3,
    popDecay: 0.07,
  },
  cloche: {
    kind: 'ding',
    gain: 0.095,
    minIntervalMs: 150,
    delay: 0.12,
    freq: 1318.5,
    partials: [1, 2.76, 5.4],
    decay: 1.3,
  },
  // Fourche et porte ET (pas encore posables) : sons courts et discrets.
  fourche: { kind: 'clonk', gain: 0.376, minIntervalMs: 100, freq: 300, decay: 0.08 },
  porteET: {
    kind: 'clicks',
    gain: 0.75,
    minIntervalMs: 100,
    count: 2,
    spacing: 0.06,
    freq: 1800,
    decay: 0.03,
  },
  lampe: {
    kind: 'lamp',
    gain: 0.21,
    minIntervalMs: 300,
    clickFreq: 3000,
    chord: [261.6, 329.6, 392, 523.3],
    attack: 0.03,
    decay: 1.0,
  },
};

/** Volume d'une voix qui regroupe n événements : gain × min(maxBoost, 1 + log2(n) × step). */
export const GROUP_BOOST = { step: 0.15, maxBoost: 1.6 } as const;

/** Baisse aléatoire du gain de chaque voix, de 0 à cette fraction (jamais de hausse : la crête mesurée reste la borne). */
export const GAIN_DIP = 0.25;

/** Variation aléatoire de hauteur de chaque voix, ± fraction. */
export const PITCH_JITTER = 0.04;

/**
 * Réglages internes de la synthèse (audio/synth.ts), regroupés par type de son. Durées en secondes,
 * fréquences en Hz, niveaux en multiples du niveau de la voix, `q` = facteur de qualité des filtres.
 */
export const SYNTH = {
  /** Silence ajouté après la dernière enveloppe d'une voix (comptée dans sa durée), s. */
  tail: 0.1,
  /** Souffle de bruit : attaque, marge d'arrêt après sa décroissance, début de lecture aléatoire (≤ s). */
  burst: { attack: 0.002, stopMargin: 0.05, offsetMax: 0.5 },
  clicks: {
    jitter: 0.01,
    freqSpread: 0.2,
    q: 4,
    fade: 0.1,
    bodyLevel: 0.5,
    bodyAttack: 0.001,
    bodyDecayRatio: 1.5,
    bodyFreqRatio: 0.35,
    bodyLength: 0.1,
  },
  roll: { q: 1.5, level: 2, peakAt: 0.8, tail: 0.05, stopTail: 0.1 },
  clonk: {
    level: 1.6,
    attack: 0.001,
    startRatio: 1.8,
    dropTime: 0.04,
    bodyTail: 0.05,
    noiseFreq: 900,
    noiseQ: 1,
    noiseDecay: 0.03,
  },
  water: {
    spreadMin: 0.8,
    spreadRange: 0.4,
    bubbleLevel: 1.6,
    bubbleAttack: 0.004,
    bubbleDecay: 0.06,
    bubbleLength: 0.12,
    riseRatio: 1.8,
    riseTime: 0.06,
    highFreq: 1200,
    highQ: 0.7,
    highLevel: 0.7,
    lowFreq: 600,
    lowQ: 0.7,
    lowLevel: 0.5,
  },
  pop: {
    attack: 0.01,
    sweepTail: 0.05,
    popLevel: 1.5,
    popAttack: 0.001,
    popFreqFrom: 400,
    popFreqTo: 120,
    popTail: 0.05,
    noiseFreq: 1500,
    noiseQ: 0.7,
    noiseLevel: 0.8,
    noiseDecay: 0.03,
  },
  ding: {
    attack: 0.002,
    level: 1.2,
    levelFall: 1.5,
    decayFall: 0.6,
    tail: 0.05,
    noiseFreqRatio: 2,
    noiseQ: 2,
    noiseLevel: 0.5,
    noiseDecay: 0.015,
  },
  lamp: {
    clickQ: 1,
    clickLevel: 1.2,
    clickDecay: 0.012,
    clackAt: 0.025,
    clackFreqRatio: 0.5,
    clackQ: 3,
    clackLevel: 0.8,
    clackDecay: 0.015,
    chordAt: 0.06,
    chordLevel: 1.4,
    tail: 0.05,
  },
} as const;
