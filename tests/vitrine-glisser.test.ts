// Étape 9b : glisser une Superbe sur une case de la vitrine (nœud V1), et le motif du dernier rangement refusé.
import { describe, expect, it } from 'vitest';
import { vitrineCaseAt } from '../src/core/bench.ts';
import {
  createGame,
  dropGrab,
  grabPlaced,
  moveGrab,
  store,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { NOTES } from '../src/data/balance.ts';
import { VITRINE_ID } from '../src/data/tree.ts';
import { FELT, VITRINE_CASES, VITRINE_LOOK } from '../src/data/workbench.ts';
import { clearBench, putAtSocle } from './helpers.ts';

const SUPERBE = NOTES.length;
const slot = (layer: number, note: number): Slot => ({
  index: 1,
  doll: { layer, note, content: { kind: 'empty' } },
});

function bench(owned: string[] = [VITRINE_ID]): Game {
  const game = createGame(1, { owned });
  clearBench(game);
  game.belt.length = 0;
  game.lastDepartTick = 1e9;
  return game;
}

describe('cases de la vitrine : géométrie', () => {
  it('cinq cases hors du feutre, ni superposées ni sur le feutre', () => {
    expect(VITRINE_CASES).toHaveLength(5);
    for (const c of VITRINE_CASES) {
      expect(c.x - VITRINE_LOOK.radius).toBeGreaterThan(FELT.xMax);
    }
    for (let i = 1; i < VITRINE_CASES.length; i++) {
      const gap = Math.abs(VITRINE_CASES[i]!.z - VITRINE_CASES[i - 1]!.z);
      expect(gap).toBeGreaterThan(VITRINE_LOOK.radius * 2);
    }
  });

  it('vitrineCaseAt trouve la case sous un point, -1 ailleurs', () => {
    const c = VITRINE_CASES[2]!;
    expect(vitrineCaseAt({ x: c.x, z: c.z })).toBe(2);
    expect(vitrineCaseAt({ x: c.x + VITRINE_LOOK.radius * 0.9, z: c.z })).toBe(2);
    expect(vitrineCaseAt({ x: 0, z: 0 })).toBe(-1);
  });
});

describe('glisser une Superbe sur une case', () => {
  it('lâchée sur une case : rangée dans la case de sa couche, même si on a visé une autre case', () => {
    const game = bench();
    const p = putAtSocle(game, slot(3, SUPERBE));
    expect(grabPlaced(game, p.id)).toBe(true);
    const c = VITRINE_CASES[0]!; // on vise la case 1, la Superbe est de la couche 3
    moveGrab(game, c.x, c.z);
    expect(game.grab?.outside).toBe(false); // une case n'est pas « hors de l'établi »
    expect(dropGrab(game)).toBe(true);
    expect(game.vitrine).toEqual([false, false, true, false, false]);
    expect(game.table).toHaveLength(0);
  });

  it('pas une Superbe : la poupée revient d’où elle vient, avec la raison', () => {
    const game = bench();
    const p = putAtSocle(game, slot(2, SUPERBE - 1));
    const from = { x: p.x, z: p.z };
    grabPlaced(game, p.id);
    const c = VITRINE_CASES[1]!;
    moveGrab(game, c.x, c.z);
    expect(dropGrab(game)).toBe(false);
    expect(game.table).toHaveLength(1);
    expect({ x: game.table[0]!.x, z: game.table[0]!.z }).toEqual(from);
    expect(game.vitrine.some(Boolean)).toBe(false);
    expect(game.lastStoreRefusal?.reason).toBe('notSuperbe');
  });

  it('case déjà pleine : refus « caseFull » ; sans V1, une case ne ramène pas (hors de l’établi)', () => {
    const game = bench();
    const first = putAtSocle(game, slot(2, SUPERBE));
    expect(store(game)).toBe(true);
    expect(game.table).not.toContain(first);
    const second = putAtSocle(game, slot(2, SUPERBE));
    grabPlaced(game, second.id);
    const c = VITRINE_CASES[1]!;
    moveGrab(game, c.x, c.z);
    expect(dropGrab(game)).toBe(false);
    expect(game.lastStoreRefusal?.reason).toBe('caseFull');

    const without = bench([]);
    const q = putAtSocle(without, slot(2, SUPERBE));
    grabPlaced(without, q.id);
    moveGrab(without, c.x, c.z);
    expect(without.grab?.outside).toBe(true);
    expect(dropGrab(without)).toBe(false);
    expect(without.vitrine.some(Boolean)).toBe(false);
    expect(without.lastStoreRefusal).toBeNull();
  });

  it('la Grande lâchée sur une case : refus « grande », elle revient et la vitrine reste vide', () => {
    const game = bench();
    const p = putAtSocle(game, {
      index: 1,
      doll: { layer: 3, note: SUPERBE, content: { kind: 'empty' } },
      scale: num(25),
      outerPrice: num(650),
    });
    const from = { x: p.x, z: p.z };
    expect(grabPlaced(game, p.id)).toBe(true);
    const c = VITRINE_CASES[2]!;
    moveGrab(game, c.x, c.z);
    expect(game.grab?.outside).toBe(false);
    expect(dropGrab(game)).toBe(false);
    expect(game.vitrine.some(Boolean)).toBe(false);
    expect(game.table).toHaveLength(1);
    expect({ x: game.table[0]!.x, z: game.table[0]!.z }).toEqual(from);
    expect(game.lastStoreRefusal?.reason).toBe('grande');
  });

  it('la case visée est celle sous le pointeur au sol, pas celle du plan de saisie plus haut', () => {
    const game = bench();
    const p = putAtSocle(game, slot(3, SUPERBE));
    grabPlaced(game, p.id);
    const c = VITRINE_CASES[2]!;
    // Le plan de saisie (plus haut) tombe à côté de toute case ; le rayon coupe le sol sur la case 3.
    moveGrab(game, c.x - 1.2, c.z + 1.2, { x: c.x, z: c.z });
    expect(game.grab?.outside).toBe(false);
    expect(dropGrab(game)).toBe(true);
    expect(game.vitrine).toEqual([false, false, true, false, false]);
  });

  it('un point du plan de saisie sur une case ne suffit pas : c’est le point au sol qui compte', () => {
    const game = bench();
    const p = putAtSocle(game, slot(3, SUPERBE));
    grabPlaced(game, p.id);
    const c = VITRINE_CASES[2]!;
    moveGrab(game, c.x, c.z, { x: 0, z: 0 });
    expect(game.grab?.outside).toBe(true);
    expect(dropGrab(game)).toBe(false);
    expect(game.vitrine.some(Boolean)).toBe(false);
    expect(game.lastStoreRefusal).toBeNull();
  });

  it('la touche E refusée garde aussi la raison (mais pas « sans cible » ni « sans V1 »)', () => {
    const game = bench();
    store(game);
    expect(game.lastStoreRefusal).toBeNull();
    putAtSocle(game, slot(2, SUPERBE - 1));
    store(game);
    expect(game.lastStoreRefusal?.reason).toBe('notSuperbe');
  });
});
