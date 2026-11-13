// Critères de la progression (fiche docs/mecaniques/arbre-de-competences.md §10, étape 8) et suite de parties qui les mesure :
// P1, P2' (écart entre nœuds façon de jouer), Ch1 (fenêtre de choix), P3, M1 (a à d), M2, A0 et A1 (règle d'arrivée), D2 (Deux
// mains), S1 (secouer), G1 (la Grande), Contrôle R3, P7 (loupe, commandes, peinture). Les critères P5, P6, P8 et G2 de la boutique
// sont supprimés (P6' et P8' arrivent à l'étape 9). « non évalué » reste possible pour D1 et D2 quand les parties de comparaison manquent.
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
  GRANDE,
  GRANDE_ID,
  GUARD_ID,
  ORDERS_ID,
  PAINT_ID,
  TREE,
  TWO_HANDS_ID,
} from '../data/tree.ts';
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
  type BuyPolicy,
} from './progress.ts';
import type { RunReport } from './run.ts';
import {
  bestValue,
  blindOpenValue,
  fixedNames,
  noteOnlyNames,
  optimalTable,
  peekGainTable,
  shakeGainTable,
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

/** Identifiant de la 1re Grande dans la liste des achats d'une partie (`ProgressReport.buys`) : le nœud A3 ; les suivantes sont `grande`. */
export const GRANDE_BUY_ID = GRANDE_ID;
/** Identifiant des Grandes suivantes dans la liste des achats : une Grande offerte à la fin de la précédente, hors de l'arbre. */
export const LATER_GRANDE_ID = 'grande';
/** Les nœuds « façon de jouer » (tous sauf les chiffres N) : ils comptent pour P2'. */
export const NOVELTIES: readonly string[] = TREE.filter((node) => node.nature !== 'N').map(
  (node) => node.id,
);

/**
 * Les nœuds « façon de jouer » par groupe : un carrefour (C3a / C3b, A5a / A5b) ne fait qu'un seul groupe, puisqu'on n'achète
 * qu'une des deux versions. Pour P2', le groupe est acheté dès que l'une des deux l'est.
 */
export const NOVELTY_GROUPS: readonly (readonly string[])[] = (() => {
  const groups: string[][] = [];
  for (const node of TREE.filter((n) => n.nature !== 'N')) {
    const sibling = groups.find(
      (g) => node.exclusiveWith !== undefined && g.includes(node.exclusiveWith),
    );
    if (sibling !== undefined) sibling.push(node.id);
    else groups.push([node.id]);
  }
  return groups;
})();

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

/** Séries de l'impression A1 : le marteleur sans Deux mains, et le même qui déplace chaque poupée sur le feutre avant de l'ouvrir. */
export const A1_BASE = 'marteleur sans deux mains';
export const A1_MOVED = 'marteleur déplace';

/** Étiquettes des séries de M1 (fiche §R1.3) : 100 graines chacune. */
export const M1_REFLECHIE = 'M1 réfléchie';
export const M1_MARTELER = 'M1 marteler';
export const M1_LENT = 'M1 lent';
export const M1_BELLES = 'M1 réfléchie belles+';

/** Étiquettes des séries « branche d'abord » (information, sans seuil). */
export const BRANCH_SERIES = ['regard', 'mains', 'clients', 'audace'] as const;
export const branchLabel = (branch: (typeof BRANCH_SERIES)[number]): string =>
  `pose, ${branch} d'abord`;

/**
 * Lance les séries utilisées par les critères (20 graines chacune, 100 pour M1). `only` : ne lance que ces séries (option
 * `--only` du simulateur).
 */
export function runSuite(seed: number = SIM.seed, only?: readonly string[]): Suite {
  const make = (
    label: string,
    profile: ProfileName,
    policy: Policy,
    extra: {
      exclude?: readonly string[];
      moveAll?: boolean;
      seeds?: number;
      buyPolicy?: BuyPolicy;
    } = {},
  ): Series | null => {
    if (only !== undefined && !only.includes(label)) return null;
    const { seeds, ...options } = extra;
    return {
      label,
      profile,
      policy,
      reports: runSeeds({ profile, policy, ...options }, seed, seeds),
    };
  };
  const m1 = { seeds: SIM_PROGRESS.m1Seeds };
  const noHands = { exclude: [TWO_HANDS_ID] };
  const series = [
    make('pose', 'pose', 'optimale+'),
    make('lent', 'lent', 'optimale+'),
    make('presse', 'presse', 'optimale+'),
    make('humain', 'humain', 'optimale+'),
    make('marteleur', 'marteleur', 'ouvrir'),
    make(A1_BASE, 'marteleur', 'ouvrir', noHands),
    make(A1_MOVED, 'marteleur', 'ouvrir', { ...noHands, moveAll: true }),
    ...BRANCH_SERIES.map((branche) =>
      make(branchLabel(branche), 'pose', 'optimale+', { buyPolicy: { branche } }),
    ),
    make(M1_REFLECHIE, 'reflechie', 'optimale+', m1),
    make(M1_MARTELER, 'marteleur', 'ouvrir', m1),
    make(M1_LENT, 'lent', 'optimale+', m1),
    make(M1_BELLES, 'reflechie', 'belles+', m1),
  ].filter((s): s is Series => s !== null);
  return Object.fromEntries(series.map((s) => [s.label, s]));
}

/** Parties de D2 (Deux mains) : le même joueur avec et sans le nœud M3, aucun achat, pour mesurer sa cadence. */
export interface TwoHandsRuns {
  readonly reflechie: { readonly without: ProgressReport[]; readonly with: ProgressReport[] };
  readonly marteleur: { readonly without: ProgressReport[]; readonly with: ProgressReport[] };
}

export function runTwoHands(seed: number = SIM.seed): TwoHandsRuns {
  const { minutes, seeds } = SIM_PROGRESS.d2;
  const each = (profile: ProfileName, policy: Policy, owned: readonly string[]): ProgressReport[] =>
    Array.from({ length: seeds }, (_, k) =>
      runProgress({ seed: seed + k, profile, policy, minutes, noBuy: true, owned }),
    );
  return {
    reflechie: {
      without: each('reflechie', 'optimale+', [GUARD_ID]),
      with: each('reflechie', 'optimale+', [GUARD_ID, TWO_HANDS_ID]),
    },
    marteleur: {
      without: each('marteleur', 'ouvrir', [GUARD_ID]),
      with: each('marteleur', 'ouvrir', [GUARD_ID, TWO_HANDS_ID]),
    },
  };
}

/** Parties de K1 et K2 : le joueur réfléchi, avec M1 et C1 donnés, avec la politique de garde ou sans. */
export interface KeepRuns {
  readonly with: ProgressReport[];
  readonly without: ProgressReport[];
}

export function runKeep(seed: number = SIM.seed): KeepRuns {
  const { minutes, seeds } = SIM_PROGRESS.keep;
  const each = (keep: boolean): ProgressReport[] =>
    Array.from({ length: seeds }, (_, k) =>
      runProgress({
        seed: seed + k,
        profile: 'reflechie',
        policy: 'optimale+',
        minutes,
        noBuy: true,
        owned: [ORDERS_ID, GUARD_ID],
        keep,
      }),
    );
  return { with: each(true), without: each(false) };
}

/**
 * Achats d'une partie dans l'ordre, avec 0 devant (le début) : sert aux écarts entre deux achats. Par défaut, les achats
 * de la boutique seulement (P3 est inchangé) ; `withGrande` y ajoute les Grandes (la 2e arrive 40 poupées après la 1re).
 */
export function buyGaps(report: ProgressReport, withGrande = false): number[] {
  const ticks = [
    0,
    ...report.buys.filter((b) => withGrande || b.id !== LATER_GRANDE_ID).map((b) => b.tick),
  ];
  const gaps: number[] = [];
  for (let i = 1; i < ticks.length; i++) gaps.push(ticks[i]! - ticks[i - 1]!);
  return gaps;
}

export const seconds = (ticks: number): number => ticks / TICKS_PER_SECOND;
export const fmt = (x: number, digits = 1): string =>
  Number.isFinite(x) ? x.toFixed(digits) : '—';
export const pct = (x: number): string => `${fmt(x * 100, 1)} %`;
export const clock = (s: number): string =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '—';

/** Pièces `reel`les (celles que le joueur voit) ou `espere`es (la Grande lue compte son résultat espéré, §R3.2). */
type Kind = 'reel' | 'espere';
const between = (kind: Kind, r: ProgressReport, from: number, to: number): number =>
  kind === 'reel' ? earnedBetween(r, from, to) : expectedBetween(r, from, to);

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
  const sliceTicks = P.m1SliceMinutes * TICKS_MIN;
  const slices = Array.from({ length: Math.floor(end / sliceTicks) }, (_, k) => {
    const r = sumEarned(reflechie, k * sliceTicks, (k + 1) * sliceTicks);
    const m = sumEarned(marteler, k * sliceTicks, (k + 1) * sliceTicks);
    return { from: k * P.m1SliceMinutes, reflechie: r, marteler: m, ratio: r / m };
  });
  // Impression seulement (§R3.2) : les mêmes rapports en pièces espérées.
  const expectedA = sumEarned(reflechie, 0, end, 'espere') / sumEarned(marteler, 0, end, 'espere');
  const expectedC = sumEarned(lent, 0, end, 'espere') / sumEarned(marteler, 0, end, 'espere');
  return [
    {
      id: 'M1a',
      title: `Marteler ne paie pas : pièces gagnées à ${SIM_PROGRESS.minutes}:00, réfléchie ≥ ${P.m1TotalMin} × marteler (somme sur ${seeds} graines)`,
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
      id: 'M1d',
      title: `Marteler ne paie pas, tranche par tranche : de 0 à ${SIM_PROGRESS.minutes}:00, dans chaque tranche de ${P.m1SliceMinutes} min, réfléchie ≥ ${P.m1MinuteMin} × marteler (même politique d'achat)`,
      ok: slices.every((s) => s.ratio >= P.m1MinuteMin),
      detail: slices
        .map(
          (s) =>
            `min ${s.from}–${s.from + P.m1SliceMinutes} : ${fmt(s.reflechie, 0)} / ${fmt(s.marteler, 0)} = ${fmt(s.ratio, 3)} ${s.ratio >= P.m1MinuteMin ? 'OK' : 'ÉCHEC'}`,
        )
        .join(' ; '),
    },
    {
      id: 'M1c',
      title: `Lecteur lent (${frDecimal(PLAYER_PROFILES.lent.decisionSeconds)} s) : pièces gagnées à ${SIM_PROGRESS.minutes}:00, lent + optimale+ ≥ ${P.m1LentMin} × marteler`,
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

/**
 * H1 (étape 8, joueur-critique) : le profil `humain` (décide en 2,5 s, 362 pièces par minute mesurées sur 12 min) achète la
 * Grande (A3, la 1re) avant `humainGrandeMinutes`, médiane des graines. Imprime son revenu et ses achats pour information.
 */
export function checkHumain(series: Series): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const grandeAt = series.reports.map((r) => seconds(buyTick(r, GRANDE_BUY_ID) ?? Infinity));
  const limit = P.humainGrandeMinutes * 60;
  const perMinute = median(series.reports.map((r) => earnedBetween(r, 0, 12 * TICKS_MIN) / 12));
  const gaps = series.reports.map((r) => seconds(worst(buyGaps(r))));
  const buys = ['R1', 'C1', 'R2', 'M1', 'A1', 'A3', 'R3', 'M3', 'A2'].map((id) => {
    const values = series.reports.map((r) => seconds(buyTick(r, id) ?? Infinity));
    return `${id} ${clock(median(values))}`;
  });
  return {
    id: 'H1',
    title: `Joueur humain (${frDecimal(PLAYER_PROFILES.humain.decisionSeconds)} s par décision) : la Grande achetée avant ${P.humainGrandeMinutes}:00 (médiane des graines)`,
    ok: median(grandeAt) < limit,
    detail: `A3 médiane ${clock(median(grandeAt))}, pire ${clock(worst(grandeAt))} ; ${fmt(perMinute, 0)} pièces par minute sur 12 min ; plus grand écart entre achats : médiane ${clock(median(gaps))}, pire ${clock(worst(gaps))} ; achats médiane : ${buys.join(' · ')}`,
  };
}

export function checkProgressCriteria(
  suite: Suite,
  variants?: PaintVariants,
  baseReports?: Record<string, RunReport>,
  hands?: TwoHandsRuns,
  keeps?: KeepRuns,
): ProgressCriterion[] {
  const out: ProgressCriterion[] = suite[M1_REFLECHIE] === undefined ? [] : [...checkM1(suite)];
  if (baseReports !== undefined) out.push(checkM2(baseReports));
  const P = PROGRESS_CRITERIA;
  const pose = suite['pose']!;
  const lent = suite['lent']!;
  const presse = suite['presse']!;
  const marteleur = suite['marteleur']!;
  const end = `${SIM_PROGRESS.minutes}:00`;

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

  // P2' : écart entre deux nœuds « façon de jouer » (tous sauf les chiffres N), de 0 à la fin de la partie simulée.
  const noveltyGaps = (s: Series): number[] => s.reports.map((r) => seconds(noveltyGap(r)));
  const poseGaps = noveltyGaps(pose);
  const lentGaps = noveltyGaps(lent);
  const noveltyCell = (s: Series): string =>
    NOVELTY_GROUPS.map((group) => {
      const values = s.reports.map((r) => seconds(groupTick(r, group) ?? Infinity));
      return `${group.join('/')} ${clock(median(values))}/${clock(worst(values))}`;
    }).join(' · ');
  const sameNature = sameNatureInARow();
  const okP2 =
    worst(poseGaps) <= P.noveltyGapSeconds &&
    worst(lentGaps) <= P.noveltyGapSeconds &&
    sameNature.length === 0;
  out.push({
    id: "P2'",
    title: `Nouveautés : écart ≤ ${clock(P.noveltyGapSeconds)} entre 0 et chaque nœud façon de jouer (tous sauf N), puis jusqu'à ${end} tant qu'il en reste un à acheter (pire graine, posé et lent) ; jamais deux nœuds de même nature à la suite sur le chemin « moins cher d'abord » (contrôle des données)`,
    ok: okP2,
    detail: `plus grand écart : posé ${clock(worst(poseGaps))} (médiane ${clock(median(poseGaps))}), lent ${clock(worst(lentGaps))} (médiane ${clock(median(lentGaps))}) ; même nature à la suite : ${sameNature.length === 0 ? 'aucune' : sameNature.join(', ')} ; achats médiane/pire — posé : ${noveltyCell(pose)} ; lent : ${noveltyCell(lent)}`,
  });

  // Ch1 : fenêtre de choix.
  const shares = pose.reports.map((r) => choiceShare(r));
  const okCh1 = median(shares) >= P.choiceShareMin;
  out.push({
    id: 'Ch1',
    title: `Fenêtre de choix : ≥ ${SIM_PROGRESS.ch1.minNodes} nœuds achetables dans les ${SIM_PROGRESS.ch1.windowMinutes} min de revenu suivantes, dans ≥ ${SIM_PROGRESS.ch1.minBranches} branches, ≥ ${pct(P.choiceShareMin)} du temps (posé, médiane des graines ; hors des instants où il reste moins de ${SIM_PROGRESS.ch1.minNodes} nœuds à posséder)`,
    ok: okCh1,
    detail: `posé : médiane ${pct(median(shares))}, pire graine ${pct(Math.min(...shares))} ; lent : médiane ${pct(median(lent.reports.map(choiceShare)))}`,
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
    title: `Attente sans choix : (a) plus longue attente continue établi vide ≤ ${fmt(interval + P.idleMarginSeconds)} s, tous profils ; (b) écart entre deux achats (tout nœud, la 1re Grande comprise) ≤ ${clock(P.buyGapPoseSeconds)} (posé, médiane) et ≤ ${clock(P.buyGapLentSeconds)} (lent, pire)`,
    ok: okA && okB,
    detail: `(a) ${longest.map((l) => `${l.label} ${fmt(l.seconds)} s`).join(', ')} ${okA ? 'OK' : 'ÉCHEC'} ; (b) posé ${clock(poseGap)}, lent ${clock(lentGap)} ${okB ? 'OK' : 'ÉCHEC'}`,
  });

  // H1 : le joueur humain mesuré achète la Grande avant 10:00 (médiane).
  const humain = suite['humain'];
  if (humain !== undefined) out.push(checkHumain(humain));

  // A0 et A1 : règle d'arrivée (fiche arbre-de-competences.md §2.4), voir `arrivalLines` et `checkA1`.
  out.push(checkA1(suite));

  // D2 : Deux mains.
  if (hands !== undefined) out.push(checkTwoHands(hands));

  // K1 et K2 : garder rapporte.
  if (keeps !== undefined) out.push(...checkKeep(keeps));

  // S1 : secouer (calcul statique).
  out.push(checkShake());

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

/**
 * Plus grand écart (ticks) entre deux nœuds « façon de jouer » achetés, en partant de 0. Le temps qui reste jusqu'à la fin de
 * la partie ne compte que s'il reste un tel nœud à acheter (une fois l'arbre fini, il n'y a plus de nouveauté à attendre).
 */
export function noveltyGap(report: ProgressReport): number {
  const bought = NOVELTY_GROUPS.map((group) => groupTick(report, group))
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b);
  const left = bought.length < NOVELTY_GROUPS.length;
  const instants = [0, ...bought, ...(left ? [report.ticks] : [])];
  let gap = 0;
  for (let i = 1; i < instants.length; i++) gap = Math.max(gap, instants[i]! - instants[i - 1]!);
  return gap;
}

/** Tick où le groupe (un nœud, ou les deux versions d'un carrefour) a été acheté : le plus tôt de ses membres, null si aucun. */
export function groupTick(report: ProgressReport, group: readonly string[]): number | null {
  const ticks = group.map((id) => buyTick(report, id)).filter((t): t is number => t !== null);
  return ticks.length === 0 ? null : Math.min(...ticks);
}

/** Part du temps où le choix existe (relevés Ch1 à 1 ou 0 ; ceux à 2 sont sans objet). */
export function choiceShare(report: ProgressReport): number {
  let good = 0;
  let counted = 0;
  for (const sample of report.choice) {
    if (sample === 2) continue;
    counted++;
    if (sample === 1) good++;
  }
  return counted === 0 ? 1 : good / counted;
}

/** Contrôle statique de P2' : les nœuds « façon de jouer » dans l'ordre des prix ne répètent jamais une nature à la suite. */
export function sameNatureInARow(): string[] {
  // Un carrefour ne compte qu'une fois (la version a) : les deux versions ont le même prix et la même nature.
  const path = TREE.filter(
    (node) =>
      node.nature !== 'N' && (node.exclusiveWith === undefined || node.id < node.exclusiveWith),
  ).sort((a, b) => a.price - b.price);
  const bad: string[] = [];
  for (let i = 1; i < path.length; i++) {
    if (path[i]!.nature === path[i - 1]!.nature) bad.push(`${path[i - 1]!.id}, ${path[i]!.id}`);
  }
  return bad;
}

/**
 * D2 (Deux mains, arbre §10) : avec M3, `reflechie` pose au moins `twoHandsReflechieMin` de poupées en plus par minute
 * (poupées posées sur le socle), `marteleur` au plus `twoHandsMarteleurMax` (somme sur les graines, mêmes graines avec et sans).
 */
export function checkTwoHands(hands: TwoHandsRuns): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const dolls = (list: ProgressReport[]): number => list.reduce((s, r) => s + r.dollsPlaced, 0);
  const gain = (pair: { without: ProgressReport[]; with: ProgressReport[] }): number =>
    dolls(pair.with) / dolls(pair.without) - 1;
  const r = gain(hands.reflechie);
  const m = gain(hands.marteleur);
  const second =
    hands.reflechie.with.reduce((s, x) => s + x.secondSocle, 0) / hands.reflechie.with.length;
  const ok = r >= P.twoHandsReflechieMin && m <= P.twoHandsMarteleurMax;
  return {
    id: 'D2',
    title: `Deux mains : poupées par minute avec M3, réfléchie ≥ + ${pct(P.twoHandsReflechieMin)}, marteleur ≤ + ${pct(P.twoHandsMarteleurMax)} (${SIM_PROGRESS.d2.seeds} graines de ${SIM_PROGRESS.d2.minutes} min, sans achat)`,
    ok,
    detail: `réfléchie ${dolls(hands.reflechie.without)} → ${dolls(hands.reflechie.with)} poupées posées (${r >= 0 ? '+' : ''}${pct(r)}, ${fmt(second, 1)} poupées posées au 2e socle par partie, aucun déplacement) ; marteleur ${dolls(hands.marteleur.without)} → ${dolls(hands.marteleur.with)} (${m >= 0 ? '+' : ''}${pct(m)})`,
  };
}

/**
 * K1 et K2 (Garder rapporte, arbre « Révision étape 8 ») : le joueur réfléchi avec M1 et C1 garde une poupée quand un client
 * la paiera nettement plus que ce qu'elle rapporte en continuant (`SIM_PROGRESS.keepMargin`), puis la livre (touche C).
 * K1 : au moins `keptDeliveredMin` des poupées gardées sont livrées (somme des graines). K2 : avec la garde, au moins
 * `keepGainMin` de pièces espérées en plus sur `SIM_PROGRESS.keep.minutes` min (mêmes nœuds, mêmes graines).
 */
export function checkKeep(runs: KeepRuns): ProgressCriterion[] {
  const P = PROGRESS_CRITERIA;
  const { minutes, seeds } = SIM_PROGRESS.keep;
  const kept = runs.with.reduce((s, r) => s + r.kept, 0);
  const delivered = runs.with.reduce((s, r) => s + r.keptDelivered, 0);
  const share = kept === 0 ? 0 : delivered / kept;
  const sum = (list: ProgressReport[]): number =>
    list.reduce((s, r) => s + expectedBetween(r, 0, r.ticks), 0);
  const gain = sum(runs.with) / sum(runs.without) - 1;
  return [
    {
      id: 'K1',
      title: `Garder : au moins ${pct(P.keptDeliveredMin)} des poupées gardées sont livrées (réfléchie, M1 + C1, ${seeds} graines de ${minutes} min, somme)`,
      ok: kept > 0 && share >= P.keptDeliveredMin,
      detail: `${delivered} livrées sur ${kept} gardées (${pct(share)}), ${fmt(kept / seeds, 1)} gardées par partie`,
    },
    {
      id: 'K2',
      title: `Garder : pièces espérées avec la garde ≥ + ${pct(P.keepGainMin)} sur ${minutes} min (réfléchie, M1 + C1, mêmes graines)`,
      ok: gain >= P.keepGainMin,
      detail: `${fmt(sum(runs.without), 0)} sans garde → ${fmt(sum(runs.with), 0)} avec (${gain >= 0 ? '+' : ''}${pct(gain)})`,
    },
  ];
}

/**
 * S1 (secouer, arbre §10, calcul statique) : sur les cases (couche, note) des couches 1 à 4, au moins `shakeCellsYesMin`
 * où secouer rapporte plus que son temps (`SIM_PROGRESS.shakeGainThreshold`) et au moins `shakeCellsNoMin` où il rapporte moins.
 */
export function checkShake(): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const threshold = SIM_PROGRESS.shakeGainThreshold;
  const cells = shakeGainTable(optimalTable()).flatMap((row, l) =>
    row.map((g, n) => ({ layer: l + 1, note: n + 1, gain: g.toNumber() })),
  );
  const yes = cells.filter((c) => c.gain >= threshold);
  const no = cells.filter((c) => c.gain < threshold);
  const text = (c: { layer: number; note: number; gain: number }): string =>
    `c${c.layer} ${NOTES[c.note - 1]!.name} ${fmt(c.gain)}`;
  return {
    id: 'S1',
    title: `Secouer est un choix : sur les ${cells.length} cases (couche, note) des couches 1 à ${LOUPE.lastPeekLayer}, ≥ ${P.shakeCellsYesMin} où le gain atteint ${fmt(threshold)} pièces (le temps du geste) et ≥ ${P.shakeCellsNoMin} où il reste en dessous (calcul statique)`,
    ok: yes.length >= P.shakeCellsYesMin && no.length >= P.shakeCellsNoMin,
    detail: `${yes.length} cases où secouer paie : ${yes.map(text).join(', ') || 'aucune'} ; ${no.length} où il ne paie pas`,
  };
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
  // Les profils jouent les MÊMES graines : leurs Grandes se ressemblent et ne sont pas des échantillons indépendants (n gonflé,
  // limite trop serrée : 3 graines de base sur 5 échouaient déjà avant l'étape 8). Quand la série de 100 graines de M1 est là, elle seule compte.
  const independent = suite[M1_REFLECHIE];
  const grandes =
    independent === undefined ? allGrandes(suite) : independent.reports.flatMap((r) => r.grandes);
  const diffs = grandes.filter((g) => g.finished).map((g) => g.real.sub(g.expected).toNumber());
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

/**
 * Impressions (sans seuil) : poupées posées, pièces réelles par poupée normale, minute où chaque nœud est proposé puis
 * acheté (médiane), et ce que font les gestes (secousses, poupées posées sur le feutre pour la 2e main).
 */
export function impressionLines(suite: Suite): string[] {
  const lines: string[] = [];
  const minutesCell = (values: number[]): string => clock(median(values.map(seconds)));
  lines.push(
    'Déblocage / achat des nœuds (médiane), poupées posées, pièces réelles par poupée normale :',
  );
  for (const label of ['pose', 'lent', 'presse']) {
    const s = suite[label]!;
    const dolls = s.reports.map((r) => r.dollsPlaced);
    const perDoll = s.reports.map((r) => {
      const grandeNet = r.grandes.reduce((a, g) => (g.finished ? a.add(g.real) : a), num(0));
      return (
        (earnedBetween(r, 0, r.ticks) - grandeNet.toNumber()) /
        Math.max(1, r.dollsPlaced - r.grandes.length)
      );
    });
    const cells = TREE.map(
      (node) =>
        `${node.id} ${minutesCell(s.reports.map((r) => r.unlocks[node.id] ?? Infinity))} / ${minutesCell(s.reports.map((r) => buyTick(r, node.id) ?? Infinity))}`,
    );
    lines.push(
      `  ${label} : ${fmt(median(dolls), 0)} poupées posées, ${fmt(median(perDoll), 2)} pièces par poupée normale, ${fmt(median(s.reports.map((r) => r.shakes)), 0)} secousses et ${fmt(median(s.reports.map((r) => r.secondSocle)), 0)} poupées au 2e socle par partie ; ${cells.join(' · ')}`,
    );
  }
  lines.push(
    "Politique « branche d'abord » (achats médiane/pire, plus grand écart entre deux nœuds façon de jouer) :",
  );
  for (const branch of BRANCH_SERIES) {
    const s = suite[branchLabel(branch)];
    if (s === undefined) continue;
    const gaps = s.reports.map((r) => seconds(noveltyGap(r)));
    const order = s.reports[0]!.buys.map((b) => `${b.id} ${clock(seconds(b.tick))}`).join(' ');
    lines.push(
      `  ${branch} d'abord : plus grand écart ${clock(median(gaps))} (pire ${clock(worst(gaps))}) ; 1re graine : ${order}`,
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

/**
 * A1 (arbre §2.4, 10) : déplacer ne donne aucune cadence. Le marteleur qui déplace chaque poupée sur le feutre avant de
 * l'ouvrir pose autant de poupées que le marteleur qui joue au socle, à `PROGRESS_CRITERIA.a1Gap` près (médiane des graines).
 */
export function checkA1(suite: Suite): ProgressCriterion {
  const dolls = (s: Series): number => median(s.reports.map((r) => r.dollsPlaced));
  const moved = suite[A1_MOVED]!;
  const base = suite[A1_BASE]!;
  const ratio = dolls(moved) / dolls(base);
  const ok = Math.abs(ratio - 1) <= PROGRESS_CRITERIA.a1Gap;
  return {
    id: 'A1',
    title: `Déplacer ne donne pas de cadence : marteleur qui déplace tout / marteleur au socle = 1 ± ${fmt(PROGRESS_CRITERIA.a1Gap * 100, 0)} % (poupées posées en ${SIM_PROGRESS.minutes} min, médiane, sans Deux mains)`,
    ok,
    detail: `${fmt(dolls(moved), 1)} / ${fmt(dolls(base), 1)} = ${fmt(ratio, 3)} (geste de déplacement instantané : le cas le plus favorable au déplacement)`,
  };
}

/**
 * A0 (arbre §10, impression sans seuil) : par profil, plus grand nombre de poupées fermées devant soi juste avant un départ
 * (hors celle qui part ; doit valoir 1), plus petit écart entre deux départs (doit valoir ≥ A), part du temps avec une
 * poupée qui attend derrière le socle (médiane des graines).
 */
export function arrivalLines(suite: Suite): string[] {
  const labels = ['pose', 'lent', 'presse', 'marteleur', A1_BASE, A1_MOVED, M1_REFLECHIE];
  return labels.map((label) => {
    const s = suite[label]!;
    const maxClosed = Math.max(...s.reports.map((r) => r.maxClosedAhead));
    const minGap = Math.min(...s.reports.map((r) => r.minDepartGap));
    const early = s.reports.reduce((sum, r) => sum + r.earlyDeparts, 0);
    const behind = median(s.reports.map((r) => r.behindTicks / r.ticks));
    return `A0 ${label.padEnd(16)} : poupées fermées devant soi avant un départ (max) ${maxClosed} ; écart minimal entre deux départs ${fmt(seconds(minGap), 2)} s (A = ${DELIVERY.intervalSeconds} s), départs avant A : ${early} ; poupée derrière le socle ${pct(behind)} du temps`;
  });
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
      `  établi vide ${pct(sum((r) => idleShareBetween(r, 0, r.ticks)) / n)} · poupée derrière le socle ${pct(sum((r) => r.behindTicks) / (n * ticks))} · trésors ${fmt(sum((r) => r.treasures) / n, 2)} · pièges ouverts ${fmt(sum((r) => r.trapsOpened) / n, 1)}, amendes payées ${fmt(sum((r) => r.finesPaid) / n, 1)} (${fmt(sumMoney((r) => r.finesTotal) / n, 0)} pièces) · renoncé cumulé ${fmt(sumMoney((r) => r.forgoneTotal) / n, 0)} pièces (${fmt(sum((r) => r.forgoneCount) / n, 1)} fois)`,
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
  const ids = [...TREE.map((node) => node.id), 'grande'];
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
  lines.push(`  proposés médiane/pire : ${ids.slice(0, -1).map(unlockCell).join(' · ')}`);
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
