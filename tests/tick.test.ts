import { describe, expect, it } from 'vitest';
import { TIMING } from '../src/data/balance.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';
import { passageOf, passageScore } from '../src/core/economy.ts';
import { createSim, invalidateMachine, tick, type SimState } from '../src/core/tick.ts';
import type { GameState } from '../src/core/state.ts';
import { column3, floor, stateOf } from './helpers.ts';

const D = MECHANISMS.domino.durationTicks;
const CHAIN = TIMING.triggerTicks + 3 * D + TIMING.taskFallTicks;
const CYCLE = CHAIN + TIMING.rearmTicks;

function run(state: GameState, sim: SimState, ticks: number): void {
  for (let i = 0; i < ticks; i++) tick(state, sim);
}

describe('tick', () => {
  it('crédite le score exactement au tick où la tâche est déclenchée', () => {
    const s = stateOf([floor(3, column3())]);
    const sim = createSim();
    run(s, sim, CHAIN);
    expect(s.coins.toNumber()).toBe(0);
    run(s, sim, 1);
    expect(s.coins.toNumber()).toBe(passageScore(s, passageOf(s)).toNumber());
    expect(sim.events.completed).toBe(1);
    expect(sim.events.reached).toEqual([CHAIN]);
  });

  it('publie les déclenchements avec leur tick absolu', () => {
    const s = stateOf([floor(3, column3())]);
    const sim = createSim();
    run(s, sim, CHAIN + 1);
    expect(sim.events.fired.map((e) => [e.id, e.y, e.tick])).toEqual([
      ['domino', 2, TIMING.triggerTicks],
      ['domino', 1, TIMING.triggerTicks + D],
      ['domino', 0, TIMING.triggerTicks + 2 * D],
    ]);
  });

  it('réarme puis relance : un passage tous les (chaîne + réarmement) ticks', () => {
    const s = stateOf([floor(3, column3())]);
    const sim = createSim();
    run(s, sim, 3 * CYCLE);
    expect(sim.events.completed).toBe(3);
    expect(sim.events.fired.length).toBe(9);
    // Le premier déclenchement du 2e passage tombe un cycle après celui du 1er.
    expect(sim.events.fired[3]?.tick).toBe(CYCLE + TIMING.triggerTicks);
  });

  it('un passage dont la tâche n’est pas atteinte ne rapporte rien et recommence', () => {
    const s = stateOf([floor(3, [['domino', 1, 2]])]);
    const sim = createSim();
    run(s, sim, 500);
    expect(s.coins.toNumber()).toBe(0);
    expect(sim.events.completed).toBe(0);
    expect(sim.events.fired.length).toBeGreaterThan(1);
  });

  it('invalidateMachine : la machine modifiée est recompilée et repart du déclencheur', () => {
    const s = stateOf([floor(3, [['domino', 1, 2]])]);
    const sim = createSim();
    run(s, sim, 50);
    s.floors[0]?.mechanisms.push(
      { id: 'domino', x: 1, y: 1, rotation: 0, mirror: false, uses: 0 },
      { id: 'domino', x: 1, y: 0, rotation: 0, mirror: false, uses: 0 },
    );
    invalidateMachine(sim);
    run(s, sim, CHAIN + 1);
    expect(sim.events.completed).toBe(1);
  });
});
