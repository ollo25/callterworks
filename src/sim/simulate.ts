// Simulateur sans affichage : tourne sous Node (npm run sim), n'importe jamais render/ ni ui/.
// Joue chaque stratégie sur les mêmes poupées (même graine) avec le core du jeu, puis vérifie le critère.
// Option : `npm run sim -- --only P1,P2` ne lance et n'imprime que les critères dont l'identifiant commence par l'un de ces
// mots (sans tenir compte de la casse ni de l'apostrophe) ; `P0` désigne la boucle de base (critères 1 à 7), `M1` les M1a à M1d.
import { contentOdds, drawDoll, trapFine } from '../core/doll.ts';
import { MAX_LAYER, NOTES, SIM, SIM_DEMO, SIM_PROGRESS } from '../data/balance.ts';
import { checkCriteria } from './criteria.ts';
import { checkEtape9, measureMalusCosts, runForks } from './etape9Criteria.ts';
import {
  arrivalLines,
  BRANCH_SERIES,
  branchLabel,
  checkProgressCriteria,
  impressionLines,
  M1_BELLES,
  M1_LENT,
  M1_MARTELER,
  M1_REFLECHIE,
  m1Lines,
  runPaintVariants,
  runSuite,
  runKeep,
  runTwoHands,
  seriesLines,
} from './progressCriteria.ts';
import {
  minutesPerTreasure,
  perMinute,
  runStrategy,
  secondsPerDoll,
  type RunReport,
} from './run.ts';
import { findDemoSeeds, optimalTable, STRATEGIES, thresholdRange } from './strategies.ts';

// Node fournit `process` ; le projet n'a pas les types de Node, on déclare seulement ce qu'on lit.
declare const process: { readonly argv: readonly string[] };

const options = { seed: SIM.seed, dolls: SIM.dolls, decisionSeconds: SIM.decisionSeconds };

