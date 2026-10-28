// Édition d'un étage : poser, tourner, supprimer une pièce. Pur, testé (tests/edit.test.ts).
// Coût de pose = pieceCost avant la pose ; remboursement = pieceCost après la suppression (prix de
// rachat) : supprimer puis reposer ne coûte et ne rapporte rien.
// Après toute modification réussie, l'appelant doit appeler invalidateRoutes(sim).
import { PIECE_BASE_COST } from '../data/balance.ts';
import { PIECES, type Dir, type PieceId } from '../data/pieces.ts';
import { pieceCost, type BuyablePieceId } from './economy.ts';
import { compileFloor, DELTA, exitSide, OPPOSITE, rotateDir } from './route.ts';
import type { Floor, GameState, PlacedPiece, Rotation } from './state.ts';

export type EditResult =
  'ok' | 'noFloor' | 'outOfGrid' | 'occupied' | 'empty' | 'notPlaceable' | 'tooPoor';

/** Pièce achetable et posable par le joueur (le collecteur est fixe, hors grille). */
export function isBuyable(pieceId: PieceId): pieceId is BuyablePieceId {
  return PIECES[pieceId].placeable && pieceId in PIECE_BASE_COST;
}

function inGrid(floor: Floor, x: number, y: number): boolean {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x < floor.size &&
    y < floor.size
  );
}

export function pieceAt(floor: Floor, x: number, y: number): PlacedPiece | undefined {
  return floor.pieces.find((p) => p.x === x && p.y === y);
}

/** Raison pour laquelle la pose échouerait, ou 'ok'. Ne modifie rien. */
export function canPlace(
  state: GameState,
  f: number,
  x: number,
  y: number,
  pieceId: PieceId,
): EditResult {
  const floor = state.floors[f];
  if (floor === undefined) return 'noFloor';
  if (!inGrid(floor, x, y)) return 'outOfGrid';
  if (pieceAt(floor, x, y) !== undefined) return 'occupied';
  if (!isBuyable(pieceId)) return 'notPlaceable';
  if (state.coins.lt(pieceCost(state, pieceId))) return 'tooPoor';
  return 'ok';
}

export function placePiece(
  state: GameState,
  f: number,
  x: number,
  y: number,
  pieceId: PieceId,
  rotation: Rotation,
): EditResult {
  const result = canPlace(state, f, x, y, pieceId);
  const floor = state.floors[f];
  if (result !== 'ok' || floor === undefined || !isBuyable(pieceId)) return result;
  state.coins = state.coins.sub(pieceCost(state, pieceId));
  floor.pieces.push({ pieceId, x, y, rotation });
  autoOrient(floor);
  return 'ok';
}

/** Quart de tour horaire, gratuit. */
export function rotatePiece(state: GameState, f: number, x: number, y: number): EditResult {
  const floor = state.floors[f];
  if (floor === undefined) return 'noFloor';
  const piece = pieceAt(floor, x, y);
  if (piece === undefined) return 'empty';
  piece.rotation = ((piece.rotation + 1) % 4) as Rotation;
  return 'ok';
}

export function removePiece(state: GameState, f: number, x: number, y: number): EditResult {
  const floor = state.floors[f];
  if (floor === undefined) return 'noFloor';
  const index = floor.pieces.findIndex((p) => p.x === x && p.y === y);
  const piece = floor.pieces[index];
  if (piece === undefined) return 'empty';
  const { pieceId } = piece;
  if (!isBuyable(pieceId)) return 'notPlaceable';
  floor.pieces.splice(index, 1);
  state.coins = state.coins.add(pieceCost(state, pieceId));
  autoOrient(floor);
  return 'ok';
}

// Heuristiques d'orientation (structure de l'algorithme, pas de l'équilibrage) : plus le score est haut,
// mieux la sortie de la pièce prolonge le chemin.
/** La pièce envoie la bille hors de la sortie de l'étage (bout du circuit). */
const SCORE_FLOOR_EXIT = 1000;
/** La case suivante porte une pièce qui accepte la bille. */
const SCORE_NEXT_ACCEPTS = 500;
/** Case vide dans la grille : 100 moins la distance (Manhattan) à la case de sortie. */
const SCORE_EMPTY_BASE = 100;
/** La case suivante porte une pièce qui refuse la bille. */
const SCORE_NEXT_REFUSES = 50;

/** Meilleure rotation pour une pièce où la bille arrive par `arrival`, avec son score. À égalité, la
 * rotation actuelle est gardée. */
function bestRotation(
  floor: Floor,
  placed: PlacedPiece,
  arrival: Dir,
): { rotation: Rotation; score: number } {
  const mid = Math.floor(floor.size / 2);
  let best = placed.rotation;
  let bestScore = -Infinity;
  for (let k = 0; k < 4; k++) {
    const rotation = ((placed.rotation + k) % 4) as Rotation;
    const out = exitSide({ ...placed, rotation }, arrival);
    if (out === null) continue;
    const nx = placed.x + DELTA[out].dx;
    const ny = placed.y + DELTA[out].dy;
    let score = 0;
    if (placed.x === mid && placed.y === 0 && out === 'N') score = SCORE_FLOOR_EXIT;
    else if (inGrid(floor, nx, ny)) {
      const next = pieceAt(floor, nx, ny);
      if (next === undefined) score = SCORE_EMPTY_BASE - (Math.abs(nx - mid) + ny);
      else if (exitSide(next, OPPOSITE[out]) !== null) score = SCORE_NEXT_ACCEPTS;
      else score = SCORE_NEXT_REFUSES;
    }
    if (score > bestScore) {
      bestScore = score;
      best = rotation;
    }
  }
  return { rotation: best, score: bestScore };
}

