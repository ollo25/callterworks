import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, TIMING } from '../src/data/balance.ts';
import { incomePerSecond, passageOf } from '../src/core/economy.ts';
import { catchUp } from '../src/core/offline.ts';
import { createInitialState } from '../src/core/state.ts';
import { createSim, tick } from '../src/core/tick.ts';

describe('catchUp', () => {
  it('ne change rien pour 0, un temps négatif ou non fini', () => {
    for (const seconds of [0, -5, Number.NaN, Infinity]) {
      const s = createInitialState();
      catchUp(s, seconds);
      expect(s.coins.toNumber()).toBe(0);
    }
  });

  it('crédite revenu/s × secondes', () => {
    const s = createInitialState();
    catchUp(s, 10);
    expect(s.coins.toNumber()).toBeCloseTo(incomePerSecond(s).toNumber() * 10);
  });

  it('même gain que la simulation tick par tick sur des cycles entiers', () => {
    const live = createInitialState();
    const sim = createSim();
    const cycle = passageOf(live).taskTick! + TIMING.rearmTicks;
    const cycles = 50;
    for (let i = 0; i < cycles * cycle; i++) tick(live, sim);
    const away = createInitialState();
    catchUp(away, (cycles * cycle) / TICKS_PER_SECOND);
    expect(away.coins.toNumber()).toBeCloseTo(live.coins.toNumber(), 6);
  });
});
