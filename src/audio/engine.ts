// Moteur sonore : joue les sons de src/data/audio.ts (fichiers décodés) dans n'importe quel BaseAudioContext.
// Le jeu (AudioContext) et la mesure de sonie (OfflineAudioContext) utilisent exactement ce code.
// Chaîne : voix -> groupe du son (fondu) -> bus effets -> ton (étagère, passe-bas, compensation) -> général -> limiteur -> sortie.
import { createRng } from '../core/rng.ts';
import type { Rng } from '../core/rng.ts';
import {
  BUS_VOLUMES,
  CUES,
  FILE_GAIN_DB,
  MASTER_VOLUME,
  PITCH_JITTER,
  PLAYBACK,
  ACTIVE_TONE,
  TONE_PRESETS,
} from '../data/audio.ts';
import type { CueName, LayerDef, TierDef, ToneName } from '../data/audio.ts';
import { createMaster } from './synth.ts';

export type BufferMap = ReadonlyMap<string, AudioBuffer>;

export interface BusVolumes {
  master: number;
  effects: number;
  music: number;
}

interface Voice {
  group: GainNode;
  sources: AudioBufferSourceNode[];
  /** Fin estimée (secondes du contexte). */
  end: number;
}

export interface AudioEngine {
  /** Joue le son `name` ; `value` (pièces) choisit le palier, `rate` multiplie la hauteur. Renvoie la fin estimée (s du contexte). */
  play(name: CueName, value?: number, at?: number, rate?: number): number;
  setBusVolume(bus: keyof BusVolumes, value: number): void;
  /** Change le ton général (préréglage de TONE_PRESETS) : filtres, hauteur globale, compensation de sonie. */
  setTone(tone: ToneName): void;
  readonly buses: { master: GainNode; effects: GainNode; music: GainNode };
}

const dbToGain = (db: number): number => Math.pow(10, db / 20);

/** Fichiers à charger pour tous les sons. */
export function allFiles(): string[] {
  const files = new Set<string>();
  for (const cue of Object.values(CUES)) {
    for (const tier of cue.tiers)
      for (const layer of tier.layers) for (const f of layer.files) files.add(f);
  }
  return [...files];
}

/** Charge et décode les fichiers (fetch + decodeAudioData). Un fichier manquant lève une erreur. */
export async function loadBuffers(
  ctx: BaseAudioContext,
  files: readonly string[],
  base: string,
): Promise<Map<string, AudioBuffer>> {
  const entries = await Promise.all(
    files.map(async (file) => {
      const res = await fetch(base + PLAYBACK.folder + file);
      if (!res.ok) throw new Error(`Son introuvable : ${file} (${res.status})`);
      return [file, await ctx.decodeAudioData(await res.arrayBuffer())] as const;
    }),
  );
  return new Map(entries);
}

function pickTier(tiers: readonly TierDef[], value: number): TierDef {
  let chosen = tiers[0];
  for (const tier of tiers) if (value >= tier.minValue) chosen = tier;
  if (!chosen) throw new Error('Son sans palier');
  return chosen;
}

