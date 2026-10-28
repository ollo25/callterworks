// Bruitages synthétisés avec Web Audio (aucun fichier). Limite de voix (MAX_VOICES), regroupement des
// événements trop rapprochés (minIntervalMs), son suspendu quand l'onglet est caché.
import {
  GAIN_DIP,
  GROUP_BOOST,
  LIMITER,
  MASTER_VOLUME,
  MAX_VOICES,
  SOUNDS,
  type SoundId,
  type SoundSpec,
} from '../data/audio.ts';

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices = 0;
  private readonly lastAt = new Map<SoundId, number>();
  /** Événements reçus depuis la dernière voix jouée, par son. */
  private readonly pending = new Map<SoundId, number>();
  private noise: AudioBuffer | null = null;
  muted = false;

  constructor() {
    // Le navigateur exige un geste du joueur avant de produire du son : contexte créé au premier geste.
    const unlock = (): void => {
      this.ensure();
      void this.ctx?.resume();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => {
      if (this.ctx === null) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.master !== null) this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
  }

  /** Signale `count` événements ; joue au plus une voix si l'intervalle minimal est écoulé. */
  play(id: SoundId, count = 1, now = performance.now()): void {
    if (count <= 0) return;
    const n = (this.pending.get(id) ?? 0) + count;
    const spec = SOUNDS[id];
    if (now - (this.lastAt.get(id) ?? -Infinity) < spec.minIntervalMs) {
      this.pending.set(id, n);
      return;
    }
    this.pending.set(id, 0);
    this.lastAt.set(id, now);
    this.voice(spec, n);
  }

  private ensure(): void {
    if (this.ctx !== null) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = LIMITER.threshold;
    limiter.knee.value = LIMITER.knee;
    limiter.ratio.value = LIMITER.ratio;
    limiter.attack.value = LIMITER.attack;
    limiter.release.value = LIMITER.release;
    this.master.connect(limiter);
    limiter.connect(this.ctx.destination);
    // 0,1 s de bruit blanc, partagé par toutes les voix.
    const length = Math.floor(this.ctx.sampleRate * 0.1);
    this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  private voice(spec: SoundSpec, grouped: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (ctx === null || master === null || ctx.state !== 'running' || this.muted) return;
    if (this.voices >= MAX_VOICES) return;
    this.voices++;

    const t = ctx.currentTime;
    const boost = Math.min(GROUP_BOOST.maxBoost, 1 + Math.log2(grouped) * GROUP_BOOST.step);
    const base = spec.pitches[Math.floor(Math.random() * spec.pitches.length)] ?? 440;
    const shift = 2 ** (((Math.random() * 2 - 1) * spec.semitones) / 12);
    const freq = base * (1 + (Math.random() * 2 - 1) * spec.detune) * shift;
    const level = spec.gain * boost * (1 - Math.random() * GAIN_DIP);

    const env = ctx.createGain();
    env.gain.setValueAtTime(level, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + spec.decay);
    env.connect(master);

    // Corps : sinusoïde + partiel inharmonique (timbre métallique).
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(env);
    const partial = ctx.createOscillator();
    partial.type = 'sine';
    partial.frequency.value = freq * 2.76;
    const partialGain = ctx.createGain();
    partialGain.gain.value = 0.3;
    partial.connect(partialGain).connect(env);

    // Attaque : court souffle de bruit filtré autour de la fréquence.
    let noise: AudioBufferSourceNode | null = null;
    if (this.noise !== null) {
      noise = ctx.createBufferSource();
      noise.buffer = this.noise;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = freq * 1.5;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.4, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
      noise.connect(band).connect(noiseGain).connect(env);
      noise.start(t);
      noise.stop(t + 0.03);
    }

    const end = t + spec.decay + 0.02;
    osc.start(t);
    partial.start(t);
    osc.stop(end);
    partial.stop(end);
    osc.onended = () => {
      this.voices--;
      env.disconnect();
    };
  }
}
