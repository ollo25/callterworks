import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../src/data/balance.ts';
import { incomePerSecond } from '../src/core/economy.ts';
import { catchUp } from '../src/core/offline.ts';
import { createInitialState, type GameState } from '../src/core/state.ts';
import { createSim, tick } from '../src/core/tick.ts';
import { LAYOUTS } from '../src/sim/layouts.ts';

/** Départ avec la première disposition posée et 20 billes, sans ascenseur ni anneau limitant d'emblée. */
function filledState(): GameState {
  const state = createInitialState();
  const layout = LAYOUTS[0];
  if (layout === undefined || state.floors[0] === undefined) throw new Error('layout');
  state.floors[0].pieces = [...layout.pieces];
  state.balls = 20;
  return state;
}

describe('catchUp', () => {
  it('ne change rien pour 0, un temps négatif ou NaN', () => {
    for (const seconds of [0, -5, NaN, Infinity]) {
      const state = filledState();
      const before = state.coins.toString();
      catchUp(state, seconds);
      expect(state.coins.toString()).toBe(before);
    }
  });

  it('ajoute revenu/s × secondes', () => {
    const state = filledState();
    const expected = state.coins.add(incomePerSecond(state).mul(600));
    catchUp(state, 600);
    expect(state.coins.eq(expected)).toBe(true);
    expect(state.coins.gt(createInitialState().coins)).toBe(true);
  });

  it('équivaut à 600 s de ticks, à 5 % près (régime établi)', () => {
    const warm = filledState();
    const sim = createSim(warm);
    for (let i = 0; i < 60 * TICKS_PER_SECOND; i++) tick(warm, sim);

    const start = warm.coins;
    for (let i = 0; i < 600 * TICKS_PER_SECOND; i++) tick(warm, sim);
    const gainTicks = warm.coins.sub(start).toNumber();

    const caught = filledState();
    const before = caught.coins;
    catchUp(caught, 600);
    const gainCatchUp = caught.coins.sub(before).toNumber();

    console.info(`catchUp(600) = ${gainCatchUp}, ticks = ${gainTicks}`);
    expect(gainTicks).toBeGreaterThan(0);
    expect(Math.abs(gainCatchUp - gainTicks) / gainTicks).toBeLessThan(0.05);
  });
});
