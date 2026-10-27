// Dispositions d'étage essayées par le robot du simulateur (données de simulation, pas d'équilibrage).
// Étage de côté n : la bille entre en (mid, n−1) par le S et sort de (mid, 0) par le N (voir core/route.ts),
// avec mid = ⌊n/2⌋. Toutes les dispositions sont une colonne droite en x = mid. Les anneaux sont posés
// depuis la sortie (y = 0, 1…) : agrandir la grille ajoute une rangée côté entrée (y = n) sans déplacer
// les pièces déjà posées en y, donc une disposition de côté n reste valide, incomplète d'un rail, en n + 1.
// Les pièces de chaque disposition sont listées dans l'ordre de pose.
import { GRID_START_SIZE } from '../data/balance.ts';
import type { PlacedPiece } from '../core/state.ts';

export interface Layout {
  readonly name: string;
  readonly pieces: readonly PlacedPiece[];
}

type Kind = 'rail' | 'anneau' | 'diviseur';

function column(size: number, kindAt: (y: number) => Kind): PlacedPiece[] {
  const x = Math.floor(size / 2);
  const pieces: PlacedPiece[] = [];
  for (let y = size - 1; y >= 0; y--) pieces.push({ pieceId: kindAt(y), x, y, rotation: 0 });
  return pieces;
}

/**
 * Dispositions d'un étage de côté `size` : colonne de rails ; k anneaux (k = 1…size − 1) ; un diviseur
 * en y = k sous k anneaux (k = 1…size − 1). Le diviseur est avant les anneaux : leur débit double.
 */
export function layoutsFor(size: number): Layout[] {
  const layouts: Layout[] = [{ name: 'colonne de rails', pieces: column(size, () => 'rail') }];
  for (let k = 1; k < size; k++) {
    layouts.push({
      name: `${k} anneau${k > 1 ? 'x' : ''}`,
      pieces: column(size, (y) => (y < k ? 'anneau' : 'rail')),
    });
  }
  for (let k = 1; k < size; k++) {
    layouts.push({
      name: `diviseur + ${k} anneau${k > 1 ? 'x' : ''}`,
      pieces: column(size, (y) => (y < k ? 'anneau' : y === k ? 'diviseur' : 'rail')),
    });
  }
  return layouts;
}

/** Dispositions de l'étage de départ (?layout=N du mode debug, tests). */
export const LAYOUTS: readonly Layout[] = layoutsFor(GRID_START_SIZE);
