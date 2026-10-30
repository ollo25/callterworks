// Géométrie de la tour affichée : cases de la grille ↔ points 3D. Pur, sans Three.js.
// Repère monde : x vers l'est, y vers le haut, z vers le sud ; 1 case = 1 unité.
// Étages empilés vers le bas (floors[0] en haut). Les étages d'indice impair sont tournés de 180°
// pour que la sortie N d'un étage soit au-dessus de l'entrée S du suivant.
import { DROP_HEIGHT, FLOOR_HEIGHT } from '../data/geometry.ts';
import type { Dir } from '../data/mechanisms.ts';
import { DELTA, entryCell, exitCell } from '../core/grid.ts';
import type { Floor } from '../core/state.ts';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function floorLevel(index: number): number {
  return -index * FLOOR_HEIGHT;
}

/** true si l'étage est affiché tourné de 180°. */
export function floorFlipped(index: number): boolean {
  return index % 2 === 1;
}

/** Point monde d'une position locale (x, y de la grille, décalage dans la case en cases). */
export function cellPoint(
  floorIndex: number,
  size: number,
  x: number,
  y: number,
  offset: { dx: number; dz: number } = { dx: 0, dz: 0 },
): Vec3 {
  // La colonne d'entrée/sortie (mid) est à x = 0 sur tous les étages : sinon, sur une grille de
  // taille paire, l'étage tourné de 180° la décalerait d'une case.
  const mid = Math.floor(size / 2);
  const half = (size - 1) / 2;
  const lx = x - mid + offset.dx;
  const lz = y - half + offset.dz;
  const s = floorFlipped(floorIndex) ? -1 : 1;
  return { x: s * lx, y: floorLevel(floorIndex), z: s * lz };
}

/** Centre de la dalle en x (monde) : non nul sur une grille de taille paire. */
export function slabCenterX(floorIndex: number, size: number): number {
  return cellPoint(floorIndex, size, (size - 1) / 2, 0).x;
}

/** Inverse de cellPoint : case (x, y) de la grille sous le point monde (wx, wz) ; null hors grille. */
export function worldToCell(
  floorIndex: number,
  size: number,
  wx: number,
  wz: number,
): { x: number; y: number } | null {
  const mid = Math.floor(size / 2);
  const half = (size - 1) / 2;
  const s = floorFlipped(floorIndex) ? -1 : 1;
  // + 0 : Math.round(-0,4) donne -0.
  const x = Math.round(s * wx + mid) + 0;
  const y = Math.round(s * wz + half) + 0;
  if (x < 0 || y < 0 || x >= size || y >= size) return null;
  return { x, y };
}

function edgePoint(floorIndex: number, size: number, x: number, y: number, side: Dir): Vec3 {
  const d = DELTA[side];
  return cellPoint(floorIndex, size, x, y, { dx: d.dx / 2, dz: d.dy / 2 });
}

/** Point où la réaction sort de l'étage (bord nord de la case de sortie). */
export function exitPoint(floorIndex: number, size: number): Vec3 {
  const c = exitCell(size);
  return edgePoint(floorIndex, size, c.x, c.y, 'N');
}

/** Point où la réaction entre dans l'étage (bord sud de la case d'entrée). */
export function entryPoint(floorIndex: number, size: number): Vec3 {
  const c = entryCell(size);
  return edgePoint(floorIndex, size, c.x, c.y, 'S');
}

export interface TowerEnds {
  /** Le déclencheur, au-dessus de l'entrée de floors[0]. */
  trigger: Vec3;
  /** La tâche finale, sous la sortie du dernier étage. */
  task: Vec3;
}

export function towerEnds(floors: readonly Floor[]): TowerEnds {
  const first = floors[0];
  const lastIndex = floors.length - 1;
  const last = floors[lastIndex];
  const top = first === undefined ? { x: 0, y: 0, z: 0 } : entryPoint(0, first.size);
  const bottom = last === undefined ? { x: 0, y: 0, z: 0 } : exitPoint(lastIndex, last.size);
  return {
    trigger: { ...top, y: top.y + DROP_HEIGHT },
    task: { ...bottom, y: bottom.y - DROP_HEIGHT },
  };
}
