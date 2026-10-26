// Mouvement d'une bille : découpage du trajet en segments et durée de chaque segment.
// Seule source des durées : utilisée par economy.ts (temps de cycle), tick.ts et render/path.ts.
// Trajet : chute du distributeur, cases de floors[0], chute vers l'étage suivant, …, chute vers le collecteur.
// Étage cassé : cases parcourues jusqu'à la cassure, chute de CHUTE_DEPTH sur la goulotte de secours,
// goulotte (cases de roulement) jusque sous la sortie ; la chute suivante part de la goulotte.
// Anti-exploit : début du trajet + goulotte ≥ size cases, donc un étage cassé n'est jamais plus rapide
// que le plus court circuit complet (size cases) : √a + √b ≥ √(a + b) pour les deux chutes.
import { BALL_SPEED_CELLS_PER_SECOND } from '../data/balance.ts';
import {
  CHUTE_DEPTH,
  DROP_HEIGHT,
  FLOOR_HEIGHT,
  GRAVITY_CELLS_PER_SECOND_SQUARED,
} from '../data/geometry.ts';
import { compileFloor, type Route } from './route.ts';
import type { Floor } from './state.ts';

export interface Kinematics {
  /** Vitesse de roulement, en cases/s. */
  rollSpeed: number;
  /** Gravité, en cases/s². */
  gravity: number;
}

export const DEFAULT_KINEMATICS: Kinematics = {
  rollSpeed: BALL_SPEED_CELLS_PER_SECOND,
  gravity: GRAVITY_CELLS_PER_SECOND_SQUARED,
};

export type TripSegment =
  /** Chute verticale vers l'étage `toFloor` (floors.length = collecteur). */
  | { kind: 'drop'; height: number; toFloor: number }
  /** Une case de l'étage `floor` : `index` = indice dans compileFloor(floor).steps (étage cassé : sans gain). */
  | { kind: 'roll'; floor: number; index: number; complete: boolean }
  /** Étage cassé : chute de la cassure sur la goulotte de secours. */
  | { kind: 'fall'; floor: number; height: number }
  /** Étage cassé : une case de goulotte (`index` = 0 … chuteCells − 1), sans gain. */
  | { kind: 'chute'; floor: number; index: number };

/** Durée d'une chute libre de hauteur h depuis l'arrêt : √(2h / g). */
export function dropDuration(height: number, gravity: number): number {
  return Math.sqrt((2 * height) / gravity);
}

export function segmentDuration(segment: TripSegment, k: Kinematics): number {
  switch (segment.kind) {
    case 'drop':
    case 'fall':
      return dropDuration(segment.height, k.gravity);
    case 'roll':
    case 'chute':
      return 1 / k.rollSpeed;
  }
}

/** Point de cassure d'un étage cassé, en coordonnées de grille (bord de case). */
export function fallPoint(route: Route, size: number): { x: number; y: number } {
  const fall = route.fall ?? { x: Math.floor(size / 2), y: size - 1, side: 'S' as const };
  const d = SIDE_DELTA[fall.side];
  return { x: fall.x + d.x / 2, y: fall.y + d.y / 2 };
}

const SIDE_DELTA = { N: { x: 0, y: -1 }, E: { x: 1, y: 0 }, S: { x: 0, y: 1 }, W: { x: -1, y: 0 } };

/**
 * Cases de goulotte d'un étage cassé : au moins size − cases parcourues (durée ≥ size cases) et au moins
 * la distance (Manhattan, arrondie au-dessus) de la cassure à la sortie (bille jamais plus rapide que le
 * roulement) ; au minimum 1.
 */
export function chuteCells(route: Route, size: number): number {
  const p = fallPoint(route, size);
  const mid = Math.floor(size / 2);
  const distance = Math.abs(p.x - mid) + Math.abs(p.y + 0.5);
  return Math.max(1, size - route.steps.length, Math.ceil(distance - 1e-9));
}

/** Segments du trajet complet, dans l'ordre. Aucun étage : trajet vide. */
export function tripSegments(floors: readonly Floor[]): TripSegment[] {
  const segments: TripSegment[] = [];
  /** Hauteur à retrancher à la prochaine chute (elle part de la goulotte de l'étage cassé). */
  let fromChute = 0;
  floors.forEach((floor, f) => {
    const height = (f === 0 ? DROP_HEIGHT : FLOOR_HEIGHT) - fromChute;
    segments.push({ kind: 'drop', height, toFloor: f });
    const route = compileFloor(floor);
    route.steps.forEach((_, index) => {
      segments.push({ kind: 'roll', floor: f, index, complete: route.complete });
    });
    fromChute = 0;
    if (!route.complete) {
      segments.push({ kind: 'fall', floor: f, height: CHUTE_DEPTH });
      const cells = chuteCells(route, floor.size);
      for (let index = 0; index < cells; index++) segments.push({ kind: 'chute', floor: f, index });
      fromChute = CHUTE_DEPTH;
    }
  });
  if (floors.length > 0) {
    segments.push({ kind: 'drop', height: DROP_HEIGHT - fromChute, toFloor: floors.length });
  }
  return segments;
}

/** Durée totale du trajet (distributeur → collecteur), en secondes. */
export function tripDuration(floors: readonly Floor[], k: Kinematics = DEFAULT_KINEMATICS): number {
  let total = 0;
  for (const segment of tripSegments(floors)) total += segmentDuration(segment, k);
  return total;
}
