// Dispositions d'étage essayées par le robot du simulateur, dans l'ordre (données de simulation, pas d'équilibrage).
// Grille GRID_START_SIZE = 3 : la bille entre en (1, 2) par le S et sort de (1, 0) par le N (voir core/route.ts).
// Les pièces de chaque disposition sont listées dans l'ordre de pose.
import type { PlacedPiece } from '../core/state.ts';

export interface Layout {
  readonly name: string;
  readonly pieces: readonly PlacedPiece[];
}

export const LAYOUTS: readonly Layout[] = [
  {
    name: 'colonne de rails',
    pieces: [
      { pieceId: 'rail', x: 1, y: 2, rotation: 0 },
      { pieceId: 'rail', x: 1, y: 1, rotation: 0 },
      { pieceId: 'rail', x: 1, y: 0, rotation: 0 },
    ],
  },
  {
    name: 'anneau au centre',
    pieces: [
      { pieceId: 'rail', x: 1, y: 2, rotation: 0 },
      { pieceId: 'rail', x: 1, y: 0, rotation: 0 },
      { pieceId: 'anneau', x: 1, y: 1, rotation: 0 },
    ],
  },
  {
    name: 'deux anneaux',
    pieces: [
      { pieceId: 'rail', x: 1, y: 2, rotation: 0 },
      { pieceId: 'anneau', x: 1, y: 1, rotation: 0 },
      { pieceId: 'anneau', x: 1, y: 0, rotation: 0 },
    ],
  },
  {
    name: 'diviseur à l’entrée + deux anneaux',
    pieces: [
      { pieceId: 'anneau', x: 1, y: 1, rotation: 0 },
      { pieceId: 'anneau', x: 1, y: 0, rotation: 0 },
      { pieceId: 'diviseur', x: 1, y: 2, rotation: 0 },
    ],
  },
];
