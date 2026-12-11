// Réglages sonores (Web Audio) et description des sons du jeu. Données pures : aucune logique.
// Les fichiers viennent de public/audio/ (packs Kenney CC0, voir docs/licences.md). Le code les travaille :
// variante au hasard, hauteur, couches, paliers selon la valeur, limite de voix, bus, limiteur.

export const MASTER_VOLUME = 0.7;

/** Volumes de départ des bus (1 = neutre). La musique est plus basse que les effets. */
export const BUS_VOLUMES = { effects: 1, music: 0.5 } as const;

/** Limiteur (DynamicsCompressorNode) placé avant la sortie : threshold en dB, attack et release en s. */
export const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 } as const;

/**
 * Ton général : préréglages appliqués au bus des effets (étagère d'aigus + passe-bas + facteur de hauteur global).
 * `compensationDb` rend la sonie moyenne des sons identique à celle de A (mesurée, tests/audio/loudness.html).
 * Pour changer le ton du jeu entier, changer `ACTIVE_TONE` (une seule valeur).
 */
export interface TonePreset {
  readonly label: string;
  /** Étagère d'aigus (highshelf) : fréquence (Hz) et gain (dB, 0 = neutre). */
  readonly shelf: { readonly frequency: number; readonly gainDb: number };
  /** Passe-bas : fréquence de coupure (Hz) ; 0 = pas de coupure (valeur laissée au maximum). */
  readonly lowpassHz: number;
  /** Facteur de hauteur global multiplié à chaque son (1 = d'origine). */
  readonly pitch: number;
  /** Gain de compensation de sonie (dB). */
  readonly compensationDb: number;
}

export const TONE_PRESETS = {
  A: {
    label: 'A : actuel',
    shelf: { frequency: 4000, gainDb: 0 },
    lowpassHz: 0,
    pitch: 1,
    compensationDb: 0,
  },
  B: {
    label: 'B : aigus légèrement atténués',
    shelf: { frequency: 4000, gainDb: -4 },
    lowpassHz: 0,
    pitch: 1,
    compensationDb: 0.4,
  },
  C: {
    label: 'C : aigus nettement atténués',
    shelf: { frequency: 3000, gainDb: -9 },
    lowpassHz: 8000,
    pitch: 1,
    compensationDb: 1,
  },
  D: {
    label: 'D : aigus atténués et plus grave',
    shelf: { frequency: 3000, gainDb: -9 },
    lowpassHz: 8000,
    pitch: 0.9,
    compensationDb: 0.6,
  },
} as const satisfies Record<string, TonePreset>;

export type ToneName = keyof typeof TONE_PRESETS;

/** Préréglage de ton utilisé par le jeu. */
export const ACTIVE_TONE: ToneName = 'A';

/** Analyse spectrale de la mesure (tests/audio/loudness.html). */
export const SPECTRUM = {
  /** Au-dessus de cette fréquence (Hz), l'énergie compte comme « aiguë ». */
  highFrom: 4000,
  /** Taille de la FFT (puissance de 2). */
  fftSize: 2048,
  /** Bandes affichées (Hz, bornes hautes ; la dernière va jusqu'à Nyquist). */
  bandEdges: [500, 1000, 2000, 4000, 8000],
} as const;

/** Variation aléatoire de hauteur de chaque voix, ± fraction (valeur par défaut d'une couche). */
export const PITCH_JITTER = 0.04;

/** Réglages internes de la synthèse (audio/synth.ts). */
export const SYNTH = {
  /** Souffle de bruit : attaque, marge d'arrêt après sa décroissance, début de lecture aléatoire (≤ s). */
  burst: { attack: 0.002, stopMargin: 0.05, offsetMax: 0.5 },
} as const;

/** Lecture : dossier des fichiers, graine du hasard sonore, fondu d'une voix coupée par la limite (s). */
export const PLAYBACK = {
  folder: 'audio/',
  /** Flux de hasard propre au son (variantes, hauteur) : il ne touche jamais au hasard du jeu. */
  seed: 20261107,
  voiceFade: 0.03,
  /** Marge ajoutée à la fin estimée d'une voix avant de la considérer finie (s). */
  endMargin: 0.05,
} as const;

