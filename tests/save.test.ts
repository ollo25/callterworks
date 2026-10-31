import { describe, expect, it } from 'vitest';
import { GRID_MAX_SIZE } from '../src/data/balance.ts';
import { num } from '../src/core/numbers.ts';
import { deserialize, SAVE_VERSION, serialize, type Migrations } from '../src/core/save.ts';
import { createInitialState } from '../src/core/state.ts';
import { floor, stateOf } from './helpers.ts';

describe('save', () => {
  it('aller-retour identique, avec un grand nombre et tous les types de mécanismes', () => {
    const s = stateOf([
      floor(5, [
        ['fourche', 2, 2, 1],
        ['porteET', 2, 0, 3],
        ['levier', 3, 2, 2, true],
      ]),
    ]);
    s.coins = num('1e50');
    const back = deserialize(serialize(s));
    expect(back).not.toBeNull();
    expect(back?.floors).toEqual(s.floors);
    expect(back?.coins.eq(s.coins)).toBe(true);
  });

  it('rejette un texte illisible, une version inconnue ou une taille de grille absurde', () => {
    expect(deserialize('pas du json')).toBeNull();
    expect(deserialize('{"version":99,"state":{}}')).toBeNull();
    expect(deserialize('{"version":0,"state":{}}')).toBeNull();
    for (const size of [0, -3, GRID_MAX_SIZE + 1, 1e9]) {
      const bad = JSON.stringify({
        version: SAVE_VERSION,
        state: { coins: '1', unlocks: 0, rearmLevel: 0, floors: [{ size, mechanisms: [] }] },
      });
      expect(deserialize(bad)).toBeNull();
    }
  });

  it('ignore à la lecture les mécanismes de type inconnu, hors grille ou en double', () => {
    const m = (id: string, x: number, y: number) => ({
      id,
      x,
      y,
      rotation: 0,
      mirror: false,
      uses: 0,
    });
    const text = JSON.stringify({
      version: SAVE_VERSION,
      state: {
        coins: '1',
        unlocks: 0,
        rearmLevel: 0,
        floors: [
          {
            size: 3,
            mechanisms: [
              m('domino', 1, 2),
              m('bille', 1, 1),
              m('domino', 3, 0),
              m('domino', -1, 0),
              m('domino', 0, 7),
              m('rampe', 1, 2),
              m('rampe', 0, 0),
            ],
          },
        ],
      },
    });
    expect(deserialize(text)?.floors[0]?.mechanisms).toEqual([m('domino', 1, 2), m('rampe', 0, 0)]);
  });

  it('migration v2 (prototype v1 : billes, ascenseur, anneau) vers un état de départ v2', () => {
    const v1 = JSON.stringify({
      version: 2,
      state: {
        coins: '12345',
        balls: 7,
        liftLevel: 3,
        ringLevel: 2,
        floors: [{ size: 4, pieces: [{ pieceId: 'rail', x: 0, y: 1, rotation: 1 }] }],
      },
    });
    const migrated = deserialize(v1);
    const start = createInitialState();
    expect(migrated).not.toBeNull();
    expect(migrated?.floors).toEqual(start.floors);
    expect(migrated?.coins.eq(start.coins)).toBe(true);
  });

  it('migration depuis la toute première version : même résultat', () => {
    const v1 = JSON.stringify({
      version: 1,
      state: { coins: '5', balls: 1, liftLevel: 1, floors: [] },
    });
    expect(deserialize(v1)?.floors).toEqual(createInitialState().floors);
  });

  it('applique les migrations en chaîne', () => {
    const migrations: Migrations = {
      1: (raw) => ({ ...(raw as object), floors: [] }),
      2: (raw) => ({ ...(raw as object), coins: '9', unlocks: 0, rearmLevel: 0 }),
    };
    const out = deserialize('{"version":1,"state":{}}', migrations, 3);
    expect(out?.coins.toNumber()).toBe(9);
    expect(deserialize('{"version":1,"state":{}}', { 2: migrations[2]! }, 3)).toBeNull();
  });
});

describe('save v4 : miroir', () => {
  it('le miroir est sauvegardé et relu', () => {
    const s = stateOf([
      floor(3, [
        ['levier', 1, 1, 2, true],
        ['levier', 0, 0],
      ]),
    ]);
    const back = deserialize(serialize(s));
    expect(back?.floors[0]?.mechanisms.map((m) => m.mirror)).toEqual([true, false]);
  });

  it('refuse un mécanisme sans miroir en version 4', () => {
    const bad = JSON.stringify({
      version: SAVE_VERSION,
      state: {
        coins: '1',
        floors: [{ size: 3, mechanisms: [{ id: 'domino', x: 0, y: 0, rotation: 0 }] }],
      },
    });
    expect(deserialize(bad)).toBeNull();
  });

  it('migration v3 vers v4 : miroir ajouté, levierG devient un levier en miroir', () => {
    const v3 = JSON.stringify({
      version: 3,
      state: {
        coins: '42',
        floors: [
          {
            size: 3,
            mechanisms: [
              { id: 'domino', x: 1, y: 2, rotation: 0 },
              { id: 'levierG', x: 1, y: 1, rotation: 1 },
              { id: 'levier', x: 0, y: 0, rotation: 2 },
            ],
          },
        ],
      },
    });
    const out = deserialize(v3);
    expect(out?.coins.toNumber()).toBe(42);
    expect(out?.floors[0]?.mechanisms).toEqual([
      { id: 'domino', x: 1, y: 2, rotation: 0, mirror: false, uses: 0 },
      { id: 'levier', x: 1, y: 1, rotation: 1, mirror: true, uses: 0 },
      { id: 'levier', x: 0, y: 0, rotation: 2, mirror: false, uses: 0 },
    ]);
  });
});