/** Côté de la case (x, y) tourné vers la case voisine (px, py). */
function sideToward(x: number, y: number, px: number, py: number): Dir {
  if (px > x) return 'E';
  if (px < x) return 'W';
  return py > y ? 'S' : 'N';
}

/** Vrai si l'un des côtés de la pièce (sa rotation actuelle) mène déjà, par les pièces voisines, à la
 * sortie de l'étage : on ne coupe jamais un tel lien. */
function linksToExit(floor: Floor, placed: PlacedPiece): boolean {
  const piece = PIECES[placed.pieceId];
  if (piece.exit === null) return false;
  const sides = [rotateDir(piece.exit, placed.rotation)];
  if (piece.reversible) sides.push(rotateDir(piece.entry, placed.rotation));
  return sides.some((side) => {
    const x = placed.x + DELTA[side].dx;
    const y = placed.y + DELTA[side].dy;
    return inGrid(floor, x, y) && compileFloor(floor, { x, y, arrival: OPPOSITE[side] }).complete;
  });
}

/** Pièces réversibles du chemin : leur sens nominal (entrée → sortie) devient le sens de passage de la
 * bille quand une rotation le permet (rail ; un virage est orienté, seul un de ses deux sens existe : sinon
 * RouteStep.reversed inverse la flèche). Sans effet sur le trajet. */
function alignReversible(floor: Floor): void {
  const route = compileFloor(floor);
  route.steps.forEach((step, i) => {
    const placed = pieceAt(floor, step.x, step.y);
    if (placed === undefined || !PIECES[placed.pieceId].reversible) return;
    const prev = route.steps[i - 1];
    const next = route.steps[i + 1];
    const arrival = prev === undefined ? 'S' : sideToward(step.x, step.y, prev.x, prev.y);
    let out: Dir = 'N';
    if (next !== undefined) out = sideToward(step.x, step.y, next.x, next.y);
    else if (route.fall !== null) out = OPPOSITE[route.fall.side];
    const piece = PIECES[placed.pieceId];
    if (piece.exit === null) return;
    for (const r of [0, 1, 2, 3] as const) {
      if (rotateDir(piece.entry, r) === arrival && rotateDir(piece.exit, r) === out) {
        placed.rotation = r;
        return;
      }
    }
  });
}

/** Orientation automatique, seulement sur les pièces atteintes depuis l'entrée de l'étage :
 * - la pièce où la bille ne passe pas (mauvais sens) est tournée pour prolonger le chemin, sauf si elle
 *   mène déjà à la sortie de l'étage (on ne coupe pas ce lien) ;
 * - la dernière pièce atteinte est retournée si cela la relie à une pièce déjà posée ou à la sortie ;
 * - les pièces réversibles du chemin prennent le sens de passage de la bille (flèche juste).
 * Les pièces non atteintes ne bougent jamais (la rotation du joueur est respectée). */
export function autoOrient(floor: Floor): void {
  for (let guard = floor.size * floor.size * 2 + 1; guard > 0; guard--) {
    const route = compileFloor(floor);
    const fall = route.fall;
    if (fall === null) break;
    const ahead = inGrid(floor, fall.x, fall.y) ? pieceAt(floor, fall.x, fall.y) : undefined;
    if (ahead !== undefined && !route.steps.some((s) => s.x === fall.x && s.y === fall.y)) {
      if (linksToExit(floor, ahead)) break;
      const { rotation } = bestRotation(floor, ahead, fall.side);
      if (rotation !== ahead.rotation) {
        ahead.rotation = rotation;
        continue;
      }
    }
    const last = route.steps[route.steps.length - 1];
    const placed = last === undefined ? undefined : pieceAt(floor, last.x, last.y);
    if (last === undefined || placed === undefined) break;
    const prev = route.steps[route.steps.length - 2];
    const arrival = prev === undefined ? 'S' : sideToward(last.x, last.y, prev.x, prev.y);
    const { rotation, score } = bestRotation(floor, placed, arrival);
    if (rotation === placed.rotation || score < SCORE_NEXT_ACCEPTS) break;
    placed.rotation = rotation;
  }
  alignReversible(floor);
}

/** Ce que deviendrait une pièce posée en (x, y) : sa rotation après orientation automatique et, si elle
 * est sur le chemin, si la bille la traverse à l'envers (aperçu fantôme) ; ne modifie rien. */
export function previewPlacement(
  state: GameState,
  f: number,
  x: number,
  y: number,
  pieceId: PieceId,
  rotation: Rotation,
): { rotation: Rotation; reversed: boolean } {
  const floor = state.floors[f];
  if (floor === undefined) return { rotation, reversed: false };
  const copy: Floor = {
    ...floor,
    pieces: [...floor.pieces.map((p) => ({ ...p })), { pieceId, x, y, rotation }],
  };
  autoOrient(copy);
  const step = compileFloor(copy).steps.find((st) => st.x === x && st.y === y);
  return { rotation: pieceAt(copy, x, y)?.rotation ?? rotation, reversed: step?.reversed ?? false };
}
