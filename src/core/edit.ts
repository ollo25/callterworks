// Édition d'un étage : poser, tourner, supprimer un mécanisme. Pur, testé (tests/edit.test.ts).
// Coût de pose = mechanismCost avant la pose ; remboursement = mechanismCost après la suppression
// (prix de rachat) : supprimer puis reposer ne coûte et ne rapporte rien.
// Après toute modification réussie, l'appelant doit appeler invalidateMachine(sim).
import { AUTO_ORIENT } from '../data/balance.ts';
import { MECHANISMS, type MechanismId } from '../data/mechanisms.ts';
import { isUnlocked, mechanismCost } from './economy.ts';
import { DELTA, entryCell, exitCell, inGrid, OPPOSITE, orientDir } from './grid.ts';
import type { Floor, GameState, PlacedMechanism, Rotation } from './state.ts';

export type EditResult =
  'ok' | 'noFloor' | 'outOfGrid' | 'occupied' | 'empty' | 'notPlaceable' | 'locked' | 'tooPoor';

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
  if (!isUnlocked(state, id)) return 'locked';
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
  mirror = false,
): EditResult {
  const result = canPlace(state, f, x, y, id);
  const floor = state.floors[f];
  if (result !== 'ok' || floor === undefined) return result;
  state.coins = state.coins.sub(mechanismCost(state, id));
  floor.mechanisms.push(bestOrientation(floor, { id, x, y, rotation, mirror, uses: 0 }));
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

/** Symétrie est ↔ ouest, gratuite. */
export function mirrorMechanism(state: GameState, f: number, x: number, y: number): EditResult {
  const floor = state.floors[f];
  if (floor === undefined) return 'noFloor';
  const placed = mechanismAt(floor, x, y);
  if (placed === undefined) return 'empty';
  placed.mirror = !placed.mirror;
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

function distanceToExit(x: number, y: number, exit: { x: number; y: number }): number {
  return Math.abs(x - exit.x) + Math.abs(y - exit.y);
}

/** Vrai si la réaction qui entre dans l'étage arrive à la case (x, y) par le côté S : c'est la colonne
 * centrale et aucun mécanisme n'est posé plus bas dans cette colonne (voir core/machine.ts). */
export function fedByEntry(floor: Floor, x: number, y: number): boolean {
  const entry = entryCell(floor.size);
  if (x !== entry.x || y > entry.y) return false;
  for (let yy = y + 1; yy <= entry.y; yy++)
    if (mechanismAt(floor, x, yy) !== undefined) return false;
  return true;
}

/** Combien de liaisons ce mécanisme, avec sa rotation, a avec ses voisins et les bords de l'étage. */
function linkScore(floor: Floor, m: PlacedMechanism): number {
  const type = MECHANISMS[m.id];
  const exit = exitCell(floor.size);
  let score = 0;
  for (const input of type.inputs) {
    const side = orientDir(input, m.rotation, m.mirror);
    if (side === 'S' && fedByEntry(floor, m.x, m.y)) {
      score += AUTO_ORIENT.linkInput;
      continue;
    }
    const n = mechanismAt(floor, m.x + DELTA[side].dx, m.y + DELTA[side].dy);
    if (
      n !== undefined &&
      MECHANISMS[n.id].outputs.some((o) => orientDir(o, n.rotation, n.mirror) === OPPOSITE[side])
    ) {
      score += AUTO_ORIENT.linkInput;
    }
  }
  for (const output of type.outputs) {
    const side = orientDir(output, m.rotation, m.mirror);
    if (m.x === exit.x && m.y === exit.y && side === 'N') {
      score += AUTO_ORIENT.linkOutput;
      continue;
    }
    const n = mechanismAt(floor, m.x + DELTA[side].dx, m.y + DELTA[side].dy);
    if (
      n !== undefined &&
      MECHANISMS[n.id].inputs.some((i) => orientDir(i, n.rotation, n.mirror) === OPPOSITE[side])
    ) {
      score += AUTO_ORIENT.linkOutput;
    } else if (
      inGrid(floor, m.x + DELTA[side].dx, m.y + DELTA[side].dy) &&
      distanceToExit(m.x + DELTA[side].dx, m.y + DELTA[side].dy, exit) <
        distanceToExit(m.x, m.y, exit)
    ) {
      // À défaut de liaison : plutôt vers la sortie de l'étage.
      score += AUTO_ORIENT.towardExit;
    }
  }
  return score;
}

/** Orientation (rotation et miroir) qui relie le mieux le mécanisme ; à égalité, celle demandée est
 * gardée. */
function bestOrientation(floor: Floor, m: PlacedMechanism): PlacedMechanism {
  let best = m;
  let bestScore = -1;
  for (const mirror of [m.mirror, !m.mirror]) {
    for (let k = 0; k < 4; k++) {
      const candidate = { ...m, mirror, rotation: ((m.rotation + k) % 4) as Rotation };
      const score = linkScore(floor, candidate);
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
  }
  return best;
}

/** Orientation qu'aurait un mécanisme posé en (x, y) (aperçu fantôme) ; ne modifie rien. */
export function previewPlacement(
  state: GameState,
  f: number,
  x: number,
  y: number,
  id: MechanismId,
  rotation: Rotation,
  mirror = false,
): { rotation: Rotation; mirror: boolean } {
  const floor = state.floors[f];
  if (floor === undefined) return { rotation, mirror };
  const { rotation: r, mirror: m } = bestOrientation(floor, {
    id,
    x,
    y,
    rotation,
    mirror,
    uses: 0,
  });
  return { rotation: r, mirror: m };
}
