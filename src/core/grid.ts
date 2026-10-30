// Géométrie de la grille d'un étage (pure). Repère : x de 0 à size−1 d'ouest en est, y de 0 à size−1
// du nord au sud. Entrée de l'étage : case (mid, size−1), côté S. Sortie : case (mid, 0), côté N.
import type { Dir } from '../data/mechanisms.ts';
import type { Floor, Rotation } from './state.ts';

/** Quart de tour horaire : N → E → S → W → N. */
const CLOCKWISE_NEXT: Record<Dir, Dir> = { N: 'E', E: 'S', S: 'W', W: 'N' };

export const OPPOSITE: Record<Dir, Dir> = { N: 'S', E: 'W', S: 'N', W: 'E' };

export const DELTA: Record<Dir, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export function rotateDir(dir: Dir, rotation: Rotation): Dir {
  let d = dir;
  for (let i = 0; i < rotation; i++) d = CLOCKWISE_NEXT[d];
  return d;
}

/** Symétrie est ↔ ouest (nord et sud ne bougent pas). */
export function mirrorDir(dir: Dir): Dir {
  if (dir === 'E') return 'W';
  if (dir === 'W') return 'E';
  return dir;
}

/** Côté réel d'un côté de base : miroir d'abord, puis rotation. */
export function orientDir(dir: Dir, rotation: Rotation, mirror: boolean): Dir {
  return rotateDir(mirror ? mirrorDir(dir) : dir, rotation);
}

/** Colonne de l'entrée et de la sortie. */
export function midOf(size: number): number {
  return Math.floor(size / 2);
}

export function inGrid(floor: Floor, x: number, y: number): boolean {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x < floor.size &&
    y < floor.size
  );
}

/** Case d'entrée d'un étage (le déclenchement y arrive par le côté S). */
export function entryCell(size: number): { x: number; y: number } {
  return { x: midOf(size), y: size - 1 };
}

/** Case de sortie d'un étage (la réaction en part par le côté N). */
export function exitCell(size: number): { x: number; y: number } {
  return { x: midOf(size), y: 0 };
}
