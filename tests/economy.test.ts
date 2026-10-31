import { describe, expect, it } from 'vitest';
import { SCORE, TICKS_PER_SECOND, TIMING } from '../src/data/balance.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';
import {
  comboFactor,
  cycleSeconds,
  floorCost,
  gridExpandCost,
  incomePerSecond,
  lengthFactor,
  mechanismCost,
  passageOf,
  passageScore,
  varietyFactor,
} from '../src/core/economy.ts';
import type { Floor } from '../src/core/state.ts';
import { createInitialState } from '../src/core/state.ts';
import { createSim, tick } from '../src/core/tick.ts';
import { column3, floor, forkAndFloor, stateOf } from './helpers.ts';

describe('score d’un passage', () => {
  it('chaîne de 3 dominos : base × longueur (variété 1, aucun combo)', () => {
    const s = stateOf([floor(3, column3())]);
    expect(passageScore(s, passageOf(s)).toNumber()).toBeCloseTo(
      SCORE.baseScore * lengthFactor(3).toNumber(),
    );
  });

  it('la variété augmente le score selon le nombre de types différents', () => {
    const same = stateOf([floor(3, column3())]);
    const mixed = stateOf([
      floor(3, [
        ['domino', 1, 2],
        ['rampe', 1, 1],
        ['domino', 1, 0],
      ]),
    ]);
    const a = passageScore(same, passageOf(same)).toNumber();
    const b = passageScore(mixed, passageOf(mixed)).toNumber();
    expect(b / a).toBeCloseTo(1 + SCORE.varietyBonus);
    expect(varietyFactor(1).toNumber()).toBe(1);
    expect(varietyFactor(4).toNumber()).toBeCloseTo(1 + 3 * SCORE.varietyBonus);
  });

  it('les combos comptent les ticks à déclenchements simultanés', () => {
    expect(comboFactor(0).toNumber()).toBe(1);
    expect(comboFactor(2).toNumber()).toBeCloseTo(1 + 2 * SCORE.comboBonus);
    const s = stateOf([forkAndFloor()]);
    const r = passageOf(s);
    const expected =
      SCORE.baseScore *
      lengthFactor(r.length).toNumber() *
      (1 + SCORE.varietyBonus * (r.kinds - 1)) *
      (1 + SCORE.comboBonus * 2);
    expect(passageScore(s, r).toNumber()).toBeCloseTo(expected);
  });

  it('chaîne cassée : score 0 et revenu 0', () => {
    const s = stateOf([floor(3, [['domino', 1, 2]])]);
    expect(passageScore(s, passageOf(s)).toNumber()).toBe(0);
    expect(incomePerSecond(s).toNumber()).toBe(0);
    expect(cycleSeconds(s)).toBeNull();
  });
});

describe('revenu/s', () => {
  it('= score ÷ ((durée de la chaîne + réarmement) / 20)', () => {
    const s = stateOf([floor(3, column3())]);
    const chain = TIMING.triggerTicks + 3 * MECHANISMS.domino.durationTicks + TIMING.taskFallTicks;
    const seconds = (chain + TIMING.rearmTicks) / TICKS_PER_SECOND;
    expect(cycleSeconds(s)).toBeCloseTo(seconds);
    expect(incomePerSecond(s).toNumber()).toBeCloseTo(
      (SCORE.baseScore * lengthFactor(3).toNumber()) / seconds,
    );
  });

  /** Revenu mesuré en jouant `cycles` cycles entiers, tick par tick. */
  function measured(floors: Floor[], cycles: number): number {
    const s = stateOf(floors);
    const sim = createSim();
    const cycle = passageOf(s).taskTick! + TIMING.rearmTicks;
    for (let i = 0; i < cycles * cycle; i++) tick(s, sim);
    return s.coins.toNumber() / ((cycles * cycle) / TICKS_PER_SECOND);
  }

  it.each([
    ['courte', () => [floor(3, column3())]],
    ['deux étages', () => [floor(3, column3()), floor(3, column3())]],
    ['fourche et porte ET', () => [forkAndFloor()]],
  ] as const)('revenu calculé = revenu mesuré par tick (%s)', (_name, make) => {
    const expected = incomePerSecond(stateOf(make())).toNumber();
    const got = measured(make(), 7);
    expect(Math.abs(got - expected) / expected).toBeLessThan(1e-9);
  });

  it('état de départ : la machine minimale rapporte', () => {
    expect(incomePerSecond(createInitialState()).toNumber()).toBeGreaterThan(0);
  });
});

describe('coûts', () => {
  it('mécanisme : base × croissance^posés', () => {
    const s = stateOf([floor(3, column3())]);
    expect(mechanismCost(s, 'domino').toNumber()).toBeCloseTo(
      MECHANISMS.domino.baseCost * 1.15 ** 3,
    );
    expect(mechanismCost(s, 'rampe').toNumber()).toBe(MECHANISMS.rampe.baseCost);
  });

  it('étage et agrandissement croissent avec les achats déjà faits', () => {
    const s = createInitialState();
    const f0 = floorCost(s).toNumber();
    const g0 = gridExpandCost(s).toNumber();
    s.floors.push({ size: 4, mechanisms: [] });
    expect(floorCost(s).toNumber()).toBeGreaterThan(f0);
    expect(gridExpandCost(s).toNumber()).toBeGreaterThan(g0);
  });
});

describe('exposant de longueur', () => {
  it('exposant 1 = ancien comportement linéaire ; > 1 récompense la longueur', () => {
    expect(lengthFactor(7, 1).toNumber()).toBe(7);
    expect(lengthFactor(4, 1.5).toNumber()).toBeCloseTo(8);
    expect(SCORE.lengthExponent).toBeGreaterThan(1);
  });

  it('allonger la chaîne rapporte plus par seconde (revenu ∝ longueur^(exposant − 1))', () => {
    const short = stateOf([floor(3, column3())]);
    const long = stateOf([floor(3, column3()), floor(3, column3())]);
    expect(incomePerSecond(long).gt(incomePerSecond(short))).toBe(true);
  });
});