/** Mesure de sonie (tests/audio/loudness.html). Sonie = RMS maximal sur une fenêtre glissante, après le limiteur. */
export const LOUDNESS = {
  /** Fenêtre (s). */
  windowSeconds: 0.4,
  /** Silence avant le son (s), pour que le limiteur soit installé (voir docs/environnement.md). */
  leadInSeconds: 0.25,
  /** Durée rendue pour un son (s). */
  renderSeconds: 3,
  /** Niveau visé par famille (dBFS RMS). */
  targetDb: -31,
  /** Écart maximal toléré dans une famille (dB). */
  toleranceDb: 3,
  /** Crête visée par fichier avant le limiteur (dBFS, après volume général) : le limiteur ne sert que de sécurité. */
  preLimiterPeakDb: -4,
  /** Crête maximale tolérée après le limiteur (dBFS) : marge sous 0. */
  peakMaxDb: -1,
  /** Graines utilisées pour mesurer chaque son (variantes et hauteur tirées différemment). */
  seeds: [1, 2, 3, 4, 5, 6],
} as const;

/**
 * Gain d'égalisation de sonie par fichier (dB), calculé d'après la mesure (tests/audio/loudness.html, tableau
 * « Fichiers seuls ») : ramène chaque fichier à LOUDNESS.targetDb, sans dépasser −4 dBFS de crête (le limiteur
 * écraserait les sons très pointus comme les clics). Un son très court reste donc sous la cible.
 */
export const FILE_GAIN_DB: Readonly<Record<string, number>> = {
  'impactWood_light_000.ogg': -3.8,
  'impactWood_light_001.ogg': -2.1,
  'impactWood_light_002.ogg': -4.0,
  'impactWood_medium_000.ogg': -4.5,
  'impactWood_medium_001.ogg': -4.5,
  'impactWood_medium_002.ogg': -4.5,
  'cards-pack-open-1.ogg': -3.4,
  'cards-pack-open-2.ogg': -1.8,
  'impactTin_medium_000.ogg': -3.0,
  'impactTin_medium_001.ogg': -1.7,
  'impactTin_medium_002.ogg': -1.6,
  'chip-lay-1.ogg': 0.9,
  'chip-lay-3.ogg': 0.4,
  'chips-handle-1.ogg': -0.6,
  'chips-handle-3.ogg': 0.0,
  'chips-handle-4.ogg': 0.6,
  'chips-stack-1.ogg': 0.6,
  'chips-stack-3.ogg': 0.1,
  'chips-stack-4.ogg': 0.3,
  'chips-collide-1.ogg': 1.0,
  'impactMetal_light_000.ogg': -6.5,
  'impactMetal_light_001.ogg': -5.9,
  'bong_001.ogg': -6.5,
  'impactSoft_medium_000.ogg': -8.3,
  'impactSoft_medium_001.ogg': -9.6,
  'impactBell_heavy_000.ogg': -7.0,
  'impactGlass_light_000.ogg': -3.7,
  'click_001.ogg': 0.5,
  'click_002.ogg': 0.0,
  'click_003.ogg': 0.5,
  'maximize_006.ogg': -13.5,
  'question_004.ogg': -17.0,
  'drop_002.ogg': -4.9,
  'drop_003.ogg': -5.0,
  'maximize_008.ogg': -12.7,
  'glass_002.ogg': -3.8,
  'confirmation_001.ogg': -15.2,
  'impactTin_medium_003.ogg': -2.0,
  'card-slide-1.ogg': -2.1,
  'card-slide-6.ogg': -0.4,
  'glass_001.ogg': -6.2,
  'back_002.ogg': -4.5,
  'back_004.ogg': -3.8,
  'impactWood_heavy_000.ogg': -7.2,
  'impactWood_heavy_001.ogg': -7.1,
  'impactWood_heavy_002.ogg': -7.9,
  'impactPlate_medium_003.ogg': -7.8,
  'impactMetal_medium_001.ogg': -3.8,
  'impactGlass_heavy_001.ogg': -2.9,
  'confirmation_004.ogg': -17.0,
};

