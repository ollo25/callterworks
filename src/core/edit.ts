// Édition d'un étage : poser, tourner, supprimer une pièce. Pur, testé (tests/edit.test.ts).
// Coût de pose = pieceCost avant la pose ; remboursement = pieceCost après la suppression (prix de
// rachat) : supprimer puis reposer ne coûte et ne rapporte rien.
// Après toute modification réussie, l'appelant doit appeler invalidateRoutes(sim).
import { PIECE_BASE_COST } from '../data/balance.ts';
import { PIECES, type PieceId } from '../data/pieces.ts';
import { pieceCost, type BuyablePieceId } from './economy.ts';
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
  return 'ok';
}
