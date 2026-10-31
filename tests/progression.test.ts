import { describe, expect, it } from 'vitest';
import {
  LEVELS,
  REARM,
  SAVE_LIMITS,
  TICKS_PER_SECOND,
  TIMING,
  UNLOCKS,
} from '../src/data/balance.ts';
import {
  advance,
  incomePerSecond,
  isUnlocked,
  levelOfUses,
  nextUnlock,
  passageOf,
  passageScore,
  passageWeight,
  usesToNextLevel,
} from '../src/core/economy.ts';
import { canPlace, placeMechanism, removeMechanism } from '../src/core/edit.ts';
import { catchUp } from '../src/core/offline.ts';
import { num } from '../src/core/numbers.ts';
import { deserialize, serialize } from '../src/core/save.ts';
import { buy, canBuy, previewPurchase, purchaseCost } from '../src/core/shop.ts';
import { createInitialState, type GameState } from '../src/core/state.ts';
import { createSim, tick } from '../src/core/tick.ts';
import { rearmTicks } from '../src/core/timing.ts';
import { column3, floor, stateOf } from './helpers.ts';

/** Départ de la partie, mais avec `unlocks` déblocages et de l'argent. */
function fresh(coins = 0): GameState {
  const s = createInitialState();
  s.coins = num(coins);
  return s;
}

describe('déblocages', () => {
  it('au départ : domino et rampe seulement ; le levier est verrouillé', () => {
    const s = fresh(1e6);
    expect(isUnlocked(s, 'domino')).toBe(true);
    expect(isUnlocked(s, 'rampe')).toBe(true);
    for (const id of UNLOCKS.order) expect(isUnlocked(s, id)).toBe(false);
    expect(isUnlocked(s, 'fourche')).toBe(false);
    expect(canPlace(s, 0, 0, 0, 'levier')).toBe('locked');
    expect(canPlace(s, 0, 0, 0, 'fourche')).toBe('notPlaceable');
  });

  it('achats dans l’ordre levier, ballon, seau, cloche, à coût croissant', () => {
    const s = fresh(1e9);
    const costs: number[] = [];
    for (const id of UNLOCKS.order) {
      expect(nextUnlock(s)).toBe(id);
      costs.push(purchaseCost(s, { kind: 'unlock' }).toNumber());
      expect(buy(s, { kind: 'unlock' })).toBe('ok');
      expect(isUnlocked(s, id)).toBe(true);
    }
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(nextUnlock(s)).toBeNull();
    expect(canBuy(s, { kind: 'unlock' })).toBe('maxed');
    expect(isUnlocked(s, 'fourche')).toBe(false);
  });

  it('trop pauvre : refusé, rien ne change', () => {
    const s = fresh(0);
    expect(buy(s, { kind: 'unlock' })).toBe('tooPoor');
    expect(s.unlocks).toBe(0);
  });

  it('poser un mécanisme débloqué marche, verrouillé est refusé', () => {
    const s = fresh(1e6);
    s.floors[0] = floor(5, []);
    expect(placeMechanism(s, 0, 2, 4, 'seau', 0)).toBe('locked');
    s.unlocks = 3;
    expect(placeMechanism(s, 0, 2, 4, 'seau', 0)).toBe('ok');
  });
});

describe('réarmement plus rapide', () => {
  it('rearmTicks(niveau) = max(min, round(base × facteur^niveau)), entier, décroissant jusqu’au minimum', () => {
    expect(rearmTicks(0)).toBe(TIMING.rearmTicks);
    let previous = rearmTicks(0);
    for (let level = 1; level < 40; level++) {
      const t = rearmTicks(level);
      expect(Number.isInteger(t)).toBe(true);
      expect(t).toBe(Math.max(REARM.min, Math.round(TIMING.rearmTicks * REARM.factor ** level)));
      expect(t).toBeLessThanOrEqual(previous);
      previous = t;
    }
    expect(rearmTicks(40)).toBe(REARM.min);
  });

  it('achat : le niveau monte, le revenu/s augmente exactement comme l’aperçu l’annonce', () => {
    const s = fresh(1e6);
    const before = incomePerSecond(s);
    const preview = previewPurchase(s, { kind: 'rearm' });
    expect(preview.incomeBefore.eq(before)).toBe(true);
    expect(preview.incomeAfter.gt(before)).toBe(true);
    buy(s, { kind: 'rearm' });
    expect(s.rearmLevel).toBe(1);
    expect(incomePerSecond(s).eq(preview.incomeAfter)).toBe(true);
  });

  it('le tick utilise le réarmement du niveau : cycle plus court', () => {
    const s = stateOf([floor(3, column3())]);
    s.rearmLevel = 3;
    const sim = createSim();
    const chain = passageOf(s).taskTick as number;
    const cycle = chain + rearmTicks(3);
    for (let i = 0; i < 3 * cycle; i++) tick(s, sim);
    expect(sim.events.completed).toBe(3);
  });

  it('plus d’amélioration utile au minimum : maxed', () => {
    const s = fresh(1e12);
    s.rearmLevel = 40;
    expect(canBuy(s, { kind: 'rearm' })).toBe('maxed');
  });
});

