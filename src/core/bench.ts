// Géométrie de l'établi (pure) : socle, feutre, comptoir, aimant. Les valeurs viennent de data/workbench.ts.
import { COUNTER, FELT, GESTURES, SOCLE } from '../data/workbench.ts';

export interface Point {
  x: number;
  z: number;
}

/** Cible sous un point : le comptoir (vendre), le socle, un point libre du feutre, ou rien (hors de l'établi). */
export type Spot = 'counter' | 'socle' | 'felt' | 'outside';

const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

export function inFelt(p: Point): boolean {
  return p.x >= FELT.xMin && p.x <= FELT.xMax && p.z >= FELT.zMin && p.z <= FELT.zMax;
}

export function clampToFelt(p: Point): Point {
  return {
    x: Math.min(FELT.xMax, Math.max(FELT.xMin, p.x)),
    z: Math.min(FELT.zMax, Math.max(FELT.zMin, p.z)),
  };
}

export function inCounter(p: Point): boolean {
  return dist(p, COUNTER) <= COUNTER.radius;
}

export function inSocle(p: Point): boolean {
  return dist(p, SOCLE) <= SOCLE.radius;
}

/** Aimant doux : près du comptoir, le point est attiré vers son centre ; ailleurs, aucun aimant. */
export function snapToTargets(p: Point): Point {
  return dist(p, COUNTER) <= COUNTER.magnetRadius ? { x: COUNTER.x, z: COUNTER.z } : p;
}

/** Ce que désigne un point lâché (le comptoir d'abord, puis le socle, puis le feutre). */
export function spotAt(p: Point): Spot {
  if (inCounter(p)) return 'counter';
  if (inSocle(p)) return 'socle';
  return inFelt(p) ? 'felt' : 'outside';
}

/** Pas d'une flèche en mode saisie (1 / `keyStepDivisions` du feutre). */
export function keyStep(): Point {
  return {
    x: (FELT.xMax - FELT.xMin) / GESTURES.keyStepDivisions,
    z: (FELT.zMax - FELT.zMin) / GESTURES.keyStepDivisions,
  };
}

/** Le socle, comme point. */
export function soclePoint(): Point {
  return { x: SOCLE.x, z: SOCLE.z };
}

/** Le comptoir, comme point. */
export function counterPoint(): Point {
  return { x: COUNTER.x, z: COUNTER.z };
}