export interface LayerDef {
  /** Variantes : une est tirée à chaque lecture, jamais deux fois de suite la même. */
  readonly files: readonly string[];
  /** Gain de la couche (dB), en plus de l'égalisation du fichier. */
  readonly gainDb: number;
  /** Retard de la couche (s). */
  readonly delay?: number;
  /** Hauteur : facteur de vitesse de lecture (1 = d'origine) et variation ± fraction. */
  readonly rate?: number;
  readonly pitchJitter?: number;
  /** Glissement de hauteur : facteur final atteint à la fin du fichier (déception qui descend). */
  readonly rateEnd?: number;
  /** Répétition : `count` frappes espacées de `interval` s, chaque frappe change de `stepDb` dB. */
  readonly repeat?: { readonly count: number; readonly interval: number; readonly stepDb: number };
}

export interface TierDef {
  /** Valeur minimale (pièces) pour utiliser ce palier ; le palier le plus haut atteint est joué. */
  readonly minValue: number;
  /** Gain du palier (dB). */
  readonly gainDb: number;
  readonly layers: readonly LayerDef[];
}

export interface CueDef {
  /** Famille de mixage : l'écart de sonie est vérifié à l'intérieur d'une famille. */
  readonly family:
    'anticipation' | 'action' | 'coins' | 'ui' | 'rare' | 'counter' | 'order' | 'feedback';
  /** Rôle, affiché sur la page d'écoute. */
  readonly role: string;
  /** Nombre de lectures simultanées du son ; au-delà, la plus ancienne est coupée en fondu. */
  readonly maxVoices: number;
  readonly tiers: readonly TierDef[];
}

const WOOD_LIGHT = [
  'impactWood_light_000.ogg',
  'impactWood_light_001.ogg',
  'impactWood_light_002.ogg',
];
const WOOD_MEDIUM = [
  'impactWood_medium_000.ogg',
  'impactWood_medium_001.ogg',
  'impactWood_medium_002.ogg',
];
const WOOD_HEAVY = [
  'impactWood_heavy_000.ogg',
  'impactWood_heavy_001.ogg',
  'impactWood_heavy_002.ogg',
];
const CHIP_LAY = ['chip-lay-1.ogg', 'chip-lay-3.ogg'];
const CHIPS_HANDLE = ['chips-handle-1.ogg', 'chips-handle-3.ogg', 'chips-handle-4.ogg'];
const CHIPS_STACK = ['chips-stack-1.ogg', 'chips-stack-3.ogg', 'chips-stack-4.ogg'];

