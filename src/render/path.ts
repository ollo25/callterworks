// Géométrie du trajet affiché : SimBall.distance (indice de segment + fraction) → point 3D.
// Pur, sans Three.js. Même découpage que core/tick.ts : segments de core/motion.ts (chutes et cases ;
// un étage cassé : cases jusqu'à la cassure, chute sur la goulotte de secours, goulotte jusque sous la sortie).
// Chute : x, z linéaires, y ∝ fraction² (la fraction avance linéairement avec le temps → y ∝ t²).
// Repère monde : x vers l'est, y vers le haut, z vers le sud ; 1 case = 1 unité.
// Étages empilés vers le bas (floors[0] en haut). Les étages d'indice impair sont tournés de 180°
// pour que la sortie N d'un étage soit au-dessus de l'entrée S du suivant.
import { CHUTE_DEPTH, DROP_HEIGHT, FLOOR_HEIGHT } from '../data/geometry.ts';
import type { Dir } from '../data/pieces.ts';
import { chuteCells, fallPoint, tripSegments } from '../core/motion.ts';
import { compileFloor, type Route } from '../core/route.ts';
import type { Floor } from '../core/state.ts';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** curve : Bézier quadratique p0 → p2 contrôlée par c ; drop : chute p0 → p2 (c ignoré).
 * Couvre [start, start + length[. */
interface Segment {
  kind: 'curve' | 'drop';
  start: number;
  length: number;
  p0: Vec3;
  c: Vec3;
  p2: Vec3;
}

export interface TowerPath {
  /** Longueur totale = nombre de segments de core/motion.ts (cases et chutes). */
  length: number;
  segments: Segment[];
  /** Point de chute des billes au-dessus de l'entrée de floors[0]. */
  dispenser: Vec3;
  /** Point d'arrivée en bas (collecteur), sous la sortie du dernier étage. */
  collector: Vec3;
  /** Goulottes de secours des étages cassés (à dessiner). */
  chutes: Chute[];
  /** Chutes entre deux étages (distributeur → étage 0, sortie → entrée suivante, dernier étage → collecteur) :
   * le tube de liaison les enveloppe. */
  links: Link[];
}

/** Chute libre de p0 à p2 (même courbe que le segment de chute). `toFloor` : étage d'arrivée (floors.length = collecteur). */
export interface Link {
  from: Vec3;
  to: Vec3;
  toFloor: number;
}

/** Goulotte de secours : de sous la cassure à sous la sortie de l'étage. */
export interface Chute {
  from: Vec3;
  to: Vec3;
}

const DELTA: Record<Dir, { dx: number; dz: number }> = {
  N: { dx: 0, dz: -1 },
  E: { dx: 1, dz: 0 },
  S: { dx: 0, dz: 1 },
  W: { dx: -1, dz: 0 },
};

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
  return cellPoint(floorIndex, size, x, y, { dx: d.dx / 2, dz: d.dz / 2 });
}

/** Côté de la case a qui touche la case voisine b. */
function sideToward(a: { x: number; y: number }, b: { x: number; y: number }): Dir {
  if (b.x > a.x) return 'E';
  if (b.x < a.x) return 'W';
  return b.y > a.y ? 'S' : 'N';
}

/** Point monde de la cassure d'un étage cassé. */
function breakPoint(floorIndex: number, size: number, route: Route): Vec3 {
  const p = fallPoint(route, size);
  return cellPoint(floorIndex, size, p.x, p.y);
}

function raised(p: Vec3, h: number): Vec3 {
  return { x: p.x, y: p.y + h, z: p.z };
}

export function buildTowerPath(floors: readonly Floor[]): TowerPath {
  const segments: Segment[] = [];
  const routes = floors.map((floor) => compileFloor(floor));
  const entry = (f: number, size: number): Vec3 => {
    const mid = Math.floor(size / 2);
    return edgePoint(f, size, mid, size - 1, 'S');
  };
  const exit = (f: number, size: number): Vec3 => {
    const mid = Math.floor(size / 2);
    return edgePoint(f, size, mid, 0, 'N');
  };
  let start = 0;
  let dispenser: Vec3 = { x: 0, y: DROP_HEIGHT, z: 0 };
  let collector: Vec3 = { x: 0, y: -DROP_HEIGHT, z: 0 };
  /** Point d'où part la prochaine chute (distributeur, puis sortie du dernier étage parcouru). */
  let anchor: Vec3 = dispenser;
  const chutes: Chute[] = [];
  const links: Link[] = [];

  for (const seg of tripSegments(floors)) {
    if (seg.kind === 'drop') {
      const floor = floors[seg.toFloor];
      let p2: Vec3;
      if (floor === undefined) {
        p2 = raised(anchor, -seg.height);
        collector = p2;
      } else {
        p2 = entry(seg.toFloor, floor.size);
        if (seg.toFloor === 0) {
          dispenser = raised(p2, seg.height);
          anchor = dispenser;
        }
      }
      segments.push({ kind: 'drop', start, length: 1, p0: anchor, c: anchor, p2 });
      links.push({ from: anchor, to: p2, toFloor: seg.toFloor });
    } else if (seg.kind === 'roll') {
      const f = seg.floor;
      const floor = floors[f];
      const route = routes[f];
      if (floor === undefined || route === undefined) throw new Error(`étage ${f} absent`);
      const { size } = floor;
      const { steps } = route;
      const i = seg.index;
      const step = steps[i];
      if (step === undefined) throw new Error(`case ${i} absente (étage ${f})`);
      const prev = steps[i - 1];
      const next = steps[i + 1];
      const end = route.complete ? exit(f, size) : breakPoint(f, size, route);
      const p0 =
        prev === undefined
          ? entry(f, size)
          : edgePoint(f, size, step.x, step.y, sideToward(step, prev));
      const p2 =
        next === undefined ? end : edgePoint(f, size, step.x, step.y, sideToward(step, next));
      const c = cellPoint(f, size, step.x, step.y);
      segments.push({ kind: 'curve', start, length: 1, p0, c, p2 });
      anchor = end;
    } else if (seg.kind === 'fall') {
      // Cassure : chute verticale sur la goulotte de secours.
      const floor = floors[seg.floor];
      const route = routes[seg.floor];
      if (floor === undefined || route === undefined) throw new Error(`étage ${seg.floor} absent`);
      const p0 = breakPoint(seg.floor, floor.size, route);
      const p2 = raised(p0, -seg.height);
      segments.push({ kind: 'drop', start, length: 1, p0, c: p0, p2 });
      anchor = p2;
    } else {
      // Goulotte : un seul segment droit pour toutes ses cases, jusque sous la sortie de l'étage.
      const floor = floors[seg.floor];
      if (floor === undefined) throw new Error(`étage ${seg.floor} absent`);
      if (seg.index === 0) {
        const p0 = anchor;
        const p2 = raised(exit(seg.floor, floor.size), -CHUTE_DEPTH);
        const c = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2, z: (p0.z + p2.z) / 2 };
        const length = chuteCells(routes[seg.floor] ?? compileFloor(floor), floor.size);
        segments.push({ kind: 'curve', start, length, p0, c, p2 });
        chutes.push({ from: p0, to: p2 });
        anchor = p2;
      }
    }
    start += 1;
  }
  return { length: start, segments, dispenser, collector, chutes, links };
}

/** Écrit dans `out` le point du trajet à la distance d (bornée à [0, length]). */
export function samplePath(path: TowerPath, d: number, out: Vec3): Vec3 {
  const { segments } = path;
  if (segments.length === 0) {
    out.x = path.dispenser.x;
    out.y = path.dispenser.y;
    out.z = path.dispenser.z;
    return out;
  }
  // Recherche dichotomique du segment qui contient d.
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if ((segments[m] as Segment).start <= d) lo = m;
    else hi = m - 1;
  }
  const s = segments[lo] as Segment;
  const t = Math.min(1, Math.max(0, (d - s.start) / s.length));
  if (s.kind === 'drop') {
    out.x = s.p0.x + (s.p2.x - s.p0.x) * t;
    out.y = s.p0.y + (s.p2.y - s.p0.y) * t * t;
    out.z = s.p0.z + (s.p2.z - s.p0.z) * t;
    return out;
  }
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const c = t * t;
  out.x = a * s.p0.x + b * s.c.x + c * s.p2.x;
  out.y = a * s.p0.y + b * s.c.y + c * s.p2.y;
  out.z = a * s.p0.z + b * s.c.z + c * s.p2.z;
  return out;
}
