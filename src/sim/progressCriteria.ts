// Critères P0 à P7 de la progression (fiche docs/mecaniques/progression-15-min.md §6.4) et suite de parties qui les mesure.
// 4a : seuls les critères calculables avec le piège, la boutique, le tapis rapide et la loupe sont évalués ;
// ceux qui dépendent des commandes, de la peinture ou des commandes dorées (4b) sont marqués « non évalué ».
import {
  DELIVERY,
  LOUPE,
  PLAYER_PROFILES,
  PROGRESS_CRITERIA,
  SIM,
  SIM_PROGRESS,
} from '../data/balance.ts';
import { LOUPE_ID } from '../data/shop.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import {
  buyTick,
  earnedBetween,
  idleShareBetween,
  runSeeds,
  type ProfileName,
  type ProgressReport,
  type Policy,
} from './progress.ts';
import { optimalTable, peekGainTable } from './strategies.ts';

export interface ProgressCriterion {
  readonly id: string;
  readonly title: string;
  /** null = non évalué (dépend de l'étape 4b). */
  readonly ok: boolean | null;
  readonly detail: string;
}

/** Une série de 20 parties : même profil et même politique. */
export interface Series {
  readonly label: string;
  readonly profile: ProfileName;
  readonly policy: Policy;
  readonly reports: ProgressReport[];
}

export type Suite = Record<string, Series>;

/** Articles de la loupe : retirés ensemble pour la mesure « sans cet outil ». */
export const LOUPE_ITEMS = [LOUPE_ID, 'loupe-recharge', 'loupe-grande'] as const;

const TICKS_MIN = TICKS_PER_SECOND * 60;

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function worst(values: number[]): number {
  return values.reduce((a, b) => (b > a ? b : a), -Infinity);
}

/** Lance toutes les séries utilisées par les critères (20 graines chacune). */
export function runSuite(seed: number = SIM.seed): Suite {
  const make = (
    label: string,
    profile: ProfileName,
    policy: Policy,
    extra: { exclude?: readonly string[]; instantWhenEmpty?: boolean } = {},
  ): Series => ({ label, profile, policy, reports: runSeeds({ profile, policy, ...extra }, seed) });
  const series: Series[] = [
    make('pose', 'pose', 'optimale+'),
    make('lent', 'lent', 'optimale+'),
    make('presse', 'presse', 'optimale+'),
    make('marteleur', 'marteleur', 'ouvrir'),
    make('pose belles+', 'pose', 'belles+'),
    make('presse belles+', 'presse', 'belles+'),
    make('pose sans loupe', 'pose', 'optimale+', { exclude: LOUPE_ITEMS }),
    make('presse instantané', 'presse', 'optimale+', { instantWhenEmpty: true }),
    make('presse belles+ instantané', 'presse', 'belles+', { instantWhenEmpty: true }),
  ];
  return Object.fromEntries(series.map((s) => [s.label, s]));
}

/** Achats d'une partie dans l'ordre, avec 0 devant (le début) : sert aux écarts entre deux achats. */
export function buyGaps(report: ProgressReport): number[] {
  const ticks = [0, ...report.buys.map((b) => b.tick)];
  const gaps: number[] = [];
  for (let i = 1; i < ticks.length; i++) gaps.push(ticks[i]! - ticks[i - 1]!);
  return gaps;
}

const seconds = (ticks: number): number => ticks / TICKS_PER_SECOND;
const fmt = (x: number, digits = 1): string => (Number.isFinite(x) ? x.toFixed(digits) : '—');
const pct = (x: number): string => `${fmt(x * 100, 1)} %`;
const clock = (s: number): string =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '—';

/** Part de socle vide après l'achat de Tapis rapide (de son tick à la fin) ; toute la partie s'il n'est pas acheté. */
function idleAfterTapis(report: ProgressReport): number {
  const from = buyTick(report, 'tapis-rapide') ?? 0;
  return idleShareBetween(report, from, report.ticks);
}

