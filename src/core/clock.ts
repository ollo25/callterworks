// Horloge à pas fixe (pure) : transforme le temps réel écoulé en ticks entiers de logique.
// Le reste (fraction de tick) sert au rendu pour interpoler entre deux ticks.
import { MAX_FRAME_SECONDS, TICKS_PER_SECOND } from '../data/timing.ts';

export interface Clock {
  /** Ticks déjà exécutés. */
  ticks: number;
  /** Fraction de tick accumulée, dans [0, 1[ : le facteur d'interpolation du rendu. */
  alpha: number;
}

export function createClock(): Clock {
  return { ticks: 0, alpha: 0 };
}

/**
 * Avance l'horloge de `elapsedSeconds` (borné à [0, MAX_FRAME_SECONDS]) et appelle `onTick` une fois
 * par tick entier écoulé. Renvoie le nombre de ticks exécutés.
 */
export function advance(clock: Clock, elapsedSeconds: number, onTick: () => void): number {
  const elapsed = Math.min(Math.max(elapsedSeconds, 0), MAX_FRAME_SECONDS);
  let pending = clock.alpha + elapsed * TICKS_PER_SECOND;
  let count = 0;
  while (pending >= 1) {
    onTick();
    clock.ticks++;
    count++;
    pending -= 1;
  }
  clock.alpha = pending;
  return count;
}