/** Les sons du jeu. Les noms servent à `playCue`. Le trésor est le seul à utiliser la cloche et le verre. */
export const CUES = {
  shake: {
    family: 'anticipation',
    role: 'Tremblement avant l’ouverture (3 petits coups de bois, 0,25 s)',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          {
            files: WOOD_LIGHT,
            gainDb: -5,
            pitchJitter: 0.08,
            repeat: { count: 3, interval: 0.08, stepDb: 1.5 },
          },
        ],
      },
    ],
  },
  open: {
    family: 'action',
    role: 'Ouverture : la poupée se sépare (bois + air de carton)',
    maxVoices: 4,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: WOOD_MEDIUM, gainDb: 0, pitchJitter: 0.06 },
          {
            files: ['cards-pack-open-1.ogg', 'cards-pack-open-2.ogg'],
            gainDb: -6,
            delay: 0.03,
            pitchJitter: 0.06,
          },
        ],
      },
    ],
  },
  sell: {
    family: 'action',
    role: 'Vente : tintement de métal et pièce posée',
    maxVoices: 4,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          {
            files: [
              'impactTin_medium_000.ogg',
              'impactTin_medium_001.ogg',
              'impactTin_medium_002.ogg',
            ],
            gainDb: 0,
            pitchJitter: 0.06,
          },
          { files: CHIP_LAY, gainDb: -3, delay: 0.04, pitchJitter: 0.06 },
        ],
      },
    ],
  },
  coins: {
    family: 'coins',
    role: 'Pièces trouvées ou gagnées, par palier de montant (petit < 10, moyen < 50, gros ≥ 50)',
    maxVoices: 6,
    tiers: [
      { minValue: 0, gainDb: 0, layers: [{ files: CHIP_LAY, gainDb: 0, pitchJitter: 0.07 }] },
      {
        minValue: 10,
        gainDb: 1.5,
        layers: [
          { files: CHIPS_HANDLE, gainDb: 0, pitchJitter: 0.07 },
          { files: CHIP_LAY, gainDb: -4, delay: 0.05, pitchJitter: 0.07 },
        ],
      },
      {
        minValue: 50,
        gainDb: 4,
        layers: [
          {
            files: CHIPS_STACK,
            gainDb: -4,
            pitchJitter: 0.06,
            repeat: { count: 3, interval: 0.06, stepDb: -2 },
          },
          { files: ['chips-collide-1.ogg'], gainDb: -8, delay: 0.02, pitchJitter: 0.06 },
          {
            files: ['impactMetal_light_000.ogg', 'impactMetal_light_001.ogg'],
            gainDb: -12,
            delay: 0.1,
            rate: 0.7,
            pitchJitter: 0.04,
          },
        ],
      },
    ],
  },
  empty: {
    family: 'action',
    role: 'Vide : déception douce et drôle (note qui glisse vers le bas + petit bruit sourd)',
    maxVoices: 3,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['bong_001.ogg'], gainDb: 0, rate: 1, rateEnd: 0.6, pitchJitter: 0.03 },
          {
            files: ['impactSoft_medium_000.ogg', 'impactSoft_medium_001.ogg'],
            gainDb: -3,
            delay: 0.12,
            pitchJitter: 0.05,
          },
        ],
      },
    ],
  },
  treasure: {
    family: 'rare',
    role: 'Trésor du cœur : son unique (cloche + verre + cascade de jetons)',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 4,
        layers: [
          { files: ['impactBell_heavy_000.ogg'], gainDb: 0, pitchJitter: 0 },
          { files: ['impactGlass_light_000.ogg'], gainDb: -6, delay: 0.08, pitchJitter: 0 },
          {
            files: CHIPS_STACK,
            gainDb: -6,
            delay: 0.25,
            pitchJitter: 0.05,
            repeat: { count: 6, interval: 0.07, stepDb: -1 },
          },
        ],
      },
    ],
  },
  treasureTick: {
    family: 'counter',
    role: 'Trésor : petit tic de compteur (verre), plus aigu à chaque pièce qui arrive (hauteur réglée dans GAME_AUDIO)',
    maxVoices: 4,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [{ files: ['impactGlass_light_000.ogg'], gainDb: 0, pitchJitter: 0.01 }],
      },
    ],
  },
  treasureEnd: {
    family: 'rare',
    role: 'Trésor : la caisse, quand la dernière pièce arrive (cloche aiguë + verre + pile de jetons), distinct du gros gain ordinaire',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 5,
        layers: [
          { files: ['impactBell_heavy_000.ogg'], gainDb: -2, rate: 1.5, pitchJitter: 0 },
          {
            files: ['impactGlass_light_000.ogg'],
            gainDb: -5,
            rate: 2,
            delay: 0.05,
            pitchJitter: 0,
          },
          {
            files: CHIPS_STACK,
            gainDb: -6,
            delay: 0.08,
            pitchJitter: 0.05,
            repeat: { count: 3, interval: 0.06, stepDb: -2 },
          },
        ],
      },
    ],
  },
  click: {
    family: 'ui',
    role: 'Clic d’interface (bouton Vendre / Ouvrir)',
    maxVoices: 4,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          {
            files: ['click_001.ogg', 'click_002.ogg', 'click_003.ogg'],
            gainDb: 0,
            pitchJitter: 0.05,
          },
        ],
      },
    ],
  },
  trap: {
    family: 'action',
    role: 'Piège : ressort « boing » drôle (montée de ressort puis rebond qui retombe), jamais punitif',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['maximize_006.ogg'], gainDb: 0, rate: 1.15, pitchJitter: 0.05 },
          { files: ['question_004.ogg'], gainDb: -3, delay: 0.14, pitchJitter: 0.05 },
        ],
      },
    ],
  },
  trapTick: {
    family: 'counter',
    role: 'Piège : petit son d’un disque qui repart du compteur (plus grave à chaque disque, hauteur réglée dans GAME_AUDIO)',
    maxVoices: 3,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [{ files: ['drop_002.ogg', 'drop_003.ogg'], gainDb: 0, pitchJitter: 0.02 }],
      },
    ],
  },
  peek: {
    family: 'feedback',
    role: 'Loupe : on regarde dedans (zoom doux + petit éclat de verre)',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['maximize_008.ogg'], gainDb: 0, rate: 1.1, pitchJitter: 0.04 },
          { files: ['glass_002.ogg'], gainDb: -8, delay: 0.1, pitchJitter: 0.04 },
        ],
      },
    ],
  },
  purchase: {
    family: 'feedback',
    role: 'Achat : note montante courte + tintement de pièce',
    maxVoices: 3,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['confirmation_001.ogg'], gainDb: 0, pitchJitter: 0.04 },
          { files: ['impactTin_medium_003.ogg'], gainDb: -6, delay: 0.05, pitchJitter: 0.05 },
        ],
      },
    ],
  },
  paint: {
    family: 'feedback',
    role: 'Peinture dorée : coup de pinceau (glissement) + brillance',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['card-slide-1.ogg', 'card-slide-6.ogg'], gainDb: 0, pitchJitter: 0.05 },
          { files: ['glass_001.ogg'], gainDb: -9, delay: 0.12, rate: 0.9, pitchJitter: 0.03 },
        ],
      },
    ],
  },
  orderLeft: {
    family: 'ui',
    role: 'Client parti : petit « pop » discret, sans pénalité',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['back_002.ogg', 'back_004.ogg'], gainDb: -3, rate: 0.9, pitchJitter: 0.05 },
        ],
      },
    ],
  },
  orderStamp: {
    family: 'order',
    role: 'Commande livrée : tampon posé sur la carte, plus riche à chaque multiplicateur (palier = mult 1, 2, 3, 4)',
    maxVoices: 3,
    tiers: [
      {
        minValue: 0,
        gainDb: 2.5,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, pitchJitter: 0.05 },
          { files: ['impactTin_medium_003.ogg'], gainDb: -8, delay: 0.03, pitchJitter: 0.05 },
        ],
      },
      {
        minValue: 2,
        gainDb: 1.8,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, pitchJitter: 0.05 },
          { files: ['impactPlate_medium_003.ogg'], gainDb: -4, delay: 0.02, pitchJitter: 0.05 },
          { files: ['impactTin_medium_003.ogg'], gainDb: -8, delay: 0.05, pitchJitter: 0.05 },
        ],
      },
      {
        minValue: 3,
        gainDb: 2.3,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, pitchJitter: 0.05 },
          { files: ['impactPlate_medium_003.ogg'], gainDb: -4, delay: 0.02, pitchJitter: 0.05 },
          { files: ['impactMetal_medium_001.ogg'], gainDb: -8, delay: 0.04, pitchJitter: 0.05 },
        ],
      },
      {
        minValue: 4,
        gainDb: 2.5,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, pitchJitter: 0.05 },
          { files: ['impactPlate_medium_003.ogg'], gainDb: -4, delay: 0.02, pitchJitter: 0.05 },
          { files: ['impactMetal_medium_001.ogg'], gainDb: -8, delay: 0.04, pitchJitter: 0.05 },
          { files: ['impactGlass_heavy_001.ogg'], gainDb: -10, delay: 0.08, pitchJitter: 0.03 },
        ],
      },
    ],
  },
  orderStampGold: {
    family: 'order',
    role: 'Commande dorée livrée : le tampon + note montante brillante (palier = mult 1 à 2, puis 3 et plus)',
    maxVoices: 3,
    tiers: [
      {
        minValue: 0,
        gainDb: 1.9,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, pitchJitter: 0.05 },
          { files: ['impactPlate_medium_003.ogg'], gainDb: -4, delay: 0.02, pitchJitter: 0.05 },
          {
            files: ['confirmation_004.ogg'],
            gainDb: -6,
            delay: 0.06,
            rate: 0.9,
            pitchJitter: 0.03,
          },
        ],
      },
      {
        minValue: 3,
        gainDb: 3,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, pitchJitter: 0.05 },
          { files: ['impactPlate_medium_003.ogg'], gainDb: -4, delay: 0.02, pitchJitter: 0.05 },
          {
            files: ['confirmation_004.ogg'],
            gainDb: -6,
            delay: 0.06,
            rate: 0.9,
            pitchJitter: 0.03,
          },
          { files: ['impactGlass_heavy_001.ogg'], gainDb: -10, delay: 0.1, pitchJitter: 0.03 },
        ],
      },
    ],
  },
  grandeBuy: {
    family: 'feedback',
    role: 'Achat de la Grande : l’achat en plus grave et plus ample (note montante lente + bois lourd + pile de jetons)',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: -2.5,
        layers: [
          { files: ['confirmation_001.ogg'], gainDb: 0, rate: 0.8, pitchJitter: 0.02 },
          { files: WOOD_HEAVY, gainDb: -4, delay: 0.03, rate: 0.85, pitchJitter: 0.03 },
          {
            files: ['impactTin_medium_003.ogg'],
            gainDb: -7,
            delay: 0.06,
            rate: 0.8,
            pitchJitter: 0.03,
          },
          {
            files: CHIPS_STACK,
            gainDb: -9,
            delay: 0.12,
            pitchJitter: 0.05,
            repeat: { count: 3, interval: 0.06, stepDb: -2 },
          },
        ],
      },
    ],
  },
  grandeOpen: {
    family: 'action',
    role: 'Ouverture de la Grande : l’ouverture normale en plus grave et plus ample (deux coups de bois lourds ralentis + grand souffle de carton)',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: -1.5,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, rate: 0.7, pitchJitter: 0.03 },
          { files: WOOD_MEDIUM, gainDb: -3, delay: 0.07, rate: 0.6, pitchJitter: 0.03 },
          {
            files: ['cards-pack-open-1.ogg', 'cards-pack-open-2.ogg'],
            gainDb: -5,
            delay: 0.05,
            rate: 0.7,
            pitchJitter: 0.03,
          },
          {
            files: ['impactMetal_medium_001.ogg'],
            gainDb: -10,
            delay: 0.1,
            rate: 0.55,
            pitchJitter: 0.03,
          },
        ],
      },
    ],
  },
  grandeReveal: {
    family: 'rare',
    role: 'Révélation dans la Grande (poupée × 96) : note qui monte, plaque et verre ralentis, jamais la cloche du trésor',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 3,
        layers: [
          { files: ['confirmation_004.ogg'], gainDb: 0, rate: 0.85, pitchJitter: 0.02 },
          {
            files: ['impactPlate_medium_003.ogg'],
            gainDb: -3,
            delay: 0.03,
            rate: 0.7,
            pitchJitter: 0.03,
          },
          {
            files: ['impactGlass_heavy_001.ogg'],
            gainDb: -8,
            delay: 0.1,
            rate: 0.8,
            pitchJitter: 0.02,
          },
        ],
      },
    ],
  },
  shelveSlide: {
    family: 'feedback',
    role: 'Ranger en vitrine : la Superbe glisse vers sa case (frottement de carton, un peu aigu)',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['card-slide-1.ogg', 'card-slide-6.ogg'], gainDb: -1, rate: 1.15, pitchJitter: 0.05 },
        ],
      },
    ],
  },
  shelveLand: {
    family: 'feedback',
    role: 'Ranger en vitrine : la Superbe se pose dans sa case (bois doux + petit tintement de verre + note qui monte), le son de la collection',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 1,
        layers: [
          { files: WOOD_MEDIUM, gainDb: 0, rate: 1.1, pitchJitter: 0.05 },
          { files: ['glass_002.ogg'], gainDb: -5, delay: 0.03, rate: 1.3, pitchJitter: 0.03 },
          { files: ['confirmation_004.ogg'], gainDb: -7, delay: 0.07, rate: 1.25, pitchJitter: 0.02 },
        ],
      },
    ],
  },
  shelveComplete: {
    family: 'rare',
    role: 'Vitrine complète (5e case) : la pose en plus lourd, puis deux notes qui montent (plaque, verre, confirmation), jamais la cloche du trésor',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 2,
        layers: [
          { files: WOOD_HEAVY, gainDb: 0, rate: 1.05, pitchJitter: 0.03 },
          { files: ['impactPlate_medium_003.ogg'], gainDb: -4, delay: 0.02, rate: 1.1, pitchJitter: 0.03 },
          { files: ['confirmation_004.ogg'], gainDb: -5, delay: 0.07, rate: 1.1, pitchJitter: 0.02 },
          { files: ['confirmation_004.ogg'], gainDb: -6, delay: 0.2, rate: 1.5, pitchJitter: 0.02 },
          { files: ['glass_001.ogg'], gainDb: -7, delay: 0.14, rate: 1.4, pitchJitter: 0.03 },
        ],
      },
    ],
  },
  cede: {
    family: 'action',
    role: 'Céder au collectionneur : la miniature enfle (zoom doux) puis éclate en pièces (tintement d’étain, pile de jetons)',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 0,
        layers: [
          { files: ['maximize_008.ogg'], gainDb: 0, rate: 1.3, pitchJitter: 0.03 },
          {
            files: [
              'impactTin_medium_000.ogg',
              'impactTin_medium_001.ogg',
              'impactTin_medium_002.ogg',
            ],
            gainDb: 0,
            delay: 0.16,
            pitchJitter: 0.05,
          },
          { files: ['chips-collide-1.ogg'], gainDb: -3, delay: 0.17, pitchJitter: 0.05 },
          { files: CHIPS_HANDLE, gainDb: -3, delay: 0.2, pitchJitter: 0.05 },
        ],
      },
    ],
  },
  cedeEnd: {
    family: 'coins',
    role: 'Cession : la caisse quand la dernière pièce arrive au compteur (plaque, métal, cascade de jetons) ; s’ajoute au son de gros gain des pièces',
    maxVoices: 2,
    tiers: [
      {
        minValue: 0,
        gainDb: 3,
        layers: [
          { files: ['impactPlate_medium_003.ogg'], gainDb: -2, rate: 1.2, pitchJitter: 0.03 },
          { files: ['impactMetal_medium_001.ogg'], gainDb: -6, delay: 0.03, rate: 1.2, pitchJitter: 0.03 },
          {
            files: CHIPS_STACK,
            gainDb: -5,
            delay: 0.06,
            pitchJitter: 0.05,
            repeat: { count: 4, interval: 0.06, stepDb: -1.5 },
          },
        ],
      },
    ],
  },
} as const satisfies Record<string, CueDef>;