function earnedAtEnd(series: Series): number[] {
  return series.reports.map((r) => earnedBetween(r, 0, r.ticks));
}

export function checkProgressCriteria(suite: Suite): ProgressCriterion[] {
  const out: ProgressCriterion[] = [];
  const P = PROGRESS_CRITERIA;
  const pose = suite['pose']!;
  const lent = suite['lent']!;
  const presse = suite['presse']!;
  const marteleur = suite['marteleur']!;

  // P1 : premier achat.
  const first = (s: Series): number[] => s.reports.map((r) => seconds(r.buys[0]?.tick ?? Infinity));
  const poseFirst = first(pose);
  const lentFirst = first(lent);
  const okP1 =
    worst(poseFirst) < P.firstBuyWorstSeconds &&
    worst(lentFirst) < P.firstBuyWorstSeconds &&
    median(poseFirst) <= P.firstBuyMedianSeconds;
  out.push({
    id: 'P1',
    title: `Premier achat : pire graine < ${P.firstBuyWorstSeconds} s (posé et lent), médiane posé ≤ ${P.firstBuyMedianSeconds} s`,
    ok: okP1,
    detail: `posé : médiane ${fmt(median(poseFirst))} s, pire ${fmt(worst(poseFirst))} s ; lent : médiane ${fmt(median(lentFirst))} s, pire ${fmt(worst(lentFirst))} s`,
  });

  // P2 : nouveautés, 4b.
  out.push({
    id: 'P2',
    title: `Nouveautés : écart ≤ ${clock(PROGRESS_CRITERIA.noveltyGapSeconds)} entre 0, Loupe, Carnet, Peinture, Commandes dorées, 15:00`,
    ok: null,
    detail: `non évalué en 4a (une seule nouveauté achetable) ; Loupe : médiane posé ${clock(median(pose.reports.map((r) => seconds(buyTick(r, LOUPE_ID) ?? Infinity))))}, lent ${clock(median(lent.reports.map((r) => seconds(buyTick(r, LOUPE_ID) ?? Infinity))))}`,
  });

  // P3 : attente sans choix.
  const interval = DELIVERY.intervalSeconds;
  const all = [pose, lent, presse, marteleur];
  const longest = all.map((s) => ({
    label: s.label,
    seconds: seconds(worst(s.reports.map((r) => r.longestIdle))),
  }));
  const okA = longest.every((l) => l.seconds <= interval + P.idleMarginSeconds);
  const poseGap = median(pose.reports.map((r) => seconds(worst(buyGaps(r)))));
  const lentGap = worst(lent.reports.map((r) => seconds(worst(buyGaps(r)))));
  const okB = poseGap <= P.buyGapPoseSeconds && lentGap <= P.buyGapLentSeconds;
  out.push({
    id: 'P3',
    title: `Attente sans choix : (a) plus longue attente continue socle vide ≤ ${fmt(interval + P.idleMarginSeconds)} s, tous profils ; (b) écart entre deux achats ≤ ${clock(P.buyGapPoseSeconds)} (posé, médiane) et ≤ ${clock(P.buyGapLentSeconds)} (lent, pire)`,
    ok: okA && okB,
    detail: `(a) ${longest.map((l) => `${l.label} ${fmt(l.seconds)} s`).join(', ')} ${okA ? 'OK' : 'ÉCHEC'} ; (b) posé ${clock(poseGap)}, lent ${clock(lentGap)} ${okB ? 'OK' : 'ÉCHEC'} (4a : 4 articles, les achats de 4b comblent les écarts)`,
  });

  // P4 : attente du joueur pressé après Tapis rapide.
  const presseIdle = median(presse.reports.map(idleAfterTapis));
  const martIdle = median(marteleur.reports.map(idleAfterTapis));
  const beforeTapis = (s: Series): number =>
    median(
      s.reports.map((r) => {
        const t = buyTick(r, 'tapis-rapide');
        return t === null ? idleShareBetween(r, 0, r.ticks) : idleShareBetween(r, 0, t);
      }),
    );
  const okP4 = presseIdle <= P.idlePresseMax && martIdle <= P.idleMarteleurMax;
  out.push({
    id: 'P4',
    title: `Attente du joueur pressé : après Tapis rapide, socle vide ≤ ${P.idlePresseMax * 100} % (presse + optimale+), ≤ ${P.idleMarteleurMax * 100} % (marteleur)`,
    ok: okP4,
    detail: `presse ${pct(presseIdle)} (avant l'achat ${pct(beforeTapis(presse))}) ; marteleur ${pct(martIdle)} (avant ${pct(beforeTapis(marteleur))})`,
  });

  // P5 : lire sert sur 15 minutes.
  const ratio = (a: Series, b: Series): number => median(earnedAtEnd(a)) / median(earnedAtEnd(b));
  const poseRatio = ratio(pose, suite['pose belles+']!);
  const presseRatio = ratio(presse, suite['presse belles+']!);
  const okP5 = poseRatio >= P.readingPaysMin && presseRatio >= P.readingPaysMin;
  out.push({
    id: 'P5',
    title: `Lire sert sur 15 min : pièces à 15:00, optimale+ ≥ ${P.readingPaysMin} × belles+ (médiane), posé et pressé`,
    ok: okP5,
    detail: `posé ${fmt(median(earnedAtEnd(pose)), 0)} / ${fmt(median(earnedAtEnd(suite['pose belles+']!)), 0)} = ${fmt(poseRatio, 3)} ; pressé ${fmt(median(earnedAtEnd(presse)), 0)} / ${fmt(median(earnedAtEnd(suite['presse belles+']!)), 0)} = ${fmt(presseRatio, 3)}`,
  });

  // P6 : chaque outil rapporte (la loupe en 4a).
  const without = suite['pose sans loupe']!;
  let withSum = 0;
  let withoutSum = 0;
  pose.reports.forEach((r, k) => {
    const from = buyTick(r, LOUPE_ID) ?? r.ticks;
    withSum += earnedBetween(r, from, r.ticks);
    withoutSum += earnedBetween(without.reports[k]!, from, r.ticks);
  });
  const loupeGain = withSum / withoutSum - 1;
  out.push({
    id: 'P6',
    title: `Chaque outil rapporte (optimale+ posé, de l'achat à 15:00, contre la même partie sans l'outil) : loupe ≥ +${P.loupeGainMin * 100} % (commandes, peinture, commandes dorées : 4b)`,
    ok: loupeGain >= P.loupeGainMin,
    detail: `loupe ${loupeGain >= 0 ? '+' : ''}${fmt(loupeGain * 100, 1)} % (${fmt(withSum / pose.reports.length, 0)} contre ${fmt(withoutSum / pose.reports.length, 0)} pièces par partie) ; commandes, peinture, commandes dorées : non évalué en 4a`,
  });

  // P7 : choix réels (calcul statique de la loupe, L1).
  const gains = peekGainTable(optimalTable());
  const cells = gains.flatMap((row, l) =>
    row.map((g, n) => ({ layer: l + 1, note: n + 1, gain: g.toNumber() })),
  );
  const best = cells.reduce((a, c) => (c.gain > a ? c.gain : a), 0);
  const good = cells.filter((c) => c.gain >= P.loupeCellShare * best);
  out.push({
    id: 'P7',
    title: `Choix réels : loupe (L1) au moins ${P.loupeCellsMin} cases (couche, note) avec G ≥ ${P.loupeCellShare} × le meilleur G (commandes C1–C2, peinture D1 : 4b)`,
    ok: good.length >= P.loupeCellsMin,
    detail: `${good.length} cases sur ${cells.length} (meilleur G ${fmt(best)}) : ${good
      .sort((a, b) => b.gain - a.gain)
      .map((c) => `c${c.layer} note ${c.note} (${fmt(c.gain)})`)
      .join(', ')}`,
  });
  return out;
}

