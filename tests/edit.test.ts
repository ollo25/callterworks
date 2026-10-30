import { describe, expect, it } from 'vitest';
import {
  canPlace,
  mechanismAt,
  mirrorMechanism,
  placeMechanism,
  previewPlacement,
  removeMechanism,
  rotateMechanism,
} from '../src/core/edit.ts';
import { mechanismCost } from '../src/core/economy.ts';
import { num } from '../src/core/numbers.ts';
import { floor, stateOf } from './helpers.ts';

describe('édition', () => {
  it('pose : paie le coût, refuse hors grille, case occupée, pauvreté et types non disponibles', () => {
    const s = stateOf([floor(3, [])], 100);
    expect(placeMechanism(s, 0, 1, 2, 'domino', 0)).toBe('ok');
    expect(s.coins.toNumber()).toBeCloseTo(100 - 2);
    expect(canPlace(s, 0, 1, 2, 'domino')).toBe('occupied');
    expect(canPlace(s, 0, 3, 0, 'domino')).toBe('outOfGrid');
    expect(canPlace(s, 0, -1, 0, 'domino')).toBe('outOfGrid');
    expect(canPlace(s, 1, 0, 0, 'domino')).toBe('noFloor');
    expect(canPlace(s, 0, 0, 0, 'fourche')).toBe('notPlaceable');
    expect(canPlace(stateOf([floor(3, [])], 1), 0, 0, 0, 'domino')).toBe('tooPoor');
  });

  it('suppression : rembourse le prix de rachat ; supprimer puis reposer est neutre', () => {
    const s = stateOf([floor(3, [])], 100);
    placeMechanism(s, 0, 0, 0, 'domino', 0);
    const afterPlace = s.coins;
    placeMechanism(s, 0, 1, 0, 'domino', 0);
    removeMechanism(s, 0, 1, 0);
    expect(s.coins.eq(afterPlace)).toBe(true);
    expect(removeMechanism(s, 0, 2, 2)).toBe('empty');
  });

  it('rotation : quart de tour horaire, gratuite', () => {
    const s = stateOf([floor(3, [['levier', 0, 0]])], 0);
    rotateMechanism(s, 0, 0, 0);
    expect(mechanismAt(s.floors[0]!, 0, 0)?.rotation).toBe(1);
    for (let i = 0; i < 3; i++) rotateMechanism(s, 0, 0, 0);
    expect(mechanismAt(s.floors[0]!, 0, 0)?.rotation).toBe(0);
    expect(s.coins.toNumber()).toBe(0);
    expect(rotateMechanism(s, 0, 2, 2)).toBe('empty');
  });

  it('orientation automatique : le premier mécanisme se tourne vers l’entrée de l’étage', () => {
    const s = stateOf([floor(3, [])], 100);
    // Demandé rotation 2 (entrée au nord) : la case (1,2) est l’entrée, côté S -> rotation 0.
    expect(previewPlacement(s, 0, 1, 2, 'domino', 2).rotation).toBe(0);
    placeMechanism(s, 0, 1, 2, 'domino', 2);
    expect(mechanismAt(s.floors[0]!, 1, 2)?.rotation).toBe(0);
  });

  it('orientation automatique : relie le voisin ; à égalité garde la rotation demandée', () => {
    const s = stateOf([floor(3, [['domino', 1, 2]])], 100);
    // Un levier posé en (1,1) reçoit du domino par le sud (rotation 0, sortie à l’est).
    expect(previewPlacement(s, 0, 1, 1, 'levier', 2).rotation).toBe(0);
    // Pas de voisin : la rotation demandée est gardée.
    expect(previewPlacement(s, 0, 0, 0, 'levier', 3).rotation).toBe(3);
  });

  it('le coût du suivant tient compte des exemplaires posés', () => {
    const s = stateOf([floor(3, [])], 100);
    placeMechanism(s, 0, 0, 0, 'domino', 0);
    expect(mechanismCost(s, 'domino').gt(num(2))).toBe(true);
  });
});

describe('miroir à l’édition', () => {
  it('mirrorMechanism bascule le miroir gratuitement', () => {
    const s = stateOf([floor(3, [['levier', 0, 0]])], 0);
    expect(mirrorMechanism(s, 0, 0, 0)).toBe('ok');
    expect(mechanismAt(s.floors[0]!, 0, 0)?.mirror).toBe(true);
    mirrorMechanism(s, 0, 0, 0);
    expect(mechanismAt(s.floors[0]!, 0, 0)?.mirror).toBe(false);
    expect(mirrorMechanism(s, 0, 2, 2)).toBe('empty');
  });

  it('la pose choisit le miroir qui relie la sortie du levier à un voisin', () => {
    // Domino en (1,2) vers (1,1) ; domino en (0,1) tourné vers l’est : son entrée (ouest) est à
    // gauche. Domino en (0,1) rotation 3 : entrée à l’est, donc le levier posé en (1,1) doit sortir
    // à l’ouest, c’est-à-dire en miroir.
    const t = stateOf(
      [
        floor(3, [
          ['domino', 1, 2],
          ['domino', 0, 1, 3],
        ]),
      ],
      100,
    );
    expect(previewPlacement(t, 0, 1, 1, 'levier', 0, false)).toEqual({ rotation: 0, mirror: true });
    placeMechanism(t, 0, 1, 1, 'levier', 0, false);
    expect(mechanismAt(t.floors[0]!, 1, 1)?.mirror).toBe(true);
  });
});
