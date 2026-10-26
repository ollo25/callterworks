// Géométrie du trajet affiché : distance le long du trajet (SimBall.distance, en cases) → point 3D.
// Pur, sans Three.js. Même découpage que core/tick.ts : un étage complet compte steps.length cases,
// un étage incomplet compte `size` cases (la bille le traverse sans gain).
// Repère monde : x vers l'est, y vers le haut, z vers le sud ; 1 case = 1 unité.
// Étages empilés vers le bas (floors[0] en haut). Les étages d'indice impair sont tournés de 180°
// pour que la sortie N d'un étage soit au-dessus de l'entrée S du suivant.
import type { Dir } from '../data/pieces.ts';
import { compileFloor } from '../core/route.ts';
import type { Floor } from '../core/state.ts';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Hauteur entre deux étages. */
export const FLOOR_HEIGHT = 2;
/** Hauteur du distributeur au-dessus de floors[0], et du collecteur sous le dernier étage. */
export const DROP_HEIGHT = 1;

/** Courbe de Bézier quadratique p0 → p2 contrôlée par c ; couvre [start, start + length[. */
interface Segment {
  start: number;
  length: number;
  p0: Vec3;
  c: Vec3;
  p2: Vec3;
}

export interface TowerPath {
  /** Longueur totale en cases (= nombre de cases du trajet de core/tick.ts). */
  length: number;
  segments: Segment[];
  /** Point de chute des billes au-dessus de l'entrée de floors[0]. */
  dispenser: Vec3;
  /** Point d'arrivée en bas (collecteur), sous la sortie du dernier étage. */
  collector: Vec3;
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
  const half = (size - 1) / 2;
  const lx = x - half + offset.dx;
  const lz = y - half + offset.dz;
  const s = floorFlipped(floorIndex) ? -1 : 1;
  return { x: s * lx, y: floorLevel(floorIndex), z: s * lz };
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

function raised(p: Vec3, h: number): Vec3 {
  return { x: p.x, y: p.y + h, z: p.z };
}

export function buildTowerPath(floors: readonly Floor[]): TowerPath {
  const segments: Segment[] = [];
  let start = 0;
  let dispenser: Vec3 = { x: 0, y: DROP_HEIGHT, z: 0 };
  /** Point d'où arrive la bille sur l'étage courant. */
  let anchor: Vec3 = dispenser;

  floors.forEach((floor, f) => {
    const { size } = floor;
    const mid = Math.floor(size / 2);
    const entry = edgePoint(f, size, mid, size - 1, 'S');
    if (f === 0) {
      dispenser = raised(entry, DROP_HEIGHT);
      anchor = dispenser;
    }
    const exit = edgePoint(f, size, mid, 0, 'N');
    const route = compileFloor(floor);
    if (!route.complete) {
      segments.push({ start, length: size, p0: anchor, c: cellPoint(f, size, mid, mid), p2: exit });
      start += size;
    } else {
      const { steps } = route;
      steps.forEach((step, i) => {
        const prev = steps[i - 1];
        const next = steps[i + 1];
        const p0 =
          prev === undefined ? anchor : edgePoint(f, size, step.x, step.y, sideToward(step, prev));
        const p2 =
          next === undefined ? exit : edgePoint(f, size, step.x, step.y, sideToward(step, next));
        segments.push({ start, length: 1, p0, c: cellPoint(f, size, step.x, step.y), p2 });
        start += 1;
      });
    }
    // L'étage suivant reçoit la bille en chute depuis la sortie de celui-ci (étage tourné : juste au-dessus).
    anchor = exit;
  });

  const collector = raised(anchor, -DROP_HEIGHT);
  return { length: start, segments, dispenser, collector };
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
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const c = t * t;
  out.x = a * s.p0.x + b * s.c.x + c * s.p2.x;
  out.y = a * s.p0.y + b * s.c.y + c * s.p2.y;
  out.z = a * s.p0.z + b * s.c.z + c * s.p2.z;
  return out;
}
