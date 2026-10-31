// npm run sim : revenu/s de quelques machines fixes (formules exactes de core/economy.ts).
// Puis deux robots (naïf, stratégie) jouent 15 minutes : revenu/s et achats clés à 1, 5, 10, 15 min.
import { TICKS_PER_SECOND, UNLOCKS } from '../data/balance.ts';
import { cycleTicks, incomeOf, passageOf, passageScore } from '../core/economy.ts';
import { formatNum } from '../core/numbers.ts';
import { formatSeconds, rearmTicks } from '../core/timing.ts';
import { createInitialState } from '../core/state.ts';
import { FIXED_MACHINES } from './machines.ts';
import { runRobot } from './run.ts';

const machines = [
  { name: 'départ', floors: createInitialState().floors },
  ...FIXED_MACHINES.map((m) => ({ name: m.name, floors: [...m.floors] })),
];

console.table(
  machines.map((m) => {
    const state = { ...createInitialState(), floors: m.floors };
    const result = passageOf(state);
    const cycle = cycleTicks(result, rearmTicks(state.rearmLevel));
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

// ---------- Robots : naïf (action la moins chère) et stratégie (meilleur gain par coût) ----------
const started = performance.now();
const runs = [runRobot('naif'), runRobot('strategie')];
const names: Record<string, string> = { naif: 'naïf', strategie: 'stratégie' };

console.table(
  runs.flatMap((run) =>
    run.snapshots.map((s) => ({
      robot: names[run.robot],
      minute: s.minute,
      'revenu/s': formatNum(s.income),
      déblocages: `${s.unlocks}/${UNLOCKS.order.length}`,
      réarmement: `niv. ${s.rearmLevel} (${formatSeconds(s.rearmTicks)} s)`,
      étages: s.floors,
      grille: `${s.gridSize}×${s.gridSize}`,
      mécanismes: s.mechanisms,
      achats: s.purchases,
      'dernier achat': s.last,
    })),
  ),
);

const mmss = (seconds: number | null): string => {
  if (seconds === null) return 'jamais';
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
console.table(
  runs.map((run) => ({
    robot: names[run.robot],
    'premier achat': mmss(run.firstPurchase),
    'plus longue attente': `${mmss(run.longestGap.start)} → ${mmss(run.longestGap.end)} (${mmss(run.longestGap.end - run.longestGap.start)})`,
    déblocages: run.unlockTimes.length > 0 ? run.unlockTimes.map(mmss).join(', ') : 'aucun',
    'premier laiton': mmss(run.firstBrass),
    'premier or': mmss(run.firstGold),
  })),
);

const at15 = (id: string): number => {
  const snap = runs.find((r) => r.robot === id)?.snapshots.at(-1);
  return snap === undefined ? 0 : snap.income.toNumber();
};
const ratio = at15('naif') > 0 ? at15('strategie') / at15('naif') : Infinity;
console.log(
  `Rapport stratégie / naïf à 15 min : ${ratio.toFixed(2)} (calcul : ${(performance.now() - started).toFixed(0)} ms)`,
);