export type CueName = keyof typeof CUES;

/** Branchement des événements de sensation sur les sons (audio/gameAudio.ts). */
export const GAME_AUDIO = {
  /** Pièces d'une vague qui jouent un petit son d'arrivée au compteur (les autres sont muettes) : pas de bouillie à 40. */
  coinTicksMax: 6,
  /** Palier sonore (valeur passée à `coins`) du petit son d'arrivée : le plus léger. */
  coinTickValue: 0,
  /** Trésor : au plus ce nombre de tics de compteur (répartis ; la dernière pièce est réservée au son final). */
  treasureTicksMax: 8,
  /** Trésor : facteur de hauteur du premier et du dernier tic (monte au fil des pièces). */
  treasureTickRate: { first: 1, last: 1.9 },
  /** Cession : au plus ce nombre de petits sons d'arrivée de pièce (la dernière est réservée au son de gros gain). */
  cedeTicksMax: 6,
  /** Piège : au plus ce nombre de petits sons de disque (jamais le premier ni le dernier ; voir audio/trapTicks.ts). */
  trapTicksMax: 3,
  /** Piège : facteur de hauteur du premier et du dernier petit son (descend au fil de la perte). */
  trapTickRate: { first: 1.2, last: 0.8 },
  /** Piège (scénario mesuré et page d'écoute) : 1er disque et intervalle entre disques (s), relevés au navigateur (graine 289). */
  trapScenario: { firstDisc: 0.075, discInterval: 0.075, discs: 6 },
  /** Instants (s après la révélation) du scénario trésor mesuré et de la page d'écoute, relevés au navigateur (graines 71, 289). */
  treasureScenario: { firstTick: 0.7, tickInterval: 0.12, final: 1.55 },
} as const;
