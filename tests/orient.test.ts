import { describe, expect, it } from 'vitest';
import {
  autoOrient,
  placePiece,
  previewPlacement,
  removePiece,
  rotatePiece,
} from '../src/core/edit.ts';
import { pieceCost } from '../src/core/economy.ts';
import { num } from '../src/core/numbers.ts';
import { compileFloor } from '../src/core/route.ts';
import { createInitialState, type GameState } from '../src/core/state.ts';

function rich(): GameState {
  return { ...createInitialState(), coins: num(100000) };
}

describe('sens des pièces (étape 15)', () => {
  it('bug reproduit : un anneau posé à l’envers à l’avance casse un circuit qui paraît lié', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    // Posé à l'avance (hors chemin) : rotation 2 = entrée au N. Symétrique à l'écran : on ne voit pas le sens.
    floor.pieces.push({ pieceId: 'anneau', x: 1, y: 1, rotation: 2 });
    floor.pieces.push({ pieceId: 'rail', x: 1, y: 0, rotation: 0 });
    // Le joueur relie ensuite le chemin : sans orientation automatique le circuit est cassé en (1,1).
    floor.pieces.push({ pieceId: 'rail', x: 1, y: 2, rotation: 0 });
    const broken = compileFloor(floor);
    expect(broken.complete).toBe(false);
    expect(broken.fall).toEqual({ x: 1, y: 1, side: 'S' });
  });

  it('orientation automatique : la pièce pré-posée se retourne quand le chemin la rejoint', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    expect(placePiece(s, 0, 1, 1, 'anneau', 2)).toBe('ok');
    expect(floor.pieces[0]?.rotation).toBe(2); // hors chemin : rotation du joueur respectée
    expect(placePiece(s, 0, 1, 0, 'rail', 1)).toBe('ok');
    expect(placePiece(s, 0, 1, 2, 'rail', 1)).toBe('ok');
    expect(compileFloor(floor).complete).toBe(true);
    expect(floor.pieces.find((p) => p.pieceId === 'anneau')?.rotation).toBe(0);
  });

  it('un virage se tourne vers la pièce suivante déjà posée', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    placePiece(s, 0, 0, 2, 'virage', 0); // pré-posé : W/N à rejoindre par l'est
    placePiece(s, 0, 0, 1, 'rail', 0);
    placePiece(s, 0, 0, 0, 'virage', 0);
    placePiece(s, 0, 1, 0, 'virage', 0);
    placePiece(s, 0, 1, 2, 'virage', 0); // arrivée S, doit sortir vers l'ouest (seule suite)
    expect(compileFloor(floor).complete).toBe(true);
  });

  it('la rotation manuelle d’une pièce hors chemin est respectée quand un voisin change', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    placePiece(s, 0, 0, 1, 'rail', 0);
    rotatePiece(s, 0, 0, 1);
    expect(floor.pieces[0]?.rotation).toBe(1);
    placePiece(s, 0, 1, 2, 'rail', 0); // le chemin n'atteint pas (0,1)
    expect(floor.pieces.find((p) => p.x === 0 && p.y === 1)?.rotation).toBe(1);
  });

  it('une pièce non atteinte depuis l’entrée n’est jamais retournée', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    floor.pieces.push({ pieceId: 'anneau', x: 2, y: 0, rotation: 2 });
    placePiece(s, 0, 0, 1, 'rail', 1);
    placePiece(s, 0, 1, 2, 'rail', 0);
    expect(floor.pieces.find((p) => p.pieceId === 'anneau')?.rotation).toBe(2);
    expect(floor.pieces.find((p) => p.x === 0 && p.y === 1)?.rotation).toBe(1);
  });

  it('un lien existant vers la sortie de l’étage n’est jamais coupé', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    floor.pieces.push({ pieceId: 'rail', x: 1, y: 0, rotation: 0 });
    floor.pieces.push({ pieceId: 'virage', x: 1, y: 1, rotation: 3 }); // E → N, relié à la sortie
    placePiece(s, 0, 1, 2, 'rail', 0);
    expect(floor.pieces.find((p) => p.x === 1 && p.y === 1)?.rotation).toBe(3);
  });

  it('flèches justes : chaque pièce du chemin a son sens nominal dans le sens de la bille', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    // Pièces posées dans le sens contraire, puis chemin relié.
    placePiece(s, 0, 1, 0, 'rail', 2);
    placePiece(s, 0, 1, 1, 'rail', 2);
    placePiece(s, 0, 1, 2, 'rail', 2);
    const route = compileFloor(floor);
    expect(route.complete).toBe(true);
    for (const piece of floor.pieces) expect(piece.rotation).toBe(0); // entrée S, sortie N
    // Le trajet n'a pas changé.
    expect(route.steps.map((st) => st.y)).toEqual([2, 1, 0]);
  });

  it('flèches justes sur un virage traversé à l’envers', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    placePiece(s, 0, 1, 2, 'virage', 0); // S → E
    placePiece(s, 0, 2, 2, 'virage', 2); // posé N/W : traversé W → N (à l'envers)
    const step = compileFloor(floor).steps.find((st) => st.x === 2 && st.y === 2);
    expect(step?.reversed).toBe(true); // un virage ne peut pas être W → N : la flèche s'inverse
    expect(previewPlacement(s, 0, 1, 2, 'rail', 0).reversed).toBe(false);
    expect(floor.pieces.length).toBe(2);
  });

  it('la suppression déclenche l’orientation ; coût et remboursement inchangés', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    floor.pieces.push({ pieceId: 'rail', x: 0, y: 0, rotation: 0 });
    floor.pieces.push({ pieceId: 'rail', x: 1, y: 2, rotation: 0 });
    floor.pieces.push({ pieceId: 'anneau', x: 1, y: 1, rotation: 2 }); // à l'envers, cassé
    floor.pieces.push({ pieceId: 'rail', x: 1, y: 0, rotation: 0 });
    expect(compileFloor(floor).complete).toBe(false);
    const cost = pieceCost(s, 'rail');
    const before = s.coins;
    // Après suppression, le prix de rachat est pieceCost du nouvel état.
    expect(removePiece(s, 0, 0, 0)).toBe('ok');
    expect(s.coins.eq(before.add(pieceCost(s, 'rail')))).toBe(true);
    expect(cost.gte(pieceCost(s, 'rail'))).toBe(true);
    expect(compileFloor(floor).complete).toBe(true);
    expect(floor.pieces.find((p) => p.pieceId === 'anneau')?.rotation).toBe(0);
  });

  it('la pose avec orientation automatique coûte exactement pieceCost', () => {
    const s = rich();
    const cost = pieceCost(s, 'anneau');
    const before = s.coins;
    placePiece(s, 0, 1, 2, 'rail', 0);
    const afterRail = s.coins;
    expect(before.sub(afterRail).eq(pieceCost(createInitialState(), 'rail'))).toBe(true);
    const cost2 = pieceCost(s, 'anneau');
    placePiece(s, 0, 1, 1, 'anneau', 2);
    expect(afterRail.sub(s.coins).eq(cost2)).toBe(true);
    expect(cost.gt(0)).toBe(true);
  });

  it('boucle de pièces : l’orientation se termine (borne du garde)', () => {
    const s = rich();
    const floor = s.floors[0];
    if (floor === undefined) throw new Error('pas d’étage');
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        floor.pieces.push({ pieceId: 'virage', x, y, rotation: ((x + y) % 4) as 0 | 1 | 2 | 3 });
      }
    }
    expect(() => autoOrient(floor)).not.toThrow();
    expect(compileFloor(floor).steps.length).toBeLessThanOrEqual(9);
  });

  it('l’aperçu donne la rotation réellement obtenue et ne modifie rien', () => {
    const s = rich();
    placePiece(s, 0, 1, 2, 'rail', 0);
    const before = JSON.stringify(s.floors[0]?.pieces);
    expect(previewPlacement(s, 0, 1, 1, 'anneau', 2).rotation).toBe(0);
    expect(previewPlacement(s, 0, 0, 0, 'anneau', 3).rotation).toBe(3);
    expect(JSON.stringify(s.floors[0]?.pieces)).toBe(before);
    expect(placePiece(s, 0, 1, 1, 'anneau', 2)).toBe('ok');
    expect(s.floors[0]?.pieces.find((p) => p.pieceId === 'anneau')?.rotation).toBe(0);
  });

  it('le diviseur est orienté comme l’anneau', () => {
    const s = rich();
    placePiece(s, 0, 1, 2, 'rail', 0);
    placePiece(s, 0, 1, 1, 'diviseur', 1);
    placePiece(s, 0, 1, 0, 'rail', 0);
    expect(compileFloor(s.floors[0] ?? { size: 3, pieces: [] }).complete).toBe(true);
  });
});
