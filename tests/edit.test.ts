import { describe, expect, it } from 'vitest';
import { canPlace, placePiece, removePiece, rotatePiece } from '../src/core/edit.ts';
import { pieceCost } from '../src/core/economy.ts';
import { num } from '../src/core/numbers.ts';
import { compileFloor } from '../src/core/route.ts';
import { createInitialState, type GameState, type PlacedPiece } from '../src/core/state.ts';
import { createSim, invalidateRoutes, tick, type SimState } from '../src/core/tick.ts';

function rich(coins = 1000): GameState {
  return { ...createInitialState(), coins: num(coins) };
}

/** Détour de 5 cases sur 3×3 : entrée (1,2) S → W, (0,2), (0,1), (0,0), sortie (1,0) N. */
const DETOUR: PlacedPiece[] = [
  { pieceId: 'virage', x: 1, y: 2, rotation: 1 },
  { pieceId: 'virage', x: 0, y: 2, rotation: 3 },
  { pieceId: 'rail', x: 0, y: 1, rotation: 0 },
  { pieceId: 'virage', x: 0, y: 0, rotation: 0 },
  { pieceId: 'virage', x: 1, y: 0, rotation: 2 },
];

function ownedInPlay(sim: SimState): number {
  return [...sim.balls, ...sim.liftQueue].filter((b) => b.owned).length;
}

describe('édition d’étage', () => {
  it('pose : coût déduit, pièce ajoutée', () => {
    const s = rich(100);
    const cost = pieceCost(s, 'rail');
    expect(placePiece(s, 0, 1, 1, 'rail', 2)).toBe('ok');
    expect(s.coins.eq(num(100).sub(cost))).toBe(true);
    expect(s.floors[0]?.pieces).toEqual([{ pieceId: 'rail', x: 1, y: 1, rotation: 2 }]);
  });

  it('pose refusée sans rien modifier', () => {
    const s = rich(100);
    placePiece(s, 0, 1, 1, 'rail', 0);
    const before = structuredClone({ pieces: s.floors[0]?.pieces, coins: s.coins.toString() });
    expect(placePiece(s, 0, 1, 1, 'virage', 0)).toBe('occupied');
    expect(placePiece(s, 0, 3, 0, 'rail', 0)).toBe('outOfGrid');
    expect(placePiece(s, 0, -1, 0, 'rail', 0)).toBe('outOfGrid');
    expect(placePiece(s, 1, 0, 0, 'rail', 0)).toBe('noFloor');
    expect(placePiece(s, 0, 0, 0, 'collecteur', 0)).toBe('notPlaceable');
    s.coins = pieceCost(s, 'anneau').sub(0.01);
    expect(canPlace(s, 0, 0, 0, 'anneau')).toBe('tooPoor');
    expect(placePiece(s, 0, 0, 0, 'anneau', 0)).toBe('tooPoor');
    expect(s.floors[0]?.pieces).toEqual(before.pieces);
  });

  it('pose possible avec exactement le prix', () => {
    const s = rich(0);
    s.coins = pieceCost(s, 'anneau');
    expect(placePiece(s, 0, 0, 0, 'anneau', 0)).toBe('ok');
    expect(s.coins.eq(0)).toBe(true);
  });

  it('rotation : quart de tour horaire, 3 → 0, gratuite', () => {
    const s = rich();
    placePiece(s, 0, 0, 0, 'virage', 3);
    const coins = s.coins;
    expect(rotatePiece(s, 0, 0, 0)).toBe('ok');
    expect(s.floors[0]?.pieces[0]?.rotation).toBe(0);
    expect(rotatePiece(s, 0, 0, 0)).toBe('ok');
    expect(s.floors[0]?.pieces[0]?.rotation).toBe(1);
    expect(rotatePiece(s, 0, 1, 1)).toBe('empty');
    expect(s.coins.eq(coins)).toBe(true);
  });

  it('suppression : rembourse le prix de rachat (pieceCost après suppression)', () => {
    const s = rich();
    placePiece(s, 0, 0, 0, 'rail', 0);
    placePiece(s, 0, 1, 0, 'rail', 0);
    const before = s.coins;
    expect(removePiece(s, 0, 0, 0)).toBe('ok');
    expect(s.coins.eq(before.add(pieceCost(s, 'rail')))).toBe(true);
    expect(s.floors[0]?.pieces).toHaveLength(1);
    expect(removePiece(s, 0, 0, 0)).toBe('empty');
  });

  it('supprimer puis reposer ne coûte et ne rapporte rien', () => {
    const s = rich();
    for (const p of DETOUR) placePiece(s, 0, p.x, p.y, p.pieceId, p.rotation);
    placePiece(s, 0, 2, 2, 'anneau', 0);
    const coins = s.coins;
    for (const p of [...DETOUR, { pieceId: 'anneau' as const, x: 2, y: 2, rotation: 0 as const }]) {
      expect(removePiece(s, 0, p.x, p.y)).toBe('ok');
      expect(placePiece(s, 0, p.x, p.y, p.pieceId, p.rotation)).toBe('ok');
      expect(s.coins.eq(coins)).toBe(true);
    }
    // Tout supprimer puis tout reposer : même solde.
    for (const p of DETOUR) removePiece(s, 0, p.x, p.y);
    for (const p of DETOUR) placePiece(s, 0, p.x, p.y, p.pieceId, p.rotation);
    expect(s.coins.eq(coins)).toBe(true);
  });

  it('aucune bille ne disparaît après une modification (billes en jeu = billes possédées)', () => {
    const s = rich();
    s.balls = 40;
    for (const p of DETOUR) placePiece(s, 0, p.x, p.y, p.pieceId, p.rotation);
    expect(s.floors[0] && compileFloor(s.floors[0]).complete).toBe(true);
    const sim = createSim(s);
    const run = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        tick(s, sim);
        expect(ownedInPlay(sim)).toBe(s.balls);
      }
    };
    run(200);
    // Circuit cassé : le trajet raccourcit, les billes au-delà passent dans la file.
    expect(removePiece(s, 0, 0, 1)).toBe('ok');
    invalidateRoutes(sim);
    run(200);
    expect(placePiece(s, 0, 0, 1, 'anneau', 0)).toBe('ok');
    invalidateRoutes(sim);
    run(200);
    expect(rotatePiece(s, 0, 1, 2)).toBe('ok');
    invalidateRoutes(sim);
    run(200);
  });
});
