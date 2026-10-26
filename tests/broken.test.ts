import { describe, expect, it } from 'vitest';
import type { PieceId } from '../src/data/pieces.ts';
import { incomePerSecond, throughput } from '../src/core/economy.ts';
import { chuteCells, tripDuration } from '../src/core/motion.ts';
import { compileFloor } from '../src/core/route.ts';
import { createInitialState, type Floor, type PlacedPiece } from '../src/core/state.ts';

function floor(size: number, pieces: [PieceId, number, number, PlacedPiece['rotation']][]): Floor {
  return { size, pieces: pieces.map(([pieceId, x, y, rotation]) => ({ pieceId, x, y, rotation })) };
}

/** Colonne droite au milieu (le plus court circuit complet), anneau éventuel sur la 2e case. */
function column(size: number, ring: boolean): Floor {
  const mid = Math.floor(size / 2);
  return floor(
    size,
    Array.from({ length: size }, (_, i) => {
      const y = size - 1 - i;
      return [ring && i === 1 ? 'anneau' : 'rail', mid, y, 0];
    }),
  );
}

/** Les n premières cases de la colonne (n < size : circuit cassé). */
function partialColumn(size: number, n: number): Floor {
  return { size, pieces: column(size, false).pieces.slice(0, n) };
}

describe('étage cassé : goulotte de secours', () => {
  it('cases de goulotte : vide, cassure en route, sortie de grille, long début de trajet', () => {
    const cells = (f: Floor): number => chuteCells(compileFloor(f), f.size);
    expect(cells({ size: 3, pieces: [] })).toBe(3);
    expect(cells({ size: 6, pieces: [] })).toBe(6);
    // Anneau à l'entrée puis case vide : 1 case parcourue, cassure à 2 cases de la sortie.
    expect(cells(floor(3, [['anneau', 1, 2, 0]]))).toBe(2);
    // Virage S→E puis rail W–E : la bille sort de la grille à l'est, (2,5 ; 2) → sortie (1 ; −0,5).
    expect(
      cells(
        floor(3, [
          ['virage', 1, 2, 0],
          ['rail', 2, 2, 1],
        ]),
      ),
    ).toBe(4);
    // Détour de 4 cases sans la dernière : distance 1, déjà ≥ size cases parcourues.
    const detour = floor(3, [
      ['virage', 1, 2, 1],
      ['virage', 0, 2, 3],
      ['rail', 0, 1, 0],
      ['virage', 0, 0, 0],
    ]);
    expect(compileFloor(detour).steps).toHaveLength(4);
    expect(cells(detour)).toBe(1);
  });

  it('durée d’un étage cassé ≥ celle du plus court circuit complet (size cases)', () => {
    for (let size = 3; size <= 6; size++) {
      const best = tripDuration([column(size, false)]);
      for (let n = 0; n < size; n++) {
        expect(tripDuration([partialColumn(size, n)])).toBeGreaterThan(best);
      }
    }
  });

  it('anti-exploit : un étage vide ne rapporte jamais plus que la colonne droite, avec ou sans anneau (anneau non saturé)', () => {
    let compared = 0;
    for (let size = 3; size <= 6; size++) {
      for (const balls of [1, 5, 20, 60, 150]) {
        for (const liftLevel of [1, 3, 10, 30]) {
          const income = (f: Floor): number =>
            incomePerSecond({ ...createInitialState(), floors: [f], balls, liftLevel }).toNumber();
          const ringState = {
            ...createInitialState(),
            floors: [column(size, true)],
            balls,
            liftLevel,
          };
          const empty = income({ size, pieces: [] });
          expect(empty).toBeLessThanOrEqual(income(column(size, false)));
          for (let n = 1; n < size; n++) {
            expect(income(partialColumn(size, n))).toBeLessThanOrEqual(income(column(size, false)));
          }
          if (throughput(ringState).limit === 'capacity') continue;
          expect(empty).toBeLessThanOrEqual(income(column(size, true)));
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(40);
  });
});
