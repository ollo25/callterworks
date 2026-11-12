// Critères « aucune stratégie unique ne domine » (fiche §6.4) : 7 conditions, chacune OK / ÉCHEC avec ses chiffres.
import { DELIVERY, MAX_LAYER, SIM_CRITERIA } from '../data/balance.ts';
import { minutesPerTreasure, perMinute, type RunReport } from './run.ts';
import { fixedNames, layerSensitiveNotes, noteOnlyNames, type OptimalEntry } from './strategies.ts';

export interface CriterionResult {
  readonly id: number;
  readonly title: string;
  readonly ok: boolean;
  readonly detail: string;
}

function get(reports: Record<string, RunReport>, name: string): RunReport {
  const r = reports[name];
  if (r === undefined) throw new Error(`Stratégie absente du rapport : ${name}`);
  return r;
}

function fmt(x: number, digits = 2): string {
  return x.toFixed(digits);
}

function best(
  reports: Record<string, RunReport>,
  names: string[],
  score: (r: RunReport) => number,
): { name: string; report: RunReport } {
  const list = names.map((name) => ({ name, report: get(reports, name) }));
  return list.reduce((a, b) => (score(b.report) > score(a.report) ? b : a));
}

export function checkCriteria(
  reports: Record<string, RunReport>,
  table: OptimalEntry[][],
): CriterionResult[] {
  const optimal = get(reports, 'optimale');
  const results: CriterionResult[] = [];

  // 1. Lire sert : la meilleure stratégie fixe reste loin sous l'optimale.
  const fixedDoll = best(reports, fixedNames(), (r) => r.mean);
  const fixedMin = best(reports, fixedNames(), perMinute);
  const ratioDoll = fixedDoll.report.mean / optimal.mean;
  const ratioMin = perMinute(fixedMin.report) / perMinute(optimal);
  results.push({
    id: 1,
    title: `Lire sert : meilleure fixe ≤ ${SIM_CRITERIA.fixedOverOptimalMax} × optimale (par poupée ET par minute)`,
    ok:
      ratioDoll <= SIM_CRITERIA.fixedOverOptimalMax && ratioMin <= SIM_CRITERIA.fixedOverOptimalMax,
    detail: `par poupée : ${fixedDoll.name} ${fmt(fixedDoll.report.mean)} / optimale ${fmt(optimal.mean)} = ${fmt(ratioDoll)} ; par minute : ${fixedMin.name} ${fmt(perMinute(fixedMin.report), 1)} / optimale ${fmt(perMinute(optimal), 1)} = ${fmt(ratioMin)}`,
  });

  // 2. À chaque couche, au moins une note vendue et une ouverte.
  const mixed: string[] = [];
  const notMixed: string[] = [];
  for (let layer = 1; layer <= MAX_LAYER; layer++) {
    const row = table[layer - 1]!;
    const opens = row.filter((e) => e.open).length;
    const label = `c${layer}: ${opens} ouvertes / ${row.length - opens} vendues`;
    if (opens > 0 && opens < row.length) mixed.push(label);
    else notMixed.push(label);
  }
  results.push({
    id: 2,
    title: `Choix à chaque couche : au moins une note vendue et une ouverte, couches 1 à ${MAX_LAYER}`,
    ok: notMixed.length === 0,
    detail: notMixed.length === 0 ? mixed.join(' ; ') : `sans choix : ${notMixed.join(' ; ')}`,
  });

  // 3. Cas serrés.
  const tight = table
    .flat()
    .filter((e) => Math.abs(e.gap) < SIM_CRITERIA.tightGap)
    .map((e) => `c${e.layer} note ${e.note} (${fmt(e.gap * 100, 1)} %)`);
  results.push({
    id: 3,
    title: `Cas serrés : au moins ${SIM_CRITERIA.tightCellsMin} cases à moins de ${SIM_CRITERIA.tightGap * 100} % d'écart`,
    ok: tight.length >= SIM_CRITERIA.tightCellsMin,
    detail: `${tight.length} cases : ${tight.join(', ') || 'aucune'}`,
  });

  // 4. La profondeur se voit : couche 4, cœur, temps de jeu par trésor.
  const share4 = optimal.reach[SIM_CRITERIA.depthLayer - 1]! / optimal.dolls;
  const shareCore = optimal.reach[MAX_LAYER - 1]! / optimal.dolls;
  const okA = share4 >= SIM_CRITERIA.depthShareMin;
  const okB = shareCore >= SIM_CRITERIA.coreShareMin;
  const perTreasure = minutesPerTreasure(optimal);
  const okC = perTreasure <= SIM_CRITERIA.minutesPerTreasureMax;
  results.push({
    id: 4,
    title: `La profondeur se voit : (a) couche ${SIM_CRITERIA.depthLayer} ≥ ${SIM_CRITERIA.depthShareMin * 100} % ; (b) cœur ≥ ${SIM_CRITERIA.coreShareMin * 100} % ; (c) ≤ ${SIM_CRITERIA.minutesPerTreasureMax} min de jeu par trésor`,
    ok: okA && okB && okC,
    detail: `(a) ${fmt(share4 * 100, 1)} % ${okA ? 'OK' : 'ÉCHEC'} ; (b) ${fmt(shareCore * 100, 1)} % ${okB ? 'OK' : 'ÉCHEC'} ; (c) ${fmt(perTreasure, 1)} min par trésor (${optimal.treasures} trésors sur ${optimal.dolls} poupées) ${okC ? 'OK' : 'ÉCHEC'}`,
  });

  // 5. Descendre à l'aveugle n'est pas une faute.
  const sell = get(reports, 'vendre');
  const open = get(reports, 'ouvrir');
  const ratioBlind = open.mean / sell.mean;
  results.push({
    id: 5,
    title: `Descendre à l'aveugle n'est pas une faute : ouvrir ≥ ${SIM_CRITERIA.openOverSellMin} × vendre (par poupée)`,
    ok: ratioBlind >= SIM_CRITERIA.openOverSellMin,
    detail: `par poupée : ${fmt(open.mean)} / ${fmt(sell.mean)} = ${fmt(ratioBlind)} (par minute, pour information : ${fmt(perMinute(open) / perMinute(sell))})`,
  });

  // 6. La couche compte.
  const belles = get(reports, 'belles');
  const bellesDoll = belles.mean / optimal.mean;
  const bellesMin = perMinute(belles) / perMinute(optimal);
  const okBelles = bellesDoll <= SIM_CRITERIA.bellesOverOptimalMax; // par minute : pour information (fiche R3.4)
  const noteBest = best(reports, noteOnlyNames(), (r) => r.mean);
  const noteRatio = noteBest.report.mean / optimal.mean;
  const okNote = noteRatio <= SIM_CRITERIA.noteOnlyOverOptimalMax;
  const sensitive = layerSensitiveNotes(table);
  const okSensitive = sensitive.length >= SIM_CRITERIA.layerSensitiveNotesMin;
  results.push({
    id: 6,
    title: `La couche compte : (a) belles ≤ ${SIM_CRITERIA.bellesOverOptimalMax} × optimale par poupée (par minute : information) ; (b) meilleure note seule ≤ ${SIM_CRITERIA.noteOnlyOverOptimalMax} ; (c) ≥ ${SIM_CRITERIA.layerSensitiveNotesMin} notes dont la décision change avec la couche`,
    ok: okBelles && okNote && okSensitive,
    detail: `(a) belles ${fmt(bellesDoll)} par poupée ${okBelles ? 'OK' : 'ÉCHEC'} (par minute, pour information : ${fmt(bellesMin)}) ; (b) ${noteBest.name} ${fmt(noteRatio)} ${okNote ? 'OK' : 'ÉCHEC'} ; (c) ${sensitive.length} notes (${sensitive.join(', ') || 'aucune'}) ${okSensitive ? 'OK' : 'ÉCHEC'}`,
  });

  // 7. Pas d'attente morte pour qui joue bien.
  const idle = optimal.waitTicks / optimal.ticks;
  results.push({
    id: 7,
    title: `7' Pas d'attente morte : établi vide (aucune poupée fermée devant soi) ≤ ${SIM_CRITERIA.idleShareMax * 100} % du temps avec l'optimale, jeu au socle, A = ${DELIVERY.intervalSeconds} s`,
    ok: idle <= SIM_CRITERIA.idleShareMax,
    detail: `établi vide ${fmt(idle * 100, 1)} % du temps`,
  });

  return results;
}
