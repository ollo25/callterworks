// Édition d'un étage : poser, tourner, supprimer un mécanisme. Pur, testé (tests/edit.test.ts).
// Coût de pose = mechanismCost avant la pose ; remboursement = mechanismCost après la suppression
// (prix de rachat) : supprimer puis reposer ne coûte et ne rapporte rien.
// Après toute modification réussie, l'appelant doit appeler invalidateMachine(sim).
import { MECHANISMS, type MechanismId } from '../data/mechanisms.ts';
import { mechanismCost } from './economy.ts';
import { DELTA, entryCell, exitCell, inGrid, OPPOSITE, rotateDir } from './grid.ts';
import type { Floor, GameState, PlacedMechanism, Rotation } from './state.ts';

export type EditResult =
  'ok' | 'noFloor' | 'outOfGrid' | 'occupied' | 'empty' | 'notPlaceable' | 'tooPoor';

/** Mécanisme que le joueur peut poser (les autres existent dans le modèle seulement). */
export function isBuyable(id: MechanismId): boolean {
  return MECHANISMS[id].available;
}

export function mechanismAt(floor: Floor, x: number, y: number): PlacedMechanism | undefined {
  return floor.mechanisms.find((m) => m.x === x && m.y === y);
}

/** Raison pour laquelle la pose échouerait, ou 'ok'. Ne modifie rien. */
export function canPlace(
  state: GameState,
  f: number,
  x: number,
  y: number,
  id: MechanismId,
): EditResult {
  const floor = state.floors[f];
  if (floor === undefined) return 'noFloor';
  if (!inGrid(floor, x, y)) return 'outOfGrid';
  if (mechanismAt(floor, x, y) !== undefined) return 'occupied';
  if (!isBuyable(id)) return 'notPlaceable';
  if (state.coins.lt(mechanismCost(state, id))) return 'tooPoor';
  return 'ok';
}

export function placeMechanism(
  state: GameState,
  f: number,
  x: number,
  y: number,
  id: MechanismId,
  rotation: Rotation,
): EditResult {
  const result = canPlace(state, f, x, y, id);
  const floor = state.floors[f];
  if (result !== 'ok' || floor === undefined) return result;
  state.coins = state.coins.sub(mechanismCost(state, id));
  floor.mechanisms.push({ id, x, y, rotation: bestRotation(floor, { id, x, y, rotation }) });
  return 'ok';
}

/** Quart de tour horaire, gratuit. */
export function rotateMechanism(state: GameState, f: number, x: number, y: number): EditResult {
  const floor = state.floors[f];
  if (floor === undefined) return 'noFloor';
  const placed = mechanismAt(floor, x, y);
  if (placed === undefined) return 'empty';
  placed.rotation = ((placed.rotation + 1) % 4) as Rotation;
  return 'ok';
}

export function removeMechanism(state: GameState, f: number, x: number, y: number): EditResult {
  const floor = state.floors[f];
  if (floor === undefined) return 'noFloor';
  const index = floor.mechanisms.findIndex((m) => m.x === x && m.y === y);
  const placed = floor.mechanisms[index];
  if (placed === undefined) return 'empty';
  floor.mechanisms.splice(index, 1);
  state.coins = state.coins.add(mechanismCost(state, placed.id));
  return 'ok';
}

// Orientation automatique de la pose : points de liaison (structure de l'algorithme, pas d'équilibrage).
/** Une entrée reçoit une sortie voisine (ou l'entrée de l'étage, côté S). */
const LINK_INPUT = 2;
/** Une sortie atteint une entrée voisine (ou la sortie de l'étage, côté N). */
const LINK_OUTPUT = 2;

/** Combien de liaisons ce mécanisme, avec sa rotation, a avec ses voisins et les bords de l'étage. */
function linkScore(floor: Floor, m: PlacedMechanism): number {
  const type = MECHANISMS[m.id];
  const entry = entryCell(floor.size);
  const exit = exitCell(floor.size);
  let score = 0;
  for (const input of type.inputs) {
    const side = rotateDir(input, m.rotation);
    if (m.x === entry.x && m.y === entry.y && side === 'S') {
      score += LINK_INPUT;
      continue;
    }
    const n = mechanismAt(floor, m.x + DELTA[side].dx, m.y + DELTA[side].dy);
    if (
      n !== undefined &&
      MECHANISMS[n.id].outputs.some((o) => rotateDir(o, n.rotation) === OPPOSITE[side])
    ) {
      score += LINK_INPUT;
    }
  }
  for (const output of type.outputs) {
    const side = rotateDir(output, m.rotation);
    if (m.x === exit.x && m.y === exit.y && side === 'N') {
      score += LINK_OUTPUT;
      continue;
    }
    const n = mechanismAt(floor, m.x + DELTA[side].dx, m.y + DELTA[side].dy);
    if (
      n !== undefined &&
      MECHANISMS[n.id].inputs.some((i) => rotateDir(i, n.rotation) === OPPOSITE[side])
    ) {
      score += LINK_OUTPUT;
    }
  }
  return score;
}

/** Rotation qui relie le mieux le mécanisme (à égalité, celle demandée est gardée). */
function bestRotation(floor: Floor, m: PlacedMechanism): Rotation {
  let best = m.rotation;
  let bestScore = -1;
  for (let k = 0; k < 4; k++) {
    const rotation = ((m.rotation + k) % 4) as Rotation;
    const score = linkScore(floor, { ...m, rotation });
    if (score > bestScore) {
      bestScore = score;
      best = rotation;
    }
  }
  return best;
}

/** Rotation qu'aurait un mécanisme posé en (x, y) (aperçu fantôme) ; ne modifie rien. */
export function previewPlacement(
  state: GameState,
  f: number,
  x: number,
  y: number,
  id: MechanismId,
  rotation: Rotation,
): { rotation: Rotation } {
  const floor = state.floors[f];
  if (floor === undefined) return { rotation };
  return { rotation: bestRotation(floor, { id, x, y, rotation }) };
}
