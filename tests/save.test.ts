import { describe, expect, it } from 'vitest';
import { num } from '../src/core/numbers.ts';
import {
  deserialize,
  MIGRATIONS,
  SAVE_VERSION,
  serialize,
  type Migrations,
} from '../src/core/save.ts';
import { createInitialState, type GameState } from '../src/core/state.ts';

function sample(): GameState {
  const s = createInitialState();
  s.coins = num('1e50');
  s.balls = 7;
  s.liftLevel = 3;
  s.ringLevel = 2;
  s.floors[0]?.pieces.push(
    { pieceId: 'rail', x: 0, y: 1, rotation: 1 },
    { pieceId: 'virage', x: 2, y: 2, rotation: 3 },
  );
  return s;
}

describe('save', () => {
  it('aller-retour identique', () => {
    const s = sample();
    const back = deserialize(serialize(s));
    expect(back).not.toBeNull();
    if (!back) return;
    expect(back.coins.eq(s.coins)).toBe(true);
    expect({ ...back, coins: null }).toEqual({ ...s, coins: null });
  });

  it('migration factice v1 → v2 appliquée', () => {
    const migrations: Migrations = {
      ...MIGRATIONS,
      [SAVE_VERSION]: (raw) => ({ ...(raw as Record<string, unknown>), balls: 42 }),
    };
    const back = deserialize(serialize(sample()), migrations, SAVE_VERSION + 1);
    expect(back?.balls).toBe(42);
    // La version finale est la cible : une sauvegarde v2 est refusée par un jeu v1.
    const v2 = JSON.stringify({ version: SAVE_VERSION + 1, state: {} });
    expect(deserialize(v2)).toBeNull();
  });

  it('sauvegarde v1 (avant l’étape 10) : ringLevel = 0', () => {
    const v1 = JSON.parse(serialize(sample())).state as Record<string, unknown>;
    delete v1.ringLevel;
    const back = deserialize(JSON.stringify({ version: 1, state: v1 }));
    expect(back?.ringLevel).toBe(0);
    expect(back?.balls).toBe(7);
  });

  it('JSON invalide ou version inconnue → null', () => {
    expect(deserialize('{pas du json')).toBeNull();
    const state = JSON.parse(serialize(sample())).state;
    expect(deserialize(JSON.stringify({ version: 99, state }))).toBeNull();
    expect(deserialize(JSON.stringify({ version: 0, state }))).toBeNull();
  });
});
