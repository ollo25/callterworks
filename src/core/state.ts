import { GRID_START_SIZE, START } from '../data/balance.ts';
import type { PieceId } from '../data/pieces.ts';
import { num, type Num } from './numbers.ts';

/** Quarts de tour horaires depuis l'orientation de base. */
export type Rotation = 0 | 1 | 2 | 3;

export interface PlacedPiece {
  pieceId: PieceId;
  x: number;
  y: number;
  rotation: Rotation;
}

export interface Floor {
  /** Côté de la grille, en cases. */
  size: number;
  pieces: PlacedPiece[];
}

export interface GameState {
  coins: Num;
  /** Nombre de billes possédées. */
  balls: number;
  liftLevel: number;
  /** Niveaux d'amélioration de capacité de l'anneau (0 = aucun). */
  ringLevel: number;
  /** floors[0] = étage du haut, sous le distributeur ; le dernier est au-dessus du collecteur. */
  floors: Floor[];
}

export function createInitialState(): GameState {
  return {
    coins: num(START.coins),
    balls: START.balls,
    liftLevel: START.liftLevel,
    ringLevel: START.ringLevel,
    floors: Array.from({ length: START.floors }, () => ({ size: GRID_START_SIZE, pieces: [] })),
  };
}
