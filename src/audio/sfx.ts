// Bruitages synthétisés avec Web Audio (aucun fichier) : un son par mécanisme et un pour la lampe
// (synthèse : audio/synth.ts, réglages : data/audio.ts). Limite de voix (MAX_VOICES), regroupement des
// événements trop rapprochés (minIntervalMs), son suspendu quand l'onglet est caché.
import {
  GAIN_DIP,
  GROUP_BOOST,
  MASTER_VOLUME,
  MAX_VOICES,
  SOUNDS,
  type SoundId,
} from '../data/audio.ts';
import { createMaster, createNoise, renderSound, type SynthEnv } from './synth.ts';

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private env: SynthEnv | null = null;
  private voices = 0;
  private readonly lastAt = new Map<SoundId, number>();
  /** Événements reçus depuis la dernière voix jouée, par son. */
  private readonly pending = new Map<SoundId, number>();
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
    this.voice(id, n);
  }

  private ensure(): void {
    if (this.ctx !== null) return;
    this.ctx = new AudioContext();
    this.master = createMaster(this.ctx, this.muted ? 0 : MASTER_VOLUME);
    this.env = { noise: createNoise(this.ctx), random: Math.random };
  }

  private voice(id: SoundId, grouped: number): void {
    const ctx = this.ctx;
    const master = this.master;
    const env = this.env;
    if (ctx === null || master === null || env === null) return;
    if (ctx.state !== 'running' || this.muted || this.voices >= MAX_VOICES) return;
    const spec = SOUNDS[id];
    const boost = Math.min(GROUP_BOOST.maxBoost, 1 + Math.log2(grouped) * GROUP_BOOST.step);
    const level = spec.gain * boost * (1 - Math.random() * GAIN_DIP);
    this.voices++;
    const seconds = renderSound(ctx, master, spec, ctx.currentTime, level, env);
    window.setTimeout(() => {
      this.voices--;
    }, seconds * 1000);
  }
}
