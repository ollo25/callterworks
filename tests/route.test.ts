import { describe, expect, it } from 'vitest';
import { PIECES, type PieceId } from '../src/data/pieces.ts';
import { compileFloor } from '../src/core/route.ts';
import type { Floor, Rotation } from '../src/core/state.ts';

function floor(size: number, pieces: [PieceId, number, number, Rotation][]): Floor {
  return { size, pieces: pieces.map(([pieceId, x, y, rotation]) => ({ pieceId, x, y, rotation })) };
}

describe('compileFloor', () => {
  it('ligne droite : 3 rails dans la colonne du milieu', () => {
    const route = compileFloor(
      floor(3, [
        ['rail', 1, 2, 0],
        ['rail', 1, 1, 0],
        ['rail', 1, 0, 0],
      ]),
    );
    expect(route.complete).toBe(true);
    expect(route.steps).toHaveLength(3);
    expect(route.steps.map((s) => s.y)).toEqual([2, 1, 0]);
  });

  it('circuit avec anneau et virages, dont des virages traversés à l’envers', () => {
    const route = compileFloor(
      floor(3, [
        ['virage', 1, 2, 0], // S → E
        ['virage', 2, 2, 2], // N/W, traversé à l'envers : W → N
        ['anneau', 2, 1, 0], // S → N
        ['virage', 2, 0, 1], // W/S, traversé à l'envers : S → W
        ['virage', 1, 0, 3], // E → N : sortie de l'étage
      ]),
    );
    expect(route.complete).toBe(true);
    expect(route.steps.map((s) => [s.x, s.y])).toEqual([
      [1, 2],
      [2, 2],
      [2, 1],
      [2, 0],
      [1, 0],
    ]);
    expect(route.steps[2]?.pieceId).toBe('anneau');
    expect(route.steps[2]?.effects).toEqual(PIECES.anneau.effects);
    expect(route.steps[1]?.effects).toEqual([]);
  });

  it('circuit cassé : un trou au milieu', () => {
    const route = compileFloor(
      floor(3, [
        ['rail', 1, 2, 0],
        ['rail', 1, 0, 0],
      ]),
    );
    expect(route.complete).toBe(false);
    expect(route.steps).toHaveLength(1);
  });

  it('anneau tourné dans le mauvais sens', () => {
    const route = compileFloor(
      floor(3, [
        ['rail', 1, 2, 0],
        ['anneau', 1, 1, 2],
        ['rail', 1, 0, 0],
      ]),
    );
    expect(route.complete).toBe(false);
    expect(route.steps).toHaveLength(1);
  });

  it('boucle : détectée sans boucle infinie', () => {
    const route = compileFloor(
      floor(3, [
        ['virage', 1, 2, 0], // S → E
        ['virage', 2, 2, 2], // W → N
        ['virage', 2, 1, 1], // S → W
        ['virage', 1, 1, 0], // E → S : revient sur (1, 2)
      ]),
    );
    expect(route.complete).toBe(false);
    expect(route.steps).toHaveLength(4);
  });

  it('sortie hors de la grille ailleurs qu’à la sortie', () => {
    const route = compileFloor(
      floor(3, [
        ['virage', 1, 2, 0],
        ['rail', 2, 2, 1],
      ]),
    );
    expect(route.complete).toBe(false);
    expect(route.steps).toHaveLength(2);
  });

  it('pièce non posable : la bille tombe', () => {
    const route = compileFloor(floor(3, [['collecteur', 1, 2, 0]]));
    expect(route).toEqual({ complete: false, steps: [], fall: { x: 1, y: 2, side: 'S' } });
  });
});
