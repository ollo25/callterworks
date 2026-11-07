// API sonore du jeu (live). Usage :
//   initAudio()            une fois, dans un premier geste du joueur (clic ou touche) : crée l'AudioContext, charge les fichiers
//   playCue('open')        joue un son ; playCue('coins', 42) : la valeur (pièces) choisit le palier sonore
//   playCue('treasureTick', 0, 1.4) : 3e argument = facteur de hauteur (1 = d'origine)
//   setVolume('effects', 0.8)   'master' | 'effects' | 'music'
// Avant la fin du chargement, ou si l'audio est indisponible, playCue ne fait rien (jamais d'erreur dans le jeu).
// `value` est un number : il ne compte pas l'argent, il choisit seulement un palier sonore (règle 3 : l'appelant fait
// `decimal.toNumber()` à ce seul usage).
import type { CueName } from '../data/audio.ts';
import { allFiles, createEngine, loadBuffers } from './engine.ts';
import type { AudioEngine, BusVolumes } from './engine.ts';

export type { CueName } from '../data/audio.ts';

/** Derniers sons joués (200 au plus) avec l'instant du contexte : pour les mesures (?debug). */
export const cueLog: { name: CueName; value: number; time: number }[] = [];

let ctx: AudioContext | null = null;
let engine: AudioEngine | null = null;
let starting: Promise<void> | null = null;

export function initAudio(seed?: number): Promise<void> {
  if (starting) return starting;
  starting = (async () => {
    try {
      ctx = new AudioContext();
      const buffers = await loadBuffers(ctx, allFiles(), import.meta.env.BASE_URL);
      engine = createEngine(ctx, buffers, seed);
    } catch (error) {
      console.warn('Audio indisponible :', error);
    }
  })();
  return starting;
}

export function playCue(name: CueName, value = 0, rate = 1): void {
  if (!ctx || !engine) return;
  if (ctx.state === 'suspended') void ctx.resume();
  engine.play(name, value, undefined, rate);
  cueLog.push({ name, value, time: ctx.currentTime });
  if (cueLog.length > 200) cueLog.shift();
}

export function setVolume(bus: keyof BusVolumes, value: number): void {
  engine?.setBusVolume(bus, value);
}
