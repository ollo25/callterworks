// Critères P0 à P7 de la progression (fiche docs/mecaniques/progression-15-min.md §6.4) et suite de parties qui les mesure.
// 4b : tous les critères sont évalués (loupe, carnet, peinture, commandes dorées). « non évalué » reste possible
// pour D1 quand les parties de comparaison de la peinture ne sont pas fournies.
import { grandePrice, grandeScale } from '../core/doll.ts';
import { num, roundHalfUp, type Num } from '../core/numbers.ts';
import {
  DELIVERY,
  LOUPE,
  NOTES,
  ORDERS,
  PAINT,
  PLAYER_PROFILES,
  PROGRESS_CRITERIA,
  SIM,
  SIM_PROGRESS,
  type PlayerProfile,
} from '../data/balance.ts';
import {
  GOLDEN_ORDERS_ID,
  GRANDE,
  LOUPE_ID,
  ORDERS_ID,
  PATIENT_ORDERS_ID,
  PAINT_ID,
  SECOND_POT_ID,
  SHOP,
} from '../data/shop.ts';
import { frDecimal } from '../data/texts.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import {
  buyTick,
  earnedBetween,
  expectedBetween,
  idleShareBetween,
  runProgress,
  runSeeds,
  type ProfileName,
  type ProgressReport,
  type GrandeRecord,
  type Policy,
} from './progress.ts';
import type { RunReport } from './run.ts';
import {
  bestValue,
  blindOpenValue,
  fixedNames,
  noteOnlyNames,
  optimalTable,
  peekGainTable,
} from './strategies.ts';

export interface ProgressCriterion {
  readonly id: string;
  readonly title: string;
  /** null = non évalué (données manquantes). */
  readonly ok: boolean | null;
  readonly detail: string;
}

/** Une série de parties (20 graines, 100 pour M1) : même profil et même politique. */
export interface Series {
  readonly label: string;
  readonly profile: ProfileName;
  readonly policy: Policy;
  readonly reports: ProgressReport[];
}

export type Suite = Record<string, Series>;

/** Articles retirés ensemble pour la mesure « sans cet outil » (l'outil et ce qui n'a de sens qu'avec lui). */
export const LOUPE_ITEMS = [LOUPE_ID, 'loupe-recharge', 'loupe-grande'] as const;
export const ORDER_ITEMS = [ORDERS_ID, GOLDEN_ORDERS_ID, PATIENT_ORDERS_ID] as const;
export const PAINT_ITEMS = [PAINT_ID, SECOND_POT_ID, GOLDEN_ORDERS_ID] as const;
/** Identifiant de la Grande dans la liste des achats d'une partie (`ProgressReport.buys`). */
export const GRANDE_BUY_ID = 'grande';
export const NOVELTIES = [LOUPE_ID, ORDERS_ID, PAINT_ID, GOLDEN_ORDERS_ID, GRANDE_BUY_ID] as const;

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

/** Étiquettes des séries de M1 (fiche §R1.3) : 100 graines chacune. */
export const M1_REFLECHIE = 'M1 réfléchie';
export const M1_MARTELER = 'M1 marteler';
export const M1_LENT = 'M1 lent';
export const M1_BELLES = 'M1 réfléchie belles+';

/** Lance toutes les séries utilisées par les critères (20 graines chacune, 100 pour M1). */
export function runSuite(seed: number = SIM.seed): Suite {
  const make = (
    label: string,
    profile: ProfileName,
    policy: Policy,
    extra: { exclude?: readonly string[]; instantWhenEmpty?: boolean; seeds?: number } = {},
  ): Series => {
    const { seeds, ...options } = extra;
    return {
      label,
      profile,
      policy,
      reports: runSeeds({ profile, policy, ...options }, seed, seeds),
    };
  };
  const m1 = { seeds: SIM_PROGRESS.m1Seeds };
  const series: Series[] = [
    make('pose', 'pose', 'optimale+'),
    make('lent', 'lent', 'optimale+'),
    make('presse', 'presse', 'optimale+'),
    make('marteleur', 'marteleur', 'ouvrir'),
    make('pose belles+', 'pose', 'belles+'),
    make('presse belles+', 'presse', 'belles+'),
    make('pose sans grande', 'pose', 'optimale+', { exclude: [GRANDE_BUY_ID] }),
    make('pose belles+ sans grande', 'pose', 'belles+', { exclude: [GRANDE_BUY_ID] }),
    make('presse sans grande', 'presse', 'optimale+', { exclude: [GRANDE_BUY_ID] }),
    make('presse belles+ sans grande', 'presse', 'belles+', { exclude: [GRANDE_BUY_ID] }),
    make('pose sans loupe', 'pose', 'optimale+', { exclude: LOUPE_ITEMS }),
    make('presse instantané', 'presse', 'optimale+', { instantWhenEmpty: true }),
    make('presse belles+ instantané', 'presse', 'belles+', { instantWhenEmpty: true }),
    make('pose sans commandes', 'pose', 'optimale+', { exclude: ORDER_ITEMS }),
    make('pose sans peinture', 'pose', 'optimale+', { exclude: PAINT_ITEMS }),
    make('pose sans dorées', 'pose', 'optimale+', { exclude: [GOLDEN_ORDERS_ID] }),
    make(M1_REFLECHIE, 'reflechie', 'optimale+', m1),
    make(M1_MARTELER, 'marteleur', 'ouvrir', m1),
    make(M1_LENT, 'lent', 'optimale+', m1),
    make(M1_BELLES, 'reflechie', 'belles+', m1),
  ];
  return Object.fromEntries(series.map((s) => [s.label, s]));
}

/**
 * Achats d'une partie dans l'ordre, avec 0 devant (le début) : sert aux écarts entre deux achats. Par défaut, les achats
 * de la boutique seulement (P3 est inchangé) ; `withGrande` y ajoute les Grandes (la 2e arrive 40 poupées après la 1re).
 */
