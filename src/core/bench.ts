// Géométrie de l'établi (pure) : socle, feutre, comptoir, aimant. Les valeurs viennent de data/workbench.ts.
import {
  COUNTER,
  FELT,
  GESTURES,
  GUARD,
  SOCLE,
  SOCLE2,
  VITRINE_CASES,
  VITRINE_LOOK,
} from '../data/workbench.ts';

export interface Point {
  x: number;
  z: number;
}

/** Cible sous un point : le comptoir (vendre), un coin de garde (garder), le socle ou le 2e socle, un point libre du feutre, ou rien (hors de l'établi). */
export type Spot = 'counter' | 'guard' | 'socle' | 'socle2' | 'felt' | 'outside';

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

export function inSocle2(p: Point): boolean {
  return dist(p, SOCLE2) <= SOCLE2.radius;
}

/** Centre du coin de garde n° `index` (0 = le premier). */
export function guardPoint(index: number): Point {
  const slot = GUARD.slots[index];
  if (slot === undefined) throw new Error(`Coin de garde inconnu : ${index}`);
  return { x: slot.x, z: slot.z };
}

/** Numéro du coin de garde ouvert (parmi les `guardSlots` premiers) dont la zone contient le point, ou -1. */
export function guardSlotAt(p: Point, guardSlots: number): number {
  for (let i = 0; i < Math.min(guardSlots, GUARD.slots.length); i++) {
    if (dist(p, guardPoint(i)) <= GUARD.radius) return i;
  }
  return -1;
}

/** Numéro du coin de garde ouvert dont le centre est exactement le point (une poupée gardée y est posée), ou -1. */
export function guardIndexOf(p: Point, guardSlots: number): number {
  for (let i = 0; i < Math.min(guardSlots, GUARD.slots.length); i++) {
    const c = guardPoint(i);
    if (p.x === c.x && p.z === c.z) return i;
  }
  return -1;
}

/**
 * Aimant doux : près du comptoir ou d'un coin de garde ouvert, le point est attiré vers son centre ; ailleurs, aucun
 * aimant. `guardSlots` : nombre de coins de garde ouverts (0 sans le nœud M1). `twoHands` : le 2e socle existe (nœud M3) et attire
 * aussi.
 */
export function snapToTargets(p: Point, guardSlots = 0, twoHands = false): Point {
  if (dist(p, COUNTER) <= COUNTER.magnetRadius) return { x: COUNTER.x, z: COUNTER.z };
  for (let i = 0; i < Math.min(guardSlots, GUARD.slots.length); i++) {
    if (dist(p, guardPoint(i)) <= GUARD.magnetRadius) return guardPoint(i);
  }
  if (twoHands && dist(p, SOCLE2) <= SOCLE2.magnetRadius) return socle2Point();
  return p;
}

/**
 * Ce que désigne un point lâché (le comptoir d'abord, puis un coin de garde ouvert, le 2e socle s'il existe et que le point est
 * plus près de lui que du socle, le socle, le feutre).
 */
export function spotAt(p: Point, guardSlots = 0, twoHands = false): Spot {
  if (inCounter(p)) return 'counter';
  if (guardSlotAt(p, guardSlots) >= 0) return 'guard';
  if (twoHands && inSocle2(p) && dist(p, SOCLE2) < dist(p, SOCLE)) return 'socle2';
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

/** Le 2e socle, comme point. */
export function socle2Point(): Point {
  return { x: SOCLE2.x, z: SOCLE2.z };
}

/** Le comptoir, comme point. */
export function counterPoint(): Point {
  return { x: COUNTER.x, z: COUNTER.z };
}

/** Numéro (0 à 4) de la case de la vitrine dont la zone contient le point, ou -1. La vitrine est hors du feutre. */
export function vitrineCaseAt(p: Point): number {
  return VITRINE_CASES.findIndex((c) => dist(p, c) <= VITRINE_LOOK.radius);
}
