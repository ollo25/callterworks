// npm run sim : revenu/s de quelques machines fixes (formules exactes de core/economy.ts).
// Le robot qui joue une partie complète viendra à l'étape 24.
import { TICKS_PER_SECOND } from '../data/balance.ts';
import { cycleTicks, incomeOf, passageOf, passageScore } from '../core/economy.ts';
import { formatNum } from '../core/numbers.ts';
import { createInitialState } from '../core/state.ts';
import { FIXED_MACHINES } from './machines.ts';

const machines = [
  { name: 'départ', floors: createInitialState().floors },
  ...FIXED_MACHINES.map((m) => ({ name: m.name, floors: [...m.floors] })),
];

console.table(
  machines.map((m) => {
    const state = { ...createInitialState(), floors: m.floors };
    const result = passageOf(state);
    const cycle = cycleTicks(result);
    return {
      machine: m.name,
      mécanismes: result.length,
      types: result.kinds,
      combos: result.comboTicks,
      'chaîne (s)': result.taskTick === null ? 'non atteinte' : result.taskTick / TICKS_PER_SECOND,
      'cycle (s)': cycle === null ? '—' : cycle / TICKS_PER_SECOND,
      score: formatNum(passageScore(state, result)),
      'revenu/s': formatNum(incomeOf(state, result)),
    };
  }),
);