export function buyGaps(report: ProgressReport, withGrande = false): number[] {
  const ticks = [
    0,
    ...report.buys.filter((b) => withGrande || b.id !== GRANDE_BUY_ID).map((b) => b.tick),
  ];
  const gaps: number[] = [];
  for (let i = 1; i < ticks.length; i++) gaps.push(ticks[i]! - ticks[i - 1]!);
  return gaps;
}

const seconds = (ticks: number): number => ticks / TICKS_PER_SECOND;
const fmt = (x: number, digits = 1): string => (Number.isFinite(x) ? x.toFixed(digits) : '—');
const pct = (x: number): string => `${fmt(x * 100, 1)} %`;
const clock = (s: number): string =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '—';

/** Intervalle du tapis (s) après l'achat de Tapis rapide, lu dans la boutique. */
const BELT_AFTER_TAPIS: number = (() => {
  for (const item of SHOP) if (item.change.type === 'beltInterval') return item.change.seconds;
  return DELIVERY.intervalSeconds;
})();

/**
 * Attente du joueur après Tapis rapide (progression-15-min §R2.6, P4a') : de son achat à la fin (toute la partie s'il n'est
 * pas acheté). `gameSeconds` = temps de jeu par poupée posée = (temps − temps socle vide) / poupées posées ; `floor` = ce
 * que le tapis seul impose, max(0 ; 1 − s_jeu / intervalle) ; `excess` = socle vide mesuré − plancher (ce que la file fait perdre).
 */
export function pressureAfterTapis(report: ProgressReport): {
  idle: number;
  gameSeconds: number;
  floor: number;
  excess: number;
} {
  const buy = report.buys.find((b) => b.id === 'tapis-rapide');
  const from = buy?.tick ?? 0;
  const ticks = report.ticks - from;
  const idleTicks = report.idle[report.ticks]! - report.idle[from]!;
  const dolls = report.dollsPlaced - (buy?.dolls ?? 0);
  const interval = buy === undefined ? DELIVERY.intervalSeconds : BELT_AFTER_TAPIS;
  const gameSeconds = dolls > 0 ? (ticks - idleTicks) / TICKS_PER_SECOND / dolls : NaN;
  const floor = Math.max(0, 1 - gameSeconds / interval);
  const idle = ticks > 0 ? idleTicks / ticks : 0;
  return { idle, gameSeconds, floor, excess: idle - floor };
}

/** Pièces `reel`les (celles que le joueur voit) ou `espere`es (la Grande lue compte son résultat espéré, §R3.2). */
type Kind = 'reel' | 'espere';
const between = (kind: Kind, r: ProgressReport, from: number, to: number): number =>
  kind === 'reel' ? earnedBetween(r, from, to) : expectedBetween(r, from, to);

function earnedAtEnd(series: Series, kind: Kind = 'reel'): number[] {
  return series.reports.map((r) => between(kind, r, 0, r.ticks));
}

/** Somme sur les graines des pièces gagnées entre deux ticks. */
function sumEarned(series: Series, from: number, to: number, kind: Kind = 'reel'): number {
  return series.reports.reduce((s, r) => s + between(kind, r, from, to), 0);
}

/**
 * M1 « marteler ne paie pas » (fiche progression-15-min §R1.3) : `reflechie` ≥ `m1TotalMin` × `marteler` à 15:00 (M1a) et
 * dans chacune des minutes 1 à `m1Minutes` (M1b, `m1MinuteMin`), `lent` ≥ `m1LentMin` × `marteler` (M1c). Seuils lus dans
 * PROGRESS_CRITERIA. Sommes sur les 100 graines.
 */
export function checkM1(suite: Suite): ProgressCriterion[] {
  const P = PROGRESS_CRITERIA;
  const reflechie = suite[M1_REFLECHIE]!;
  const marteler = suite[M1_MARTELER]!;
  const lent = suite[M1_LENT]!;
  const end = reflechie.reports[0]!.ticks;
  const seeds = reflechie.reports.length;
  const totalR = sumEarned(reflechie, 0, end);
  const totalM = sumEarned(marteler, 0, end);
  const totalL = sumEarned(lent, 0, end);
  const ratioA = totalR / totalM;
  const minutes = Array.from({ length: P.m1Minutes }, (_, k) => {
    const r = sumEarned(reflechie, k * TICKS_MIN, (k + 1) * TICKS_MIN);
    const m = sumEarned(marteler, k * TICKS_MIN, (k + 1) * TICKS_MIN);
    return { minute: k + 1, reflechie: r, marteler: m, ratio: r / m };
  });
  const ratioC = totalL / totalM;
  // Impression seulement (§R3.2) : les mêmes rapports en pièces espérées.
  const expectedA = sumEarned(reflechie, 0, end, 'espere') / sumEarned(marteler, 0, end, 'espere');
  const expectedC = sumEarned(lent, 0, end, 'espere') / sumEarned(marteler, 0, end, 'espere');
  return [
    {
      id: 'M1a',
      title: `Marteler ne paie pas : pièces gagnées à 15:00, réfléchie ≥ ${P.m1TotalMin} × marteler (somme sur ${seeds} graines)`,
      ok: ratioA >= P.m1TotalMin,
      detail: `réfléchie ${fmt(totalR, 0)} / marteler ${fmt(totalM, 0)} = ${fmt(ratioA, 3)} (en pièces espérées, sans seuil : ${fmt(expectedA, 3)})`,
    },
    {
      id: 'M1b',
      title: `Marteler ne paie pas dès le début : chaque minute 1 à ${P.m1Minutes}, réfléchie ≥ ${P.m1MinuteMin} × marteler`,
      ok: minutes.every((m) => m.ratio >= P.m1MinuteMin),
      detail: minutes
        .map(
          (m) =>
            `minute ${m.minute} : ${fmt(m.reflechie, 0)} / ${fmt(m.marteler, 0)} = ${fmt(m.ratio, 3)} ${m.ratio >= P.m1MinuteMin ? 'OK' : 'ÉCHEC'}`,
        )
        .join(' ; '),
    },
    {
      id: 'M1c',
      title: `Lecteur lent (${frDecimal(PLAYER_PROFILES.lent.decisionSeconds)} s) : pièces gagnées à 15:00, lent + optimale+ ≥ ${P.m1LentMin} × marteler`,
      ok: ratioC >= P.m1LentMin,
      detail: `lent ${fmt(totalL, 0)} / marteler ${fmt(totalM, 0)} = ${fmt(ratioC, 3)} (en pièces espérées, sans seuil : ${fmt(expectedC, 3)})`,
    },
  ];
}