/** Mots de `--only` (minuscules, sans apostrophe), ou null si l'option est absente. */
function parseOnly(argv: readonly string[]): string[] | null {
  const at = argv.indexOf('--only');
  const inline = argv.find((a) => a.startsWith('--only='));
  const raw = at >= 0 ? argv[at + 1] : inline?.slice('--only='.length);
  if (raw === undefined || raw === '') return null;
  return raw.split(',').map((word) => word.trim().toLowerCase().replace(/['’]/g, ''));
}
const only = parseOnly(process.argv.slice(2));
const wanted = (id: string): boolean =>
  only === null || only.some((word) => id.toLowerCase().replace(/['’]/g, '').startsWith(word));

const pct = (x: number): string => `${(x * 100).toFixed(1)}`;

const wantBase = wanted('P0') || wanted('M2');
const reports: Record<string, RunReport> = {};
if (wantBase) {
  for (const [name, strategy] of Object.entries(STRATEGIES)) {
    reports[name] = runStrategy(strategy, options);
  }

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
      'étab. vide%'.padStart(11),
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
        pct(r.waitTicks / r.ticks).padStart(11),
      ].join(' '),
    );
    if (!r.chainTotal.eq(r.money)) {
      console.log(
        `  ANOMALIE : gains des chaînes ${r.chainTotal.toString()} ≠ argent ${r.money.toString()}`,
      );
    }
  }

  const table = optimalTable();
  /** Seuil f d'une couche : la valeur d'ouverture varie avec la note (piège = prix), on imprime la plage. */
  const thresholdText = (row: (typeof table)[number]): string => {
    const { min, max } = thresholdRange(row);
    return min.toFixed(2) === max.toFixed(2)
      ? min.toFixed(2)
      : `${min.toFixed(2)}–${max.toFixed(2)}`;
  };
  console.log('');
  console.log('Politique optimale (V = vendre, O = ouvrir ; écart = (ouvrir − prix) / prix) :');
  console.log(
    ['couche'.padEnd(7), 'seuil f'.padStart(11), ...NOTES.map((n) => n.name.padStart(16))].join(
      ' ',
    ),
  );
  for (const row of table) {
    const first = row[0]!;
    const cells = row.map((e) =>
      `${e.open ? 'O' : 'V'} prix ${e.price.toString()} ${e.gap >= 0 ? '+' : ''}${(e.gap * 100).toFixed(0)}%`.padStart(
        16,
      ),
    );
    console.log([`${first.layer}`.padEnd(7), thresholdText(row).padStart(11), ...cells].join(' '));
  }

  console.log(
    `Piège (pris sur le vide) : ${Array.from({ length: MAX_LAYER }, (_, i) => i + 1)
      .filter((layer) => contentOdds(layer).trap > 0)
      .map(
        (layer) =>
          `couche ${layer} : ${(contentOdds(layer).trap * 100).toFixed(0)} % reprend ${NOTES.map((_, k) => trapFine(layer, k + 1).toString()).join(' / ')} (Abîmée à Superbe)`,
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
}

// Mode progression : durée et graines de SIM_PROGRESS, profils de joueur, arbre (fiche arbre-de-competences.md §10).
const wantProgress =
  only === null ||
  [
    'm1',
    'm2',
    'p1',
    'p2',
    'ch',
    'p3',
    'a0',
    'a1',
    'h1',
    'd',
    'k1',
    'k2',
    's1',
    'g1',
    'contr',
    'p7',
    'p6',
    'p8',
    's2',
    'ma1',
    'v1',
    'l2',
    'k3',
  ].some(wanted);
if (wantProgress) {
  console.log('');
  console.log(
    `Mode progression : ${SIM_PROGRESS.minutes} min de jeu, ${SIM_PROGRESS.seeds} graines (de ${options.seed} à ${options.seed + SIM_PROGRESS.seeds - 1}).`,
  );
  // Les séries de M1 (100 graines) et celles de « branche d'abord » ne se lancent que si on les demande.
  const wantM1 = wanted('M1');
  const labels = [
    'pose',
    'lent',
    'presse',
    'humain',
    'marteleur',
    'marteleur sans deux mains',
    'marteleur déplace',
    ...(wantM1 ? [M1_REFLECHIE, M1_MARTELER, M1_LENT, M1_BELLES] : []),
    ...(only === null ? BRANCH_SERIES.map(branchLabel) : []),
  ];
  const suite = runSuite(options.seed, labels);
  const variants = wanted('P7') ? runPaintVariants(options.seed) : undefined;
  const hands = wanted('D2') ? runTwoHands(options.seed) : undefined;
  const keeps = ['K1', 'K2', 'K3'].some(wanted) ? runKeep(options.seed) : undefined;
  const forks = ['Ch2', 'P6'].some(wanted) ? runForks(options.seed) : undefined;
  const malusCosts = wanted('MA1') ? measureMalusCosts(options.seed) : undefined;
  if (only === null) {
    for (const series of Object.values(suite)) {
      for (const line of seriesLines(series)) console.log(line);
    }
    console.log('');
    console.log(
      `M1 : réfléchie, marteler, lent sur ${SIM_PROGRESS.m1Seeds} graines (de ${options.seed} à ${options.seed + SIM_PROGRESS.m1Seeds - 1}), ${SIM_PROGRESS.minutes} min :`,
    );
    for (const line of m1Lines(suite)) console.log(line);
    console.log('');
    console.log('Pour information (sans seuil) :');
    for (const line of impressionLines(suite)) console.log(`  ${line}`);
    console.log('');
    console.log("Règle d'arrivée (A0, sans seuil) :");
    for (const line of arrivalLines(suite)) console.log(`  ${line}`);
  }
  console.log('');
  console.log('Critères de progression :');
  let progressFailures = 0;
  for (const c of [
    ...checkProgressCriteria(suite, variants, wantBase ? reports : undefined, hands, keeps),
    ...checkEtape9(suite, forks, keeps?.with, malusCosts),
  ]) {
    if (!wanted(c.id)) continue;
    if (c.ok === false) progressFailures++;
    console.log(`${c.ok === null ? 'N/A   ' : c.ok ? 'OK    ' : 'ÉCHEC '} ${c.id}. ${c.title}`);
    console.log(`         ${c.detail}`);
  }
  console.log(
    progressFailures === 0
      ? 'Progression : aucun ÉCHEC parmi les critères évalués.'
      : `Progression : ${progressFailures} ÉCHEC.`,
  );
}