describe('niveaux à l’usage', () => {
  it('niveau selon le nombre de déclenchements, seuils des données', () => {
    expect(levelOfUses(0)).toBe(0);
    expect(levelOfUses(LEVELS.thresholds[0] - 1)).toBe(0);
    expect(levelOfUses(LEVELS.thresholds[0])).toBe(1);
    expect(levelOfUses(LEVELS.thresholds[1])).toBe(2);
    expect(usesToNextLevel(LEVELS.thresholds[0] - 5)).toBe(5);
    expect(usesToNextLevel(LEVELS.thresholds[1])).toBe(Infinity);
  });

  it('chaque passage payé compte un usage par mécanisme déclenché', () => {
    const s = stateOf([floor(3, column3())]);
    const sim = createSim();
    const cycle = (passageOf(s).taskTick as number) + rearmTicks();
    for (let i = 0; i < 4 * cycle; i++) tick(s, sim);
    expect(s.floors[0]?.mechanisms.map((m) => m.uses)).toEqual([4, 4, 4]);
  });

  it('le poids du score = somme des multiplicateurs de niveau (au niveau 0 : le nombre de mécanismes)', () => {
    const s = stateOf([floor(3, column3())]);
    expect(passageWeight(s, passageOf(s))).toBe(3);
    const first = s.floors[0]!.mechanisms[0]!;
    first.uses = LEVELS.thresholds[0];
    expect(passageWeight(s, passageOf(s))).toBe(2 + LEVELS.multipliers[1]!);
    first.uses = LEVELS.thresholds[1];
    expect(passageWeight(s, passageOf(s))).toBe(2 + LEVELS.multipliers[2]!);
    expect(passageScore(s, passageOf(s)).toNumber()).toBeGreaterThan(3);
  });

  it('retirer un mécanisme perd son niveau ; le remboursement ne change pas', () => {
    const s = stateOf([floor(3, [])], 100);
    placeMechanism(s, 0, 1, 2, 'domino', 0);
    const costAfterPlace = s.coins;
    s.floors[0]!.mechanisms[0]!.uses = 50;
    removeMechanism(s, 0, 1, 2);
    expect(s.coins.gt(costAfterPlace)).toBe(true);
    placeMechanism(s, 0, 1, 2, 'domino', 0);
    expect(s.floors[0]?.mechanisms[0]?.uses).toBe(0);
    expect(s.coins.eq(costAfterPlace)).toBe(true);
  });

  it('economy.advance sur 1 h avec plusieurs montées de niveau = gain du tick à ± 0,1 %', () => {
    const seconds = 3600;
    const live = createInitialState();
    const sim = createSim();
    for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) tick(live, sim);
    const away = createInitialState();
    catchUp(away, seconds);
    const a = live.coins.toNumber();
    const b = away.coins.toNumber();
    expect(Math.abs(a - b) / a).toBeLessThan(0.001);
    // Les compteurs d'usage avancent aussi hors ligne et passent plusieurs seuils.
    expect(away.floors[0]?.mechanisms.map((m) => m.uses)).toEqual(
      live.floors[0]?.mechanisms.map((m) => m.uses),
    );
    expect(levelOfUses(away.floors[0]?.mechanisms[0]?.uses ?? 0)).toBe(LEVELS.thresholds.length);
  });

  it('advance : un passage de moins d’un cycle est crédité au prorata (comme revenu/s × durée)', () => {
    const s = fresh();
    const gain = advance(s, 1);
    expect(gain.toNumber()).toBeCloseTo(incomePerSecond(fresh()).toNumber() * 1);
    expect(s.floors[0]?.mechanisms[0]?.uses).toBe(0);
  });

  it('advance ne fait rien si la tâche n’est pas atteinte', () => {
    const s = stateOf([floor(3, [['domino', 1, 2]])]);
    expect(advance(s, 100).toNumber()).toBe(0);
    expect(s.floors[0]?.mechanisms[0]?.uses).toBe(0);
  });
});

