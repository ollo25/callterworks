// Source unique des durées. Tout est en ticks entiers (TICKS_PER_SECOND par seconde) : tick, economy,
// simulateur, hors ligne et (plus tard) rendu lisent les durées ici et nulle part ailleurs.
import { REARM, TICKS_PER_SECOND, TIMING } from '../data/balance.ts';
import { MECHANISMS, type MechanismId } from '../data/mechanisms.ts';

export function mechanismTicks(id: MechanismId): number {
  return MECHANISMS[id].durationTicks;
}

/** Du déclencheur à l'entrée de l'étage du haut. */
export function triggerTicks(): number {
  return TIMING.triggerTicks;
}

/** De la sortie d'un étage à l'entrée du suivant. */
export function floorFallTicks(): number {
  return TIMING.floorFallTicks;
}

/** De la sortie du dernier étage à la tâche finale. */
export function taskFallTicks(): number {
  return TIMING.taskFallTicks;
}

/** Du déclenchement de la tâche à la relance du déclencheur, au niveau de réarmement `level` : entier. */
export function rearmTicks(level = 0): number {
  return Math.max(REARM.min, Math.round(TIMING.rearmTicks * REARM.factor ** level));
}

export function ticksToSeconds(ticks: number): number {
  return ticks / TICKS_PER_SECOND;
}

/** Durée affichée en secondes : au plus 2 décimales, virgule française (« 0,5 », « 1,35 », « 2 »). */
export function formatSeconds(ticks: number): string {
  return String(Number(ticksToSeconds(ticks).toFixed(2))).replace('.', ',');
}