/**
 * M2 « chaque indice rapporte » (fiche §R1.3), boucle de base (10 000 poupées, sans outils), par poupée : meilleure
 * `arret-N` ≥ 1,15 × `ouvrir` (la couche), meilleure « note seule » ≥ 1,5 × `ouvrir` (la note), `optimale` ≥ 1,04 × meilleure
 * « note seule » (note + couche).
 */
export function checkM2(reports: Record<string, RunReport>): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const get = (name: string): RunReport => {
    const r = reports[name];
    if (r === undefined) throw new Error(`Stratégie absente du rapport : ${name}`);
    return r;
  };
  const best = (names: string[]): { name: string; mean: number } =>
    names
      .map((name) => ({ name, mean: get(name).mean }))
      .reduce((a, b) => (b.mean > a.mean ? b : a));
  const blind = get('ouvrir').mean;
  const layerOnly = best(fixedNames().filter((n) => n.startsWith('arret-')));
  const noteOnly = best(noteOnlyNames());
  const optimal = get('optimale').mean;
  const a = layerOnly.mean / blind;
  const b = noteOnly.mean / blind;
  const c = optimal / noteOnly.mean;
  const okA = a >= P.m2LayerOnlyMin;
  const okB = b >= P.m2NoteOnlyMin;
  const okC = c >= P.m2OptimalOverNoteMin;
  return {
    id: 'M2',
    title: `Chaque indice rapporte (par poupée) : couche seule ≥ ${P.m2LayerOnlyMin} × ouvrir ; note seule ≥ ${P.m2NoteOnlyMin} × ouvrir ; optimale ≥ ${P.m2OptimalOverNoteMin} × note seule`,
    ok: okA && okB && okC,
    detail: `couche : ${layerOnly.name} ${fmt(layerOnly.mean)} / ouvrir ${fmt(blind)} = ${fmt(a, 3)} ${okA ? 'OK' : 'ÉCHEC'} ; note : ${noteOnly.name} ${fmt(noteOnly.mean)} / ouvrir = ${fmt(b, 3)} ${okB ? 'OK' : 'ÉCHEC'} ; optimale ${fmt(optimal)} / ${noteOnly.name} = ${fmt(c, 3)} ${okC ? 'OK' : 'ÉCHEC'}`,
  };
}

