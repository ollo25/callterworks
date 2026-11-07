// Simulateur sans affichage : tourne sous Node (npm run sim), n'importe jamais render/ ni ui/.
// Joue chaque stratégie sur les mêmes poupées (même graine) avec le core du jeu, puis vérifie le critère.
import { contentOdds, drawDoll, trapFine } from '../core/doll.ts';
import { MAX_LAYER, NOTES, SIM, SIM_DEMO, SIM_PROGRESS } from '../data/balance.ts';
import { checkCriteria } from './criteria.ts';
import {
  checkProgressCriteria,
  infoLines,
  runPaintVariants,
  runSuite,
  seriesLines,
} from './progressCriteria.ts';
import {
  minutesPerTreasure,
  perMinute,
  runStrategy,
  secondsPerDoll,
  type RunReport,
} from './run.ts';
import { findDemoSeeds, optimalTable, STRATEGIES, thresholdFactor } from './strategies.ts';

const options = { seed: SIM.seed, dolls: SIM.dolls, decisionSeconds: SIM.decisionSeconds };

const reports: Record<string, RunReport> = {};
for (const [name, strategy] of Object.entries(STRATEGIES)) {
  reports[name] = runStrategy(strategy, options);
}

const pct = (x: number): string => `${(x * 100).toFixed(1)}`;

console.log(
  `Simulateur : ${options.dolls} poupées par stratégie, graine ${options.seed}, décision ${options.decisionSeconds} s.`,
);
console.log('');

const layerHeaders = Array.from({ length: MAX_LAYER - 1 }, (_, i) => `C${i + 2}%`.padStart(6));
console.log(
  [
    'stratégie'.padEnd(10),
    'pièces/poupée'.padStart(14),
    'écart-type'.padStart(10),
    'pièces/min'.padStart(11),
    '0 pièce%'.padStart(9),
    ...layerHeaders,
    'trésors'.padStart(8),
    'pièges/poup'.padStart(12),
    'min/trésor'.padStart(11),
    's/poupée'.padStart(9),
    'file pleine%'.padStart(13),
    'attente%'.padStart(9),
  ].join(' '),
);
for (const [name, r] of Object.entries(reports)) {
  const layers = r.reach.slice(1).map((n) => pct(n / r.dolls).padStart(6));
  console.log(
    [
      name.padEnd(10),
      r.mean.toFixed(2).padStart(14),
      r.std.toFixed(2).padStart(10),
      perMinute(r).toFixed(1).padStart(11),
      pct(r.zero / r.dolls).padStart(9),
      ...layers,
      String(r.treasures).padStart(8),
      (r.traps / r.dolls).toFixed(3).padStart(12),
      (r.treasures === 0 ? '—' : minutesPerTreasure(r).toFixed(1)).padStart(11),
      secondsPerDoll(r).toFixed(2).padStart(9),
      pct(r.fullTicks / r.ticks).padStart(13),
      pct(r.waitTicks / r.ticks).padStart(9),
    ].join(' '),
  );
  if (!r.chainTotal.eq(r.money)) {
    console.log(
      `  ANOMALIE : gains des chaînes ${r.chainTotal.toString()} ≠ argent ${r.money.toString()}`,
    );
  }
}

const table = optimalTable();
console.log('');
console.log('Politique optimale (V = vendre, O = ouvrir ; écart = (ouvrir − prix) / prix) :');
console.log(
  ['couche'.padEnd(7), 'seuil f'.padStart(8), ...NOTES.map((n) => n.name.padStart(16))].join(' '),
);
for (const row of table) {
  const first = row[0]!;
  const cells = row.map((e) =>
    `${e.open ? 'O' : 'V'} prix ${e.price.toString()} ${e.gap >= 0 ? '+' : ''}${(e.gap * 100).toFixed(0)}%`.padStart(
      16,
    ),
  );
  console.log(
    [`${first.layer}`.padEnd(7), thresholdFactor(first).toFixed(2).padStart(8), ...cells].join(' '),
  );
}

console.log(
  `Piège (pris sur le vide) : ${Array.from({ length: MAX_LAYER }, (_, i) => i + 1)
    .filter((layer) => contentOdds(layer).trap > 0)
    .map(
      (layer) =>
        `couche ${layer} : ${(contentOdds(layer).trap * 100).toFixed(0)} % reprend ${trapFine(layer).toString()}`,
    )
    .join(' ; ')}. La valeur d'ouverture du tableau ci-dessus en tient compte.`,
);

console.log('');
const demo = findDemoSeeds(drawDoll, SIM_DEMO.count, SIM_DEMO.searchLimit);
console.log(
  `Graines de démonstration (poupée n° 0 jouée par optimale : descente jusqu'au cœur et trésor) : ${demo.join(', ') || 'aucune trouvée'}`,
);

console.log('');
console.log('Critère « aucune stratégie unique ne domine » :');
let failures = 0;
for (const c of checkCriteria(reports, table)) {
  if (!c.ok) failures++;
  console.log(`${c.ok ? 'OK    ' : 'ÉCHEC '} ${c.id}. ${c.title}`);
  console.log(`         ${c.detail}`);
}
console.log(
  failures === 0
    ? 'P0. Boucle de base : 7 / 7 OK (avec le piège).'
    : `P0. Boucle de base : ${7 - failures} / 7 OK, ${failures} ÉCHEC.`,
);

// Mode progression : 15 minutes, 20 graines, quatre profils de joueur (fiche progression-15-min.md §6).
console.log('');
console.log(
  `Mode progression : ${SIM_PROGRESS.minutes} min de jeu, ${SIM_PROGRESS.seeds} graines (de ${options.seed} à ${options.seed + SIM_PROGRESS.seeds - 1}).`,
);
const suite = runSuite(options.seed);
const variants = runPaintVariants(options.seed);
for (const series of Object.values(suite)) {
  for (const line of seriesLines(series)) console.log(line);
}
console.log('');
console.log('Pour information (sans seuil) :');
for (const line of infoLines(suite)) console.log(`  ${line}`);
console.log('');
console.log('Critères de progression :');
let progressFailures = 0;
for (const c of checkProgressCriteria(suite, variants)) {
  if (c.ok === false) progressFailures++;
  console.log(`${c.ok === null ? 'N/A   ' : c.ok ? 'OK    ' : 'ÉCHEC '} ${c.id}. ${c.title}`);
  console.log(`         ${c.detail}`);
}
console.log(
  progressFailures === 0
    ? 'Progression : aucun ÉCHEC parmi les critères évalués.'
    : `Progression : ${progressFailures} ÉCHEC.`,
);
