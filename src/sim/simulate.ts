// npm run sim : joue une partie idle de 30 min et affiche les paliers, puis l'écart aux cibles de docs/concept.md.
import { incomePerSecond } from '../core/economy.ts';
import { formatNum } from '../core/numbers.ts';
import { MILESTONE_LABELS, runSimulation, type MilestoneId } from './run.ts';

/** Cibles de docs/concept.md, « Première heure », en secondes. */
const TARGETS: Partial<Record<MilestoneId, number>> = {
  secondBall: 30,
  firstRing: 90,
  liftSaturated: 300,
  firstSplitter: 480,
};

function mmss(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const start = performance.now();
const result = runSimulation({ maxMinutes: 30 });
const elapsed = performance.now() - start;

console.table(
  result.milestones.map((m) => ({
    palier: MILESTONE_LABELS[m.id],
    temps: mmss(m.time),
    'revenu/s': formatNum(m.income),
    limite: m.limit,
  })),
);

console.table(
  (Object.keys(TARGETS) as MilestoneId[]).map((id) => {
    const target = TARGETS[id]!;
    const m = result.milestones.find((x) => x.id === id);
    return {
      palier: MILESTONE_LABELS[id],
      cible: mmss(target),
      obtenu: m ? mmss(m.time) : 'non atteint',
      écart: m
        ? `${m.time >= target ? '+' : ''}${Math.round(((m.time - target) / target) * 100)} %`
        : '—',
    };
  }),
);

console.log(
  'ascenseur saturé : une bille de plus ne rapporterait rien (débit des billes ≥ ascenseur, égalité comprise).',
);

const final = result.finalState;
const stalled =
  result.stalledAt === null
    ? ''
    : ` Robot bloqué à ${mmss(result.stalledAt)} : plus aucun achat ne rapporte.`;
console.log(
  `Fin ${mmss(result.endTime)} : ${result.purchases.length} achats, ${final.balls} billes, ascenseur niveau ${final.liftLevel}, revenu ${formatNum(incomePerSecond(final))}/s.${stalled} Calcul : ${elapsed.toFixed(0)} ms.`,
);