export function checkProgressCriteria(
  suite: Suite,
  variants?: PaintVariants,
  baseReports?: Record<string, RunReport>,
): ProgressCriterion[] {
  const out: ProgressCriterion[] = [...checkM1(suite)];
  if (baseReports !== undefined) out.push(checkM2(baseReports));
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

  // P2 : nouveautés (instants 0, Loupe, Carnet, Peinture, Commandes dorées, 1re Grande, fin) : chaque écart, pire graine.
  // Une nouveauté non achetée avant 15:00 est sautée.
  const noveltyGaps = (s: Series): number[] =>
    s.reports.map((r) => {
      const bought = NOVELTIES.map((id) => buyTick(r, id)).filter((t): t is number => t !== null);
      const instants = [0, ...bought.sort((a, b) => a - b), r.ticks];
      let gap = 0;
      for (let i = 1; i < instants.length; i++)
        gap = Math.max(gap, instants[i]! - instants[i - 1]!);
      return seconds(gap);
    });
  const poseGaps = noveltyGaps(pose);
  const lentGaps = noveltyGaps(lent);
  const noveltyCell = (s: Series): string =>
    NOVELTIES.map((id) => {
      const values = s.reports.map((r) => seconds(buyTick(r, id) ?? Infinity));
      return `${id} ${clock(median(values))}/${clock(worst(values))}`;
    }).join(' · ');
  const okP2 = worst(poseGaps) <= P.noveltyGapSeconds && worst(lentGaps) <= P.noveltyGapSeconds;
  out.push({
    id: 'P2',
    title: `Nouveautés : écart ≤ ${clock(P.noveltyGapSeconds)} entre 0, Loupe, Carnet, Peinture, Commandes dorées, 1re Grande, 15:00 (pire graine, posé et lent ; une nouveauté non achetée avant 15:00 est sautée)`,
    ok: okP2,
    detail: `plus grand écart : posé ${clock(worst(poseGaps))} (médiane ${clock(median(poseGaps))}), lent ${clock(worst(lentGaps))} (médiane ${clock(median(lentGaps))}) ; achats médiane/pire — posé : ${noveltyCell(pose)} ; lent : ${noveltyCell(lent)}`,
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
  // Pour information : en comptant aussi les Grandes comme des achats.
  const poseGapG = median(pose.reports.map((r) => seconds(worst(buyGaps(r, true)))));
  const lentGapG = worst(lent.reports.map((r) => seconds(worst(buyGaps(r, true)))));
  out.push({
    id: 'P3',
    title: `Attente sans choix : (a) plus longue attente continue socle vide ≤ ${fmt(interval + P.idleMarginSeconds)} s, tous profils ; (b) écart entre deux achats ≤ ${clock(P.buyGapPoseSeconds)} (posé, médiane) et ≤ ${clock(P.buyGapLentSeconds)} (lent, pire)`,
    ok: okA && okB,
    detail: `(a) ${longest.map((l) => `${l.label} ${fmt(l.seconds)} s`).join(', ')} ${okA ? 'OK' : 'ÉCHEC'} ; (b) posé ${clock(poseGap)}, lent ${clock(lentGap)} ${okB ? 'OK' : 'ÉCHEC'} (achats de la boutique ; avec les Grandes : posé ${clock(poseGapG)}, lent ${clock(lentGapG)})`,
  });

  // P4a' : attente du joueur pressé après Tapis rapide = ce que la file fait perdre au-delà du plancher du tapis.
  type Pressure = ReturnType<typeof pressureAfterTapis>;
  const med = (list: Pressure[], pick: keyof Pressure): number => median(list.map((p) => p[pick]));
  const presseP = presse.reports.map(pressureAfterTapis);
  const martP = marteleur.reports.map(pressureAfterTapis);
  const beforeTapis = (s: Series): number =>
    median(
      s.reports.map((r) => {
        const t = buyTick(r, 'tapis-rapide');
        return t === null ? idleShareBetween(r, 0, r.ticks) : idleShareBetween(r, 0, t);
      }),
    );
  const pressureText = (list: Pressure[], s: Series): string =>
    `médiane : s_jeu ${fmt(med(list, 'gameSeconds'), 2)} s, plancher ${pct(med(list, 'floor'))}, socle vide ${pct(med(list, 'idle'))} (avant l'achat ${pct(beforeTapis(s))}), excès ${fmt(med(list, 'excess') * 100, 1)} points`;
  out.push({
    id: "P4a'",
    title: `Attente du joueur pressé (presse + optimale+, après Tapis rapide) : socle vide ≤ plancher du tapis + ${fmt(P.presseExcessMax * 100, 0)} points, plancher = max(0 ; 1 − s_jeu / intervalle)`,
    ok: med(presseP, 'excess') <= P.presseExcessMax,
    detail: pressureText(presseP, presse),
  });
  out.push({
    id: 'P4b',
    title: "Attente du marteleur après Tapis rapide (imprimée, sans seuil : c'est le frein voulu)",
    ok: null,
    detail: pressureText(martP, marteleur),
  });

  // P5 : lire sert sur 15 minutes.
  const ratio = (a: Series, b: Series, kind: Kind = 'espere'): number =>
    median(earnedAtEnd(a, kind)) / median(earnedAtEnd(b, kind));
  const poseRatio = ratio(pose, suite['pose belles+']!);
  const presseRatio = ratio(presse, suite['presse belles+']!);
  const okP5 = poseRatio >= P.readingPaysMin && presseRatio >= P.readingPaysMin;
  const p5Text = (a: Series, b: Series): string =>
    `${fmt(median(earnedAtEnd(a, 'espere')), 0)} / ${fmt(median(earnedAtEnd(b, 'espere')), 0)} = ${fmt(ratio(a, b), 3)}`;
  out.push({
    id: 'P5',
    title: `Lire sert sur 15 min : pièces espérées à 15:00, optimale+ ≥ ${P.readingPaysMin} × belles+ (médiane), posé et pressé`,
    ok: okP5,
    detail: `posé ${p5Text(pose, suite['pose belles+']!)} ; pressé ${p5Text(presse, suite['presse belles+']!)} (en pièces réelles, sans seuil : posé ${fmt(ratio(pose, suite['pose belles+']!, 'reel'), 3)}, pressé ${fmt(ratio(presse, suite['presse belles+']!, 'reel'), 3)})`,
  });

  // P8 : l'argent sert. À 15:00, `pose` médiane : argent en banque < prix de la prochaine Grande non achetée.
  const moneyRatio = pose.reports.map((r) => r.finalMoney.div(r.nextGrandePrice).toNumber());
  const unspent = (s: Series): string =>
    `${s.label} ${fmt(median(s.reports.map((r) => r.finalMoney.toNumber())), 0)}`;
  out.push({
    id: 'P8',
    title:
      "L'argent sert : à 15:00, `pose` médiane, argent en banque < prix de la prochaine Grande non achetée",
    ok: median(moneyRatio) < 1,
    detail: `posé : médiane ${fmt(median(pose.reports.map((r) => r.finalMoney.toNumber())), 0)} en banque contre ${fmt(median(pose.reports.map((r) => r.nextGrandePrice.toNumber())), 0)} (rapport médian ${fmt(median(moneyRatio), 2)}, pire graine ${fmt(worst(moneyRatio), 2)}) ; argent non dépensé à 15:00 (médiane) : ${[pose, lent, presse, marteleur, suite[M1_REFLECHIE]!].map(unspent).join(', ')}`,
  });

  // G1 (statique) : la Grande ouverte, jouée au mieux, vaut un peu plus que son prix ; ouverte à l'aveugle, bien moins.
  const grandeEntry = optimalTable()[0]![GRANDE.outerNote - 1]!;
  const evRatio = grandeEntry.openValue.mul(grandeScale(1)).div(grandePrice(1)).toNumber();
  const blindRatio = blindOpenValue(1, GRANDE.outerNote)
    .mul(grandeScale(1))
    .div(grandePrice(1))
    .toNumber();
  const okG1 =
    evRatio >= P.grandeEvMin && evRatio <= P.grandeEvMax && blindRatio <= P.grandeBlindMax;
  out.push({
    id: 'G1',
    title: `La Grande est un pari : optimale / prix payé dans [${fmt(P.grandeEvMin, 2)} ; ${fmt(P.grandeEvMax, 2)}], aveugle / prix payé ≤ ${fmt(P.grandeBlindMax, 2)} (calcul statique)`,
    ok: okG1,
    detail: `optimale ${fmt(evRatio, 3)} (${fmt(grandeEntry.openValue.toNumber(), 2)} par poupée normale, échelle ${fmt(grandeScale(1).toNumber(), 2)}), aveugle ${fmt(blindRatio, 3)} (${fmt(blindOpenValue(1, GRANDE.outerNote).toNumber(), 2)} par poupée normale)`,
  });

  // G2 : la 1re Grande est achetée à temps par `pose`, pire graine.
  const grandeFirst = pose.reports.map((r) => seconds(buyTick(r, GRANDE_BUY_ID) ?? Infinity));
  const grandeCount = (s: Series): string =>
    `${s.label} ${fmt(median(s.reports.map((r) => r.grandeBought)), 0)} achetée(s) (vendue ${fmt(median(s.reports.map((r) => r.grandeSold)), 0)}, ouverte ${fmt(median(s.reports.map((r) => r.grandeOpened)), 0)}, médiane)`;
  out.push({
    id: 'G2',
    title: `La Grande arrive à temps : 1re Grande achetée avant ${clock(P.grandeFirstBuyPoseSeconds)} (posé, pire graine)`,
    ok: worst(grandeFirst) <= P.grandeFirstBuyPoseSeconds,
    detail: `posé : médiane ${clock(median(grandeFirst))}, pire ${clock(worst(grandeFirst))} ; ${[pose, lent, presse, marteleur].map(grandeCount).join(' ; ')}`,
  });

  // P6 : chaque outil rapporte (pièces gagnées de l'achat à 15:00, contre la même partie sans l'outil).
  const toolGain = (
    without: Series,
    id: string,
    kind: Kind = 'espere',
  ): { gain: number; withAvg: number; withoutAvg: number } => {
    let withSum = 0;
    let withoutSum = 0;
    pose.reports.forEach((r, k) => {
      const from = buyTick(r, id) ?? r.ticks;
      withSum += between(kind, r, from, r.ticks);
      withoutSum += between(kind, without.reports[k]!, from, r.ticks);
    });
    const n = pose.reports.length;
    return { gain: withSum / withoutSum - 1, withAvg: withSum / n, withoutAvg: withoutSum / n };
  };
  const tool = (
    name: string,
    id: string,
    min: number,
    without: Series,
  ): {
    name: string;
    id: string;
    min: number;
    real: number;
    gain: number;
    withAvg: number;
    withoutAvg: number;
  } => ({
    name,
    id,
    min,
    real: toolGain(without, id, 'reel').gain,
    ...toolGain(without, id),
  });
  const gains6 = [
    tool('loupe', LOUPE_ID, P.loupeGainMin, suite['pose sans loupe']!),
    tool('commandes', ORDERS_ID, P.ordersGainMin, suite['pose sans commandes']!),
    tool('peinture', PAINT_ID, P.paintGainMin, suite['pose sans peinture']!),
    tool('commandes dorées', GOLDEN_ORDERS_ID, P.goldenGainMin, suite['pose sans dorées']!),
  ];
  out.push({
    id: 'P6',
    title: `Chaque outil rapporte (optimale+ posé, pièces espérées de l'achat à 15:00, contre la même partie sans l'outil) : ${gains6.map((g) => `${g.name} ≥ +${fmt(g.min * 100, 0)} %`).join(', ')}`,
    ok: gains6.every((g) => g.gain >= g.min),
    detail: gains6
      .map(
        (g) =>
          `${g.name} ${g.gain >= 0 ? '+' : ''}${fmt(g.gain * 100, 1)} % (${fmt(g.withAvg, 0)} contre ${fmt(g.withoutAvg, 0)} ; en pièces réelles ${g.real >= 0 ? '+' : ''}${fmt(g.real * 100, 1)} %) ${g.gain >= g.min ? 'OK' : 'ÉCHEC'}`,
      )
      .join(' ; '),
  });

  // Contrôle de la mesure en pièces espérées (§R3.4) : réel − espéré a une moyenne nulle sur toutes les Grandes finies.
  out.push(checkExpectedBias(suite));

  // P7 : choix réels. L1 : loupe ; C1, C2 : commandes ; D1 : peinture.
  const gains = peekGainTable(optimalTable());
  const cells = gains.flatMap((row, l) =>
    row.map((g, n) => ({ layer: l + 1, note: n + 1, gain: g.toNumber() })),
  );
  const best = cells.reduce((a, c) => (c.gain > a ? c.gain : a), 0);
  const good = cells.filter((c) => c.gain >= P.loupeCellShare * best);
  const okL1 = good.length >= P.loupeCellsMin;
  const orderCells = orderChoiceCells();
  const tight = orderCells.filter((c) => c.relGap < P.orderTightGap);
  const keep = orderCells.filter((c) => c.keepBetter);
  const okC1 = tight.length >= P.orderTightCellsMin;
  const okC2 = keep.length >= P.orderKeepCellsMin;
  const label = (c: OrderCell): string =>
    `${c.order} ${NOTES[c.note - 1]!.name} (livrer ${c.deliver} contre ${fmt(c.keepValue)} : ${c.deliver >= c.keepValue ? '+' : ''}${fmt((c.deliver / c.keepValue - 1) * 100, 1)} %)`;
  const d1 = variants === undefined ? null : paintVariantGap(variants);
  const okD1 = d1 === null ? null : d1.gap < P.paintVariantGapMax;
  const parts = [okL1, okC1, okC2, ...(okD1 === null ? [] : [okD1])];
  out.push({
    id: 'P7',
    title: `Choix réels : L1 loupe ≥ ${P.loupeCellsMin} cases avec G ≥ ${P.loupeCellShare} × le meilleur G ; C1 commandes ≥ ${P.orderTightCellsMin} cases où livrer et ne pas livrer sont à moins de ${P.orderTightGap * 100} % ; C2 ≥ ${P.orderKeepCellsMin} case où ne pas livrer vaut mieux ; D1 peinture : peindre au cœur et à la couche 4 à moins de ${P.paintVariantGapMax * 100} %`,
    ok: parts.every(Boolean),
    detail:
      `L1 ${okL1 ? 'OK' : 'ÉCHEC'} : ${good.length} cases sur ${cells.length} (meilleur G ${fmt(best)}) : ${good
        .sort((a, b) => b.gain - a.gain)
        .map((c) => `c${c.layer} note ${c.note} (${fmt(c.gain)})`)
        .join(', ')} ; ` +
      `C1 ${okC1 ? 'OK' : 'ÉCHEC'} : ${tight.length} cases serrées : ${tight.map(label).join(', ')} ; ` +
      `C2 ${okC2 ? 'OK' : 'ÉCHEC'} : ${keep.length} case(s) où ne pas livrer vaut mieux : ${keep.map(label).join(', ')} ; ` +
      (d1 === null
        ? 'D1 non évalué (parties de comparaison de la peinture non fournies)'
        : `D1 ${okD1 ? 'OK' : 'ÉCHEC'} : gain de la peinture par poupée — au cœur ${fmt(d1.heart, 2)}, à la couche 4 ${fmt(d1.c4, 2)} (écart ${pct(d1.gap)}, ${d1.dolls} poupées par partie, ${d1.seeds} partie(s) de ${SIM_PROGRESS.paintVariantMinutes} min, 1 pot) ; pots utilisés par partie : cœur ${fmt(d1.heartUses, 0)}, couche 4 ${fmt(d1.c4Uses, 0)}`),
  });
  return out;
}

/** Toutes les Grandes lues de toutes les parties de la suite. */
function allGrandes(suite: Suite): GrandeRecord[] {
  return Object.values(suite).flatMap((series) => series.reports.flatMap((r) => r.grandes));
}

/**
 * Contrôle de la mesure en pièces espérées (progression-15-min §R3.2 et §R3.4) : sur toutes les Grandes finies, la moyenne
 * de (réel − espéré) doit être nulle à 2 erreurs-types près, sinon la mesure est biaisée (retour aux pièces réelles).
 */
export function checkExpectedBias(suite: Suite): ProgressCriterion {
  const diffs = allGrandes(suite)
    .filter((g) => g.finished)
    .map((g) => g.real.sub(g.expected).toNumber());
  const n = diffs.length;
  const mean = diffs.reduce((a, b) => a + b, 0) / n;
  const std = Math.sqrt(diffs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  const limit = (PROGRESS_CRITERIA.expectedBiasStdErrors * std) / Math.sqrt(n);
  return {
    id: 'Contrôle R3',
    title:
      'Mesure en pièces espérées sans biais : sur toutes les Grandes finies, |moyenne de (réel − espéré)| ≤ 2 × écart-type / √n',
    ok: n > 1 && Math.abs(mean) <= limit,
    detail: `n = ${n} Grandes finies, moyenne ${fmt(mean, 1)}, écart-type ${fmt(std, 1)}, limite ${fmt(limit, 1)}`,
  };
}

/** Part des Grandes d'une série (lues) sur lesquelles on a posé l'outil demandé. */
function grandeShare(series: Series, pick: (g: GrandeRecord) => boolean): string {
  const grandes = series.reports.flatMap((r) => r.grandes);
  return grandes.length === 0
    ? '—'
    : `${pct(grandes.filter(pick).length / grandes.length)} de ${grandes.length}`;
}

/**
 * Impressions de la Révision 3 (§R3.4), sans seuil : poupées posées, pièces réelles par poupée normale, minutes de
 * déblocage et d'achat des outils, P5 en pièces réelles et sans Grande ; P6 en pièces réelles et espérées, part des
 * Grandes peintes et regardées avec et sans l'outil.
 */
export function impressionLines(suite: Suite): string[] {
  const lines: string[] = [];
  const tools = [LOUPE_ID, ORDERS_ID, PAINT_ID, GOLDEN_ORDERS_ID];
  const minutesCell = (values: number[]): string => clock(median(values.map(seconds)));
  lines.push(
    'P5, déblocage / achat des outils (médiane), poupées posées, pièces réelles par poupée normale :',
  );
  for (const label of ['pose', 'pose belles+', 'presse', 'presse belles+']) {
    const s = suite[label]!;
    const dolls = s.reports.map((r) => r.dollsPlaced);
    const perDoll = s.reports.map((r) => {
      const grandeNet = r.grandes.reduce((a, g) => (g.finished ? a.add(g.real) : a), num(0));
      return (
        (earnedBetween(r, 0, r.ticks) - grandeNet.toNumber()) /
        Math.max(1, r.dollsPlaced - r.grandes.length)
      );
    });
    const cells = tools.map(
      (id) =>
        `${id} ${minutesCell(s.reports.map((r) => r.unlocks[id] ?? Infinity))} / ${minutesCell(s.reports.map((r) => buyTick(r, id) ?? Infinity))}`,
    );
    lines.push(
      `  ${label} : ${fmt(median(dolls), 0)} poupées posées, ${fmt(median(perDoll), 2)} pièces par poupée normale ; ${cells.join(' · ')}`,
    );
  }
  const real = (a: string, b: string): number =>
    median(earnedAtEnd(suite[a]!, 'reel')) / median(earnedAtEnd(suite[b]!, 'reel'));
  lines.push(
    `P5 en pièces réelles : posé ${fmt(real('pose', 'pose belles+'), 3)}, pressé ${fmt(real('presse', 'presse belles+'), 3)} ; sans Grande (aucune Grande achetée) : posé ${fmt(real('pose sans grande', 'pose belles+ sans grande'), 3)}, pressé ${fmt(real('presse sans grande', 'presse belles+ sans grande'), 3)}`,
  );
  const pose = suite['pose']!;
  const specs: [string, string][] = [
    ['loupe', 'pose sans loupe'],
    ['commandes', 'pose sans commandes'],
    ['peinture', 'pose sans peinture'],
    ['commandes dorées', 'pose sans dorées'],
  ];
  lines.push(
    "P6, part des Grandes regardées (loupe) ou peintes, avec et sans l'outil (pose, optimale+) :",
  );
  for (const [name, withoutLabel] of specs) {
    const without = suite[withoutLabel]!;
    lines.push(
      `  ${name} : regardées ${grandeShare(pose, (g) => g.peeked)} avec contre ${grandeShare(without, (g) => g.peeked)} sans ; peintes ${grandeShare(pose, (g) => g.painted)} avec contre ${grandeShare(without, (g) => g.painted)} sans`,
    );
  }
  return lines;
}

/** Une case (commande, note) du choix « livrer ou continuer ». */
export interface OrderCell {
  readonly order: string;
  readonly note: number;
  /** `arrondi(M × prix)`. */
  readonly deliver: number;
  /** Valeur de ne pas livrer : le meilleur de vendre au prix ou d'ouvrir (table sans commande, peinte pour une dorée). */
  readonly keepValue: number;
  readonly relGap: number;
  readonly keepBetter: boolean;
}

/** Calcul statique des commandes (critères C1 et C2) : pour chaque commande et chaque note qui la remplit. */
export function orderChoiceCells(): OrderCell[] {
  const cells: OrderCell[] = [];
  for (const spec of [...ORDERS.table, ...ORDERS.golden]) {
    const table = optimalTable({ factor: spec.painted ? PAINT.factor : 1 });
    for (let note = spec.minNote; note <= NOTES.length; note++) {
      const entry = table[spec.layer - 1]![note - 1]!;
      const deliver = roundHalfUp(entry.price.mul(spec.mult)).toNumber();
      const keepValue = bestValue(entry).toNumber();
      cells.push({
        order: spec.id,
        note,
        deliver,
        keepValue,
        relGap: Math.abs(deliver - keepValue) / keepValue,
        keepBetter: keepValue > deliver,
      });
    }
  }
  return cells;
}

/** Parties de comparaison de la peinture (D1) : sans peinture, peinte seulement au cœur, seulement à la couche 4. */
export interface PaintVariants {
  readonly base: ProgressReport[];
  readonly heart: ProgressReport[];
  readonly c4: ProgressReport[];
}

/** Lance les parties de D1 : 1 pot, aucun achat, aucune commande, sur de longues parties (poupées par minutes). */
export function runPaintVariants(
  seed: number = SIM.seed,
  seeds: number = SIM_PROGRESS.paintVariantSeeds,
): PaintVariants {
  const common = {
    profile: 'pose' as const,
    policy: 'optimale+' as const,
    minutes: SIM_PROGRESS.paintVariantMinutes,
    noBuy: true,
  };
  const each = (options: Partial<Parameters<typeof runProgress>[0]>): ProgressReport[] =>
    Array.from({ length: seeds }, (_, k) => runProgress({ ...common, ...options, seed: seed + k }));
  return {
    base: each({ owned: [] }),
    heart: each({ owned: [PAINT_ID], paintRule: 'coeur' }),
    c4: each({ owned: [PAINT_ID], paintRule: 'c4' }),
  };
}

/** Gain par poupée de chaque variante (pièces gagnées de plus que sans peinture, par poupée posée) et écart relatif. */
export function paintVariantGap(v: PaintVariants): {
  heart: number;
  c4: number;
  gap: number;
  dolls: number;
  seeds: number;
  heartUses: number;
  c4Uses: number;
} {
  const total = (list: ProgressReport[]): number =>
    list.reduce((s, r) => s + r.earned[r.ticks]!, 0);
  const dolls = v.base.reduce((s, r) => s + r.chains, 0);
  const heart = (total(v.heart) - total(v.base)) / dolls;
  const c4 = (total(v.c4) - total(v.base)) / dolls;
  const gap = Math.abs(heart - c4) / Math.max(heart, c4);
  const mean = (list: ProgressReport[], pick: (r: ProgressReport) => number): number =>
    list.reduce((s, r) => s + pick(r), 0) / list.length;
  return {
    heart,
    c4,
    gap,
    dolls: Math.round(dolls / v.base.length),
    seeds: v.base.length,
    heartUses: mean(v.heart, (r) => r.paintUses),
    c4Uses: mean(v.c4, (r) => r.paintUses),
  };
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

/** Le profil en une expression courte (« 0,8 s », « lecture tirée 0,8–1,5 s », « appuie toutes les 0,15 s »). */
function profileText(profile: PlayerProfile): string {
  if ('pressSeconds' in profile) return `appuie toutes les ${profile.pressSeconds} s`;
  if ('decisionMinSeconds' in profile) {
    return `lecture tirée ${profile.decisionMinSeconds}–${profile.decisionMaxSeconds} s`;
  }
  return `${profile.decisionSeconds} s`;
}

/** Valeur au rang `share` (0 à 1) d'une liste triée croissante (rang le plus proche vers le bas). */
function quantile(sorted: number[], share: number): number {
  return sorted[Math.floor(share * (sorted.length - 1))]!;
}

/** Répartition des rapports par graine A / B (même graine) : minimum, 10e centile, médiane. */
function ratioSpread(a: Series, b: Series, from: number, to: number): string {
  const ratios = a.reports
    .map((r, k) => earnedBetween(r, from, to) / earnedBetween(b.reports[k]!, from, to))
    .sort((x, y) => x - y);
  return `min ${fmt(ratios[0]!, 2)}, 10e centile ${fmt(quantile(ratios, 0.1), 2)}, médiane ${fmt(quantile(ratios, 0.5), 2)}`;
}

/**
 * Tableau de M1 (fiche §R1.3), pour réfléchie, marteler et lent : secondes et pièces par poupée, poupées jouées, pièces
 * par minute (minutes 1 à 5 et total), socle vide, file pleine, trésors, pièges et amendes, « renoncé » ; puis la
 * répartition des rapports par graine et, sans seuil, `belles+` rapportée à `reflechie`.
 */
export function m1Lines(suite: Suite): string[] {
  const P = PROGRESS_CRITERIA;
  const lines: string[] = [];
  const marteler = suite[M1_MARTELER]!;
  for (const label of [M1_REFLECHIE, M1_MARTELER, M1_LENT]) {
    const s = suite[label]!;
    const n = s.reports.length;
    const ticks = s.reports[0]!.ticks;
    const sum = (pick: (r: ProgressReport) => number): number =>
      s.reports.reduce((a, r) => a + pick(r), 0);
    /** Somme d'argent en Decimal, convertie en nombre pour l'affichage seulement. */
    const sumMoney = (pick: (r: ProgressReport) => Num): number =>
      s.reports.reduce((a, r) => a.add(pick(r)), num(0)).toNumber();
    const chains = sum((r) => r.chains) / n;
    const earned = sumEarned(s, 0, ticks);
    const perMinute = Array.from({ length: P.m1Minutes }, (_, k) =>
      fmt(sumEarned(s, k * TICKS_MIN, (k + 1) * TICKS_MIN) / n, 0),
    );
    lines.push(
      `${s.label} (${n} graines, moyennes par partie) : ${fmt(seconds(ticks) / chains, 2)} s par poupée, ${fmt(earned / sum((r) => r.chains), 2)} pièces par poupée, ${fmt(chains, 1)} poupées jouées`,
    );
    lines.push(
      `  pièces par minute, minutes 1 à ${P.m1Minutes} : ${perMinute.join(' / ')} ; total à 15:00 : ${fmt(earned / n, 0)} (${fmt(earned / n / SIM_PROGRESS.minutes, 0)} par minute)`,
    );
    lines.push(
      `  socle vide ${pct(sum((r) => idleShareBetween(r, 0, r.ticks)) / n)} · file pleine ${pct(sum((r) => r.queueFullTicks) / (n * ticks))} · trésors ${fmt(sum((r) => r.treasures) / n, 2)} · pièges ouverts ${fmt(sum((r) => r.trapsOpened) / n, 1)}, amendes payées ${fmt(sum((r) => r.finesPaid) / n, 1)} (${fmt(sumMoney((r) => r.finesTotal) / n, 0)} pièces) · renoncé cumulé ${fmt(sumMoney((r) => r.forgoneTotal) / n, 0)} pièces (${fmt(sum((r) => r.forgoneCount) / n, 1)} fois)`,
    );
    if (s !== marteler) {
      lines.push(
        `  rapport par graine à marteler, 15:00 : ${ratioSpread(s, marteler, 0, ticks)} ; minute 1 : ${ratioSpread(s, marteler, 0, TICKS_MIN)}`,
      );
    }
  }
  const reflechie = suite[M1_REFLECHIE]!;
  const belles = suite[M1_BELLES]!;
  const ticks = reflechie.reports[0]!.ticks;
  const byMinute = Array.from(
    { length: P.m1Minutes },
    (_, k) =>
      sumEarned(belles, k * TICKS_MIN, (k + 1) * TICKS_MIN) /
      sumEarned(reflechie, k * TICKS_MIN, (k + 1) * TICKS_MIN),
  );
  lines.push(
    `Pour information (sans seuil) : belles+ avec le profil réfléchie / réfléchie optimale+ : minutes 1 à ${P.m1Minutes} ${byMinute.map((x) => fmt(x, 3)).join(' / ')} ; 15:00 ${fmt(sumEarned(belles, 0, ticks) / sumEarned(reflechie, 0, ticks), 3)}`,
  );
  return lines;
}

/** Tableau d'une série : minutes des achats, gains cumulés, rythme, attente, usage de la loupe (médiane / pire graine). */
export function seriesLines(series: Series): string[] {
  const r = series.reports;
  const ids = [...SHOP.map((item) => item.id), GRANDE_BUY_ID];
  const buyCell = (id: string): string => {
    const values = r.map((x) => seconds(buyTick(x, id) ?? Infinity));
    return `${id} ${clock(median(values))}/${clock(worst(values))}`;
  };
  const unlockCell = (id: string): string => {
    const values = r.map((x) => seconds(x.unlocks[id] ?? Infinity));
    return `${id} ${clock(median(values))}/${clock(worst(values))}`;
  };
  const lines: string[] = [];
  lines.push(
    `${series.label} (${profileText(PLAYER_PROFILES[series.profile])}, ${series.policy}, ${series.reports.length} graines) :`,
  );
  lines.push(`  déblocages médiane/pire : ${ids.map(unlockCell).join(' · ')}`);
  lines.push(`  achats médiane/pire : ${ids.map(buyCell).join(' · ')}`);
  lines.push(
    `  argent non dépensé à 15:00 : médiane ${fmt(median(r.map((x) => x.finalMoney.toNumber())), 0)}, pire ${fmt(worst(r.map((x) => x.finalMoney.toNumber())), 0)} ; Grandes achetées (médiane) ${fmt(median(r.map((x) => x.grandeBought)), 0)}, poupées posées (médiane) ${fmt(median(r.map((x) => x.dollsPlaced)), 0)}`,
  );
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
  const uses = r.map((x) => x.paintUses);
  const painted = r.reduce(
    (s, x) => s + Object.values(x.paintedOutcomes).reduce((a, b) => a + b, 0),
    0,
  );
  const outcomes: Record<string, number> = {};
  for (const x of r)
    for (const [k, n] of Object.entries(x.paintedOutcomes)) outcomes[k] = (outcomes[k] ?? 0) + n;
  const gainPerPot =
    r.reduce((s, x) => s.add(x.paintedGain), num(0)).toNumber() / Math.max(1, painted);
  lines.push(
    `  peinture : ${fmt(median(uses), 0)} pots utilisés par partie (médiane), ${fmt(seconds(median(r.map((x) => x.paintFullTicks))), 0)} s passées avec le pot plein ; issues (20 parties) : ${
      Object.entries(outcomes)
        .map(([k, n]) => `${k} ${n}`)
        .join(', ') || 'aucune'
    } ; gain moyen d'une chaîne peinte (de la peinture à la fin) ${fmt(gainPerPot, 1)} pièces`,
  );
  const filled = r.map((x) => x.ordersFilled);
  const left = r.map((x) => x.ordersLeft);
  const byId: Record<string, { filled: number; left: number }> = {};
  for (const x of r) {
    for (const [id, s] of Object.entries(x.ordersById)) {
      const cell = (byId[id] ??= { filled: 0, left: 0 });
      cell.filled += s.filled;
      cell.left += s.left;
    }
  }
  lines.push(
    `  commandes : ${fmt(median(filled), 0)} remplies, ${fmt(median(left), 0)} parties par partie (médiane) ; par type (20 parties, remplies/parties) : ${
      Object.entries(byId)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, s]) => `${id} ${s.filled}/${s.left}`)
        .join(' ') || 'aucune'
    }`,
  );
  return lines;
}
