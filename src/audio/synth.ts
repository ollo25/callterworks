// Briques de synthèse (Web Audio). Les fonctions écrivent dans n'importe quel BaseAudioContext : le jeu
// (AudioContext) et une mesure de sonie (OfflineAudioContext) utilisent exactement le même code.
// Étape 3 : les sons du jeu viennent de fichiers (engine.ts). Seul createMaster (volume général + limiteur) sert ;
// le reste (bruit, enveloppes, tone, burst) n'est pas utilisé par le jeu.
import { LIMITER, MASTER_VOLUME, SYNTH } from '../data/audio.ts';

export interface SynthEnv {
  /** Bruit blanc partagé (voir createNoise). */
  noise: AudioBuffer;
  /** Nombre dans [0, 1[ : Math.random en jeu, valeur fixe pour la mesure. */
  random: () => number;
}

/** Plancher des enveloppes exponentielles (une rampe exponentielle ne peut pas partir de 0). */
const SILENCE = 0.0001;

/** 1 s de bruit blanc. */
export function createNoise(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Générateur congruentiel fixe : le même bruit à chaque lancement (mesures comparables).
  let x = 12345;
  for (let i = 0; i < length; i++) {
    x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
    data[i] = (x / 0x7fffffff) * 2 - 1;
  }
  return buffer;
}

/** Volume général puis limiteur, puis la sortie : renvoie le nœud où brancher les voix. */
export function createMaster(ctx: BaseAudioContext, volume = MASTER_VOLUME): GainNode {
  const master = ctx.createGain();
  master.gain.value = volume;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = LIMITER.threshold;
  limiter.knee.value = LIMITER.knee;
  limiter.ratio.value = LIMITER.ratio;
  limiter.attack.value = LIMITER.attack;
  limiter.release.value = LIMITER.release;
  master.connect(limiter);
  limiter.connect(ctx.destination);
  return master;
}

/** Enveloppe : monte à `peak` en `attack` s, puis décroît exponentiellement en `decay` s. */
export function envelope(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  peak: number,
  attack: number,
  decay: number,
): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(attack > 0 ? SILENCE : peak, t);
  if (attack > 0) g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(SILENCE, t + attack + decay);
  g.connect(out);
  return g;
}

export function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
): OscillatorNode {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.connect(out);
  osc.start(t);
  osc.stop(t + duration);
  return osc;
}

/** Souffle de bruit filtré (passe-bande, passe-bas ou passe-haut) avec son enveloppe. */
export function burst(
  ctx: BaseAudioContext,
  env: SynthEnv,
  out: AudioNode,
  t: number,
  filter: BiquadFilterType,
  freq: number,
  q: number,
  peak: number,
  decay: number,
): BiquadFilterNode {
  const src = ctx.createBufferSource();
  src.buffer = env.noise;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  f.Q.value = q;
  const g = envelope(ctx, out, t, peak, SYNTH.burst.attack, decay);
  src.connect(f).connect(g);
  src.start(t, env.random() * SYNTH.burst.offsetMax);
  src.stop(t + decay + SYNTH.burst.stopMargin);
  return f;
}
