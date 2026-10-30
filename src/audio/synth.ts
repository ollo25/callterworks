// Synthèse des sons (Web Audio). Les fonctions écrivent dans n'importe quel BaseAudioContext : le jeu
// (AudioContext) et la mesure de sonie (OfflineAudioContext, tests/audio/loudness.html) utilisent
// exactement le même code. Aucun fichier son.
import { LIMITER, MASTER_VOLUME, PITCH_JITTER, SYNTH, type SoundSpec } from '../data/audio.ts';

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
function envelope(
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

function tone(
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
function burst(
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

/** Joue une voix de `spec` à l'instant t dans `out` ; renvoie sa durée en secondes. `level` = gain
 * final de la voix (spec.gain × regroupement × variation). */
export function renderSound(
  ctx: BaseAudioContext,
  out: AudioNode,
  spec: SoundSpec,
  t: number,
  level: number,
  env: SynthEnv,
): number {
  const jitter = 1 + (env.random() * 2 - 1) * PITCH_JITTER;
  const k = SYNTH;
  switch (spec.kind) {
    case 'clicks': {
      const c = k.clicks;
      for (let i = 0; i < spec.count; i++) {
        const at = t + i * spec.spacing + env.random() * c.jitter;
        const f = spec.freq * jitter * (1 - c.freqSpread / 2 + c.freqSpread * env.random());
        burst(ctx, env, out, at, 'bandpass', f, c.q, level * (1 - c.fade * i), spec.decay);
        // Corps boisé du clic.
        tone(
          ctx,
          envelope(ctx, out, at, level * c.bodyLevel, c.bodyAttack, spec.decay * c.bodyDecayRatio),
          at,
          f * c.bodyFreqRatio,
          c.bodyLength,
        );
      }
      return (spec.count - 1) * spec.spacing + spec.decay + k.tail;
    }
    case 'roll': {
      const r = k.roll;
      const src = ctx.createBufferSource();
      src.buffer = env.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = r.q;
      f.frequency.setValueAtTime(spec.freqFrom * jitter, t);
      f.frequency.exponentialRampToValueAtTime(spec.freqTo * jitter, t + spec.duration);
      const g = ctx.createGain();
      g.gain.setValueAtTime(SILENCE, t);
      g.gain.exponentialRampToValueAtTime(level * r.level, t + spec.duration * r.peakAt);
      g.gain.exponentialRampToValueAtTime(SILENCE, t + spec.duration + r.tail);
      src.connect(f).connect(g).connect(out);
      src.start(t);
      src.stop(t + spec.duration + r.stopTail);
      return spec.duration + k.tail;
    }
    case 'clonk': {
      const c = k.clonk;
      const f = spec.freq * jitter;
      const env1 = envelope(ctx, out, t, level * c.level, c.attack, spec.decay);
      const osc = tone(ctx, env1, t, f * c.startRatio, spec.decay + c.bodyTail, 'triangle');
      osc.frequency.exponentialRampToValueAtTime(f, t + c.dropTime);
      burst(ctx, env, out, t, 'lowpass', c.noiseFreq, c.noiseQ, level, c.noiseDecay);
      return spec.decay + k.tail;
    }
    case 'water': {
      const w = k.water;
      for (let i = 0; i < spec.bubbles; i++) {
        const spread = w.spreadMin + w.spreadRange * env.random();
        const at = t + (i / spec.bubbles) * spec.duration * spread;
        const f0 = (spec.freqFrom + (spec.freqTo - spec.freqFrom) * (i / spec.bubbles)) * jitter;
        const e = envelope(ctx, out, at, level * w.bubbleLevel, w.bubbleAttack, w.bubbleDecay);
        const osc = tone(ctx, e, at, f0, w.bubbleLength);
        osc.frequency.exponentialRampToValueAtTime(f0 * w.riseRatio, at + w.riseTime);
      }
      const at = t + spec.splashAt;
      burst(
        ctx,
        env,
        out,
        at,
        'highpass',
        w.highFreq,
        w.highQ,
        level * w.highLevel,
        spec.splashDecay,
      );
      burst(ctx, env, out, at, 'lowpass', w.lowFreq, w.lowQ, level * w.lowLevel, spec.splashDecay);
      return spec.splashAt + spec.splashDecay + k.tail;
    }
    case 'pop': {
      const p = k.pop;
      const e = envelope(ctx, out, t, level, p.attack, spec.sweep);
      const osc = tone(ctx, e, t, spec.freqFrom * jitter, spec.sweep + p.sweepTail);
      osc.frequency.exponentialRampToValueAtTime(spec.freqTo * jitter, t + spec.sweep);
      const at = t + spec.sweep;
      const e2 = envelope(ctx, out, at, level * p.popLevel, p.popAttack, spec.popDecay);
      const pop = tone(ctx, e2, at, p.popFreqFrom, spec.popDecay + p.popTail);
      pop.frequency.exponentialRampToValueAtTime(p.popFreqTo, at + spec.popDecay);
      burst(
        ctx,
        env,
        out,
        at,
        'lowpass',
        p.noiseFreq,
        p.noiseQ,
        level * p.noiseLevel,
        p.noiseDecay,
      );
      return spec.sweep + spec.popDecay + k.tail;
    }
    case 'ding': {
      const d = k.ding;
      const at = t + spec.delay;
      spec.partials.forEach((ratio, i) => {
        const e = envelope(
          ctx,
          out,
          at,
          (level * d.level) / (1 + i * d.levelFall),
          d.attack,
          spec.decay / (1 + i * d.decayFall),
        );
        tone(ctx, e, at, spec.freq * ratio * jitter, spec.decay + d.tail);
      });
      const noiseFreq = spec.freq * d.noiseFreqRatio;
      burst(ctx, env, out, at, 'bandpass', noiseFreq, d.noiseQ, level * d.noiseLevel, d.noiseDecay);
      return spec.delay + spec.decay + k.tail;
    }
    case 'lamp': {
      const l = k.lamp;
      burst(
        ctx,
        env,
        out,
        t,
        'highpass',
        spec.clickFreq,
        l.clickQ,
        level * l.clickLevel,
        l.clickDecay,
      );
      const clack = spec.clickFreq * l.clackFreqRatio;
      burst(
        ctx,
        env,
        out,
        t + l.clackAt,
        'bandpass',
        clack,
        l.clackQ,
        level * l.clackLevel,
        l.clackDecay,
      );
      const at = t + l.chordAt;
      for (const f of spec.chord) {
        const peak = (level * l.chordLevel) / spec.chord.length;
        const e = envelope(ctx, out, at, peak, spec.attack, spec.decay);
        tone(ctx, e, at, f * jitter, spec.attack + spec.decay + l.tail, 'triangle');
      }
      return l.chordAt + spec.attack + spec.decay + k.tail;
    }
  }
}
