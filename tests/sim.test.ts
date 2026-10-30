import { describe, expect, it } from 'vitest';
import { incomeOf, passageOf } from '../src/core/economy.ts';
import { createInitialState } from '../src/core/state.ts';
import { FIXED_MACHINES } from '../src/sim/machines.ts';

describe('machines fixes du simulateur', () => {
  it.each(FIXED_MACHINES)('$name atteint la tâche et rapporte', (m) => {
    const state = { ...createInitialState(), floors: [...m.floors] };
    const result = passageOf(state);
    expect(result.reached).toBe(true);
    expect(incomeOf(state, result).toNumber()).toBeGreaterThan(0);
  });

  it('la machine avec fourche et porte ET a 10 mécanismes, 5 types et des combos', () => {
    const m = FIXED_MACHINES.find((x) => x.name.startsWith('fourche'))!;
    const result = passageOf({ ...createInitialState(), floors: [...m.floors] });
    expect(result.length).toBe(10);
    expect(result.kinds).toBe(5);
    expect(result.comboTicks).toBeGreaterThan(0);
  });

  it('la machine six mécanismes a les 6 types posables', () => {
    const m = FIXED_MACHINES.find((x) => x.name.startsWith('six'))!;
    const result = passageOf({ ...createInitialState(), floors: [...m.floors] });
    expect(result.reached).toBe(true);
    expect(result.kinds).toBe(6);
  });
});
