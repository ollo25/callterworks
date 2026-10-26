// Mouvement d'une bille : découpage du trajet en segments et durée de chaque segment.
// Seule source des durées : utilisée par economy.ts (temps de cycle), tick.ts et render/path.ts.
// Trajet : chute du distributeur, cases de floors[0], chute vers l'étage suivant, …, chute vers le collecteur.
import { BALL_SPEED_CELLS_PER_SECOND } from '../data/balance.ts';
import { DROP_HEIGHT, FLOOR_HEIGHT, GRAVITY_CELLS_PER_SECOND_SQUARED } from '../data/geometry.ts';
import { compileFloor } from './route.ts';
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
  /**
   * Une case de l'étage `floor`. Étage complet : `index` = indice dans compileFloor(floor).steps ;
   * étage incomplet : `index` = 0 … size − 1 (la bille le traverse sans gain).
   */
  | { kind: 'roll'; floor: number; index: number; complete: boolean };

/** Durée d'une chute libre de hauteur h depuis l'arrêt : √(2h / g). */
export function dropDuration(height: number, gravity: number): number {
  return Math.sqrt((2 * height) / gravity);
}

export function segmentDuration(segment: TripSegment, k: Kinematics): number {
  return segment.kind === 'drop' ? dropDuration(segment.height, k.gravity) : 1 / k.rollSpeed;
}

/** Segments du trajet complet, dans l'ordre. Aucun étage : trajet vide. */
export function tripSegments(floors: readonly Floor[]): TripSegment[] {
  const segments: TripSegment[] = [];
  floors.forEach((floor, f) => {
    segments.push({ kind: 'drop', height: f === 0 ? DROP_HEIGHT : FLOOR_HEIGHT, toFloor: f });
    const route = compileFloor(floor);
    const cells = route.complete ? route.steps.length : floor.size;
    for (let index = 0; index < cells; index++) {
      segments.push({ kind: 'roll', floor: f, index, complete: route.complete });
    }
  });
  if (floors.length > 0) {
    segments.push({ kind: 'drop', height: DROP_HEIGHT, toFloor: floors.length });
  }
  return segments;
}

/** Durée totale du trajet (distributeur → collecteur), en secondes. */
export function tripDuration(floors: readonly Floor[], k: Kinematics = DEFAULT_KINEMATICS): number {
  let total = 0;
  for (const segment of tripSegments(floors)) total += segmentDuration(segment, k);
  return total;
}