describe('sauvegarde v5', () => {
  it('déblocages, réarmement et usage sont sauvegardés et relus', () => {
    const s = fresh(5);
    s.unlocks = 2;
    s.rearmLevel = 3;
    s.floors[0]!.mechanisms[1]!.uses = 77;
    const back = deserialize(serialize(s));
    expect(back?.unlocks).toBe(2);
    expect(back?.rearmLevel).toBe(3);
    expect(back?.floors[0]?.mechanisms.map((m) => m.uses)).toEqual([0, 77, 0]);
  });

  it('migration v4 vers v5 : usage 0 ; les types déjà posés restent posables', () => {
    const v4 = JSON.stringify({
      version: 4,
      state: {
        coins: '12',
        floors: [
          {
            size: 5,
            mechanisms: [
              { id: 'domino', x: 2, y: 4, rotation: 0, mirror: false },
              { id: 'seau', x: 2, y: 3, rotation: 0, mirror: false },
            ],
          },
        ],
      },
    });
    const out = deserialize(v4);
    expect(out?.coins.toNumber()).toBe(12);
    expect(out?.rearmLevel).toBe(0);
    expect(out?.unlocks).toBe(3);
    expect(isUnlocked(out as GameState, 'seau')).toBe(true);
    expect(out?.floors[0]?.mechanisms.every((m) => m.uses === 0)).toBe(true);
  });

  it('bornes à la lecture : niveaux et usages absurdes refusés', () => {
    const base = (patch: object, mech: object = {}) =>
      JSON.stringify({
        version: 5,
        state: {
          coins: '1',
          unlocks: 0,
          rearmLevel: 0,
          floors: [
            {
              size: 3,
              mechanisms: [
                { id: 'domino', x: 1, y: 2, rotation: 0, mirror: false, uses: 0, ...mech },
              ],
            },
          ],
          ...patch,
        },
      });
    expect(deserialize(base({}))).not.toBeNull();
    expect(deserialize(base({ unlocks: UNLOCKS.order.length + 1 }))).toBeNull();
    expect(deserialize(base({ unlocks: -1 }))).toBeNull();
    expect(deserialize(base({ rearmLevel: SAVE_LIMITS.maxRearmLevel + 1 }))).toBeNull();
    expect(deserialize(base({}, { uses: -1 }))).toBeNull();
    expect(deserialize(base({}, { uses: SAVE_LIMITS.maxUses + 1 }))).toBeNull();
    expect(deserialize(base({}, { uses: 1.5 }))).toBeNull();
  });
});

describe('borne des compteurs d’usage', () => {
  it('une très longue absence ne dépasse jamais la borne de lecture : la sauvegarde reste lisible', () => {
    const s = createInitialState();
    s.floors[0]!.mechanisms[0]!.uses = SAVE_LIMITS.maxUses - 5;
    catchUp(s, 1e12);
    for (const m of s.floors[0]!.mechanisms)
      expect(m.uses).toBeLessThanOrEqual(SAVE_LIMITS.maxUses);
    expect(s.floors[0]!.mechanisms[0]!.uses).toBe(SAVE_LIMITS.maxUses);
    expect(deserialize(serialize(s))).not.toBeNull();
  });

  it('le tick borne aussi le compteur', () => {
    const s = stateOf([floor(3, column3())]);
    s.floors[0]!.mechanisms[0]!.uses = SAVE_LIMITS.maxUses;
    const sim = createSim();
    for (let i = 0; i < 200; i++) tick(s, sim);
    expect(s.floors[0]!.mechanisms[0]!.uses).toBe(SAVE_LIMITS.maxUses);
    expect(sim.events.completed).toBeGreaterThan(0);
  });
});