/** Ligne d'information sans seuil : livraison immédiate (§3.2) et rapport belles/optimale par minute du joueur pressé. */
export function infoLines(suite: Suite): string[] {
  const rate = (s: Series): number => median(earnedAtEnd(s)) / SIM_PROGRESS.minutes;
  const presse = suite['presse']!;
  const belles = suite['presse belles+']!;
  const instOpt = suite['presse instantané']!;
  const instBelles = suite['presse belles+ instantané']!;
  return [
    `pièces/min à 15:00 (médiane, pressé) : optimale+ ${fmt(rate(presse), 0)}, belles+ ${fmt(rate(belles), 0)} (belles+/optimale+ = ${fmt(rate(belles) / rate(presse), 3)})`,
    `avec livraison immédiate (instantWhenEmpty) : optimale+ ${fmt(rate(instOpt), 0)}, belles+ ${fmt(rate(instBelles), 0)} (belles+/optimale+ = ${fmt(rate(instBelles) / rate(instOpt), 3)})`,
  ];
}

/** Tableau d'une série : minutes des achats, gains cumulés, rythme, attente, usage de la loupe (médiane / pire graine). */
export function seriesLines(series: Series): string[] {
  const r = series.reports;
  const ids = [LOUPE_ID, 'tapis-rapide', 'loupe-recharge', 'loupe-grande'];
  const buyCell = (id: string): string => {
    const values = r.map((x) => seconds(buyTick(x, id) ?? Infinity));
    return `${id} ${clock(median(values))}/${clock(worst(values))}`;
  };
  const lines: string[] = [];
  lines.push(
    `${series.label} (${PLAYER_PROFILES[series.profile].decisionSeconds} s, ${series.policy}) :`,
  );
  lines.push(`  achats médiane/pire : ${ids.map(buyCell).join(' · ')}`);
  const trap = r.map((x) => seconds(x.firstTrapTick ?? Infinity));
  lines.push(`  1er piège ouvert : médiane ${clock(median(trap))}, pire ${clock(worst(trap))}`);
  const marks = SIM_PROGRESS.checkpointMinutes;
  const cumul = marks.map((m) => median(r.map((x) => earnedBetween(x, 0, m * TICKS_MIN))));
  lines.push(
    `  pièces gagnées à ${marks.join('/')} min (médiane) : ${cumul.map((x) => fmt(x, 0)).join(' / ')}`,
  );
  const step = SIM_PROGRESS.sliceMinutes;
  const slices = marks.map(
    (m) => median(r.map((x) => earnedBetween(x, (m - step) * TICKS_MIN, m * TICKS_MIN))) / step,
  );
  lines.push(
    `  pièces/min par tranche de ${step} min : ${slices.map((x) => fmt(x, 0)).join(' / ')}`,
  );
  const idleShare = r.map((x) => idleShareBetween(x, 0, x.ticks));
  lines.push(
    `  socle vide : médiane ${pct(median(idleShare))}, pire ${pct(worst(idleShare))} ; plus longue attente continue ${fmt(seconds(worst(r.map((x) => x.longestIdle))))} s`,
  );
  lines.push(
    `  plus long écart entre deux achats (médiane / pire) : ${clock(median(r.map((x) => seconds(worst(buyGaps(x))))))} / ${clock(worst(r.map((x) => seconds(worst(buyGaps(x))))))}`,
  );
  lines.push(
    `  loupe : ${fmt(median(r.map((x) => x.peeks)), 0)} regards par partie, ${fmt(seconds(median(r.map((x) => x.loupeFullTicks))), 0)} s passées pleine ; pièges ouverts ${fmt(median(r.map((x) => x.trapsOpened)), 0)}, évités ${fmt(median(r.map((x) => x.trapsAvoided)), 0)} (médiane, maximum ${LOUPE.max} charges de base)`,
  );
  return lines;
}