export function createEngine(
  ctx: BaseAudioContext,
  buffers: BufferMap,
  seed: number = PLAYBACK.seed,
  tone: ToneName = ACTIVE_TONE,
): AudioEngine {
  const rng: Rng = createRng(seed);
  const master = createMaster(ctx, MASTER_VOLUME);
  const effects = ctx.createGain();
  effects.gain.value = BUS_VOLUMES.effects;
  // Ton général sur le bus des effets : étagère d'aigus, passe-bas, compensation de sonie.
  const shelf = ctx.createBiquadFilter();
  shelf.type = 'highshelf';
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  const compensation = ctx.createGain();
  effects.connect(shelf).connect(lowpass).connect(compensation).connect(master);
  let pitchMul = 1;
  function setTone(name: ToneName): void {
    const p = TONE_PRESETS[name];
    shelf.frequency.value = p.shelf.frequency;
    shelf.gain.value = p.shelf.gainDb;
    lowpass.frequency.value = p.lowpassHz > 0 ? p.lowpassHz : ctx.sampleRate / 2;
    compensation.gain.value = dbToGain(p.compensationDb);
    pitchMul = p.pitch;
  }
  setTone(tone);
  const music = ctx.createGain();
  music.gain.value = BUS_VOLUMES.music;
  music.connect(master);

  const voices = new Map<CueName, Voice[]>();
  const lastPick = new Map<string, number>();

  function pickFile(key: string, files: readonly string[]): string {
    let i = rng.int(0, files.length - 1);
    const last = lastPick.get(key);
    if (files.length > 1 && i === last) i = (i + 1 + rng.int(0, files.length - 2)) % files.length;
    lastPick.set(key, i);
    const file = files[i];
    if (file === undefined) throw new Error('Son sans fichier');
    return file;
  }

  /** Programme une frappe d'une couche ; renvoie la fin estimée. */
  function hit(
    voice: Voice,
    key: string,
    layer: LayerDef,
    tierDb: number,
    extraDb: number,
    t: number,
    rateMul: number,
  ): number {
    const file = pickFile(key, layer.files);
    const buffer = buffers.get(file);
    if (!buffer) throw new Error(`Son non chargé : ${file}`);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const jitter = layer.pitchJitter ?? PITCH_JITTER;
    const rate = rateMul * (layer.rate ?? 1) * (1 + (rng.next() * 2 - 1) * jitter);
    src.playbackRate.setValueAtTime(rate, t);
    let slowest = rate;
    if (layer.rateEnd !== undefined) {
      const endRate = layer.rateEnd * (rate / (layer.rate ?? 1));
      src.playbackRate.linearRampToValueAtTime(endRate, t + buffer.duration);
      slowest = Math.min(rate, endRate);
    }
    const g = ctx.createGain();
    g.gain.value = dbToGain((FILE_GAIN_DB[file] ?? 0) + layer.gainDb + tierDb + extraDb);
    src.connect(g).connect(voice.group);
    src.start(t);
    voice.sources.push(src);
    return t + buffer.duration / slowest;
  }

  function stopVoice(voice: Voice, now: number): void {
    const fade = PLAYBACK.voiceFade;
    voice.group.gain.cancelScheduledValues(now);
    voice.group.gain.setValueAtTime(voice.group.gain.value, now);
    voice.group.gain.linearRampToValueAtTime(0, now + fade);
    for (const s of voice.sources) {
      try {
        s.stop(now + fade);
      } catch {
        // source déjà arrêtée : rien à faire
      }
    }
    voice.end = now + fade;
  }

  function play(name: CueName, value = 0, at?: number, rateMul = 1): number {
    const now = ctx.currentTime;
    const t0 = at ?? now;
    const def = CUES[name];
    const list = (voices.get(name) ?? []).filter((v) => v.end > now);
    while (list.length >= def.maxVoices) {
      const oldest = list.shift();
      if (oldest) stopVoice(oldest, now);
    }
    const tier = pickTier(def.tiers, value);
    const toneRate = rateMul * pitchMul;
    const group = ctx.createGain();
    group.connect(effects);
    const voice: Voice = { group, sources: [], end: t0 };
    tier.layers.forEach((layer, li) => {
      const rep = layer.repeat ?? { count: 1, interval: 0, stepDb: 0 };
      for (let i = 0; i < rep.count; i++) {
        const t = t0 + (layer.delay ?? 0) + i * rep.interval;
        const end = hit(voice, `${name}:${li}`, layer, tier.gainDb, i * rep.stepDb, t, toneRate);
        voice.end = Math.max(voice.end, end);
      }
    });
    voice.end += PLAYBACK.endMargin;
    list.push(voice);
    voices.set(name, list);
    return voice.end;
  }

  function setBusVolume(bus: keyof BusVolumes, value: number): void {
    const node = bus === 'master' ? master : bus === 'effects' ? effects : music;
    node.gain.value = value;
  }

  return { play, setBusVolume, setTone, buses: { master, effects, music } };
}
