// Petits sons des disques du piège : lesquels jouent et à quelle hauteur. Partagé par le jeu (gameAudio.ts), la
// mesure de sonie et la page d'écoute, pour qu'ils entendent la même chose.
import { GAME_AUDIO } from '../data/audio.ts';

/**
 * Disques (indice 0 à count-1) qui jouent un petit son : jamais le premier (le « boing » du ressort joue à cet
 * instant) ni le dernier, au plus `trapTicksMax` répartis régulièrement.
 */
export function trapTickIndices(count: number): number[] {
  const candidates = Math.max(count - 2, 0);
  const stride = Math.max(1, Math.ceil(candidates / GAME_AUDIO.trapTicksMax));
  const out: number[] = [];
  for (let i = 1; i <= count - 2; i += stride) out.push(i);
  return out;
}

/** Facteur de hauteur du petit son du disque `index` (descend au fil de la perte). */
export function trapTickRate(index: number, count: number): number {
  const { first, last } = GAME_AUDIO.trapTickRate;
  const progress = count > 1 ? index / (count - 1) : 1;
  return first + (last - first) * progress;
}
