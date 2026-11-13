// Critères de l'étape 9 (fiche docs/mecaniques/etape-09.md §6) : parties dédoublées (Ch2 : les deux versions d'un carrefour ;
// P6' : ce que rapporte chaque nœud ; L2 : la loupe après l'Oreille fine), relevés de la banque (P8'), et les contrôles de
// S2 (Oreille fine), MA1 (maudites), V1'a et V1'b (vitrine et collectionneur), K3 (garder, imprimé). N'importe jamais render/ ni ui/.
import { salePrice } from '../core/doll.ts';
import { SUPERBE_NOTE } from '../core/collection.ts';
import {
  COLLECTOR,
  COPEAUX,
  CURSE,
  NOTES,
  PROGRESS_CRITERIA,
  SIM,
  SIM_PROGRESS,
  type CurseMalus,
} from '../data/balance.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import {
  fmt,
  median,
  pct,
  seconds,
  type ProgressCriterion,
  type Series,
} from './progressCriteria.ts';
import {
  expectedBetween,
  runProgress,
  cedeRule,
  type ProgressOptions,
  type ProgressReport,
} from './progress.ts';
import { optimalTable, shakeGainEarTable, shakeGainTable } from './strategies.ts';

const TICKS_MIN = TICKS_PER_SECOND * 60;

/** Une paire de parties dédoublées : avec le nœud, sans le nœud (mêmes graines, même partie jusqu'à son achat, puis plus d'achat). */
export interface ForkPair {
  readonly with: ProgressReport[];
  readonly without: ProgressReport[];
}

/** Toutes les parties dédoublées de l'étape 9. */
export interface ForkRuns {
  /** Avec / sans : R4, A4, C4 (V1 : seulement avec, pour compter ses cases). */
  readonly pairs: Readonly<Record<string, ForkPair>>;
  /** Le marteleur avec / sans A4. */
  readonly marteleurA4: ForkPair;
  /** Versions forcées des carrefours (l'autre version exclue), garde comprise : C3a, C3b, A5a, A5b. */
  readonly crossroads: Readonly<Record<string, ProgressReport[]>>;
}

/** Les nœuds dont on compare l'achat à son absence, et les carrefours dont on force chaque version. */
const PAIRED = ['R4', 'A4', 'C4'] as const;
const WITH_ONLY = ['V1'] as const;
const CROSSROADS = [
  ['C3a', 'C3b'],
  ['A5a', 'A5b'],
] as const;

/**
 * Lance les parties dédoublées (`SIM_PROGRESS.fork.seeds` graines chacune). Elles durent `SIM_PROGRESS.minutes` plus la durée de
 * la comparaison, pour qu'un achat tardif ait ses 10 minutes ; `only` : ne lance que les nœuds dont l'identifiant y figure.
 */
export function runForks(seed: number = SIM.seed, only?: readonly string[]): ForkRuns {
  const wanted = (id: string): boolean => only === undefined || only.includes(id);
  const minutes = SIM_PROGRESS.minutes + SIM_PROGRESS.fork.minutes;
  const seeds = SIM_PROGRESS.fork.seeds;
  const each = (extra: Partial<ProgressOptions>): ProgressReport[] =>
    Array.from({ length: seeds }, (_, k) =>
      runProgress({
        profile: 'pose',
        policy: 'optimale+',
        minutes,
        ...extra,
        seed: seed + k,
      }),
    );
  const pairs: Record<string, ForkPair> = {};
  for (const id of PAIRED) {
    if (!wanted(id)) continue;
    pairs[id] = {
      with: each({ fork: { id, buy: true } }),
      without: each({ fork: { id, buy: false } }),
    };
  }
  for (const id of WITH_ONLY) {
    if (wanted(id)) pairs[id] = { with: each({ fork: { id, buy: true } }), without: [] };
  }
  const marteleur = (buy: boolean): ProgressReport[] =>
    each({ profile: 'marteleur', policy: 'ouvrir', fork: { id: 'A4', buy } });
  const crossroads: Record<string, ProgressReport[]> = {};
  for (const [a, b] of CROSSROADS) {
    if (!wanted(a)) continue;
    crossroads[a] = each({ fork: { id: a, buy: true }, exclude: [b], keep: true });
    crossroads[b] = each({ fork: { id: b, buy: true }, exclude: [a], keep: true });
  }
  return {
    pairs,
    marteleurA4: wanted('A4')
      ? { with: marteleur(true), without: marteleur(false) }
      : { with: [], without: [] },
    crossroads,
  };
}

const windowTicks = SIM_PROGRESS.fork.minutes * TICKS_MIN;

/** Pièces espérées gagnées pendant les `fork.minutes` minutes qui suivent la séparation de la partie. */
function windowEarned(r: ProgressReport): number | null {
  return r.forkTick === null ? null : expectedBetween(r, r.forkTick, r.forkTick + windowTicks);
}

/** Gain relatif (somme sur les graines, avec / sans − 1) et nombre de graines comparées. */
function pairGain(pair: ForkPair): { gain: number; n: number } {
  let withSum = 0;
  let withoutSum = 0;
  let n = 0;
  pair.with.forEach((r, k) => {
    const a = windowEarned(r);
    const b = pair.without[k] === undefined ? null : windowEarned(pair.without[k]!);
    if (a === null || b === null) return;
    withSum += a;
    withoutSum += b;
    n++;
  });
  return { gain: withSum / withoutSum - 1, n };
}

/** Nombre d'événements (livraisons, peintures, maudites ouvertes) dans la fenêtre qui suit la séparation. */
function usePer5Min(r: ProgressReport, ticks: readonly number[]): number | null {
  if (r.forkTick === null) return null;
  const from = r.forkTick;
  const count = ticks.filter((t) => t > from && t <= from + windowTicks).length;
  return (count / SIM_PROGRESS.fork.minutes) * SIM_PROGRESS.usageMinutes;
}

const signed = (x: number): string => `${x >= 0 ? '+' : ''}${pct(x)}`;

/**
 * P6' (fiche §6) : parties dédoublées, 10 minutes après l'achat. R4 ≥ +3 % ; C4 entre +3 % et +12 % ; A4 ≥ 0 % pour le joueur
 * posé et au plus +2 % pour le marteleur ; V1 : au moins 3 cases pleines 10 minutes après son achat (médiane) ; C3a, C3b, A5a,
 * A5b : au moins un usage par 5 minutes (livraison, peinture) ; A4 : au moins une maudite ouverte par 5 minutes.
 */
export function checkP6(forks: ForkRuns): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const parts: { ok: boolean | null; text: string }[] = [];
  const range = (label: string, id: string, min: number, max?: number): void => {
    const pair = forks.pairs[id];
    if (pair === undefined) return;
    const { gain, n } = pairGain(pair);
    const ok = n > 0 && gain >= min && (max === undefined || gain <= max);
    const bound = max === undefined ? `≥ ${signed(min)}` : `entre ${signed(min)} et ${signed(max)}`;
    parts.push({
      ok,
      text: `${label} ${signed(gain)} (${bound}, ${n} graines) ${ok ? 'OK' : 'ÉCHEC'}`,
    });
  };
  range('R4', 'R4', P.earGainMin);
  range('C4', 'C4', P.collectorGainMin, P.collectorGainMax);
  range('A4 posé', 'A4', P.curseGainMin);
  if (forks.marteleurA4.with.length > 0) {
    const { gain, n } = pairGain(forks.marteleurA4);
    const ok = n > 0 && gain <= P.curseMarteleurMax;
    parts.push({
      ok,
      text: `A4 marteleur ${signed(gain)} (≤ ${signed(P.curseMarteleurMax)}, ${n} graines) ${ok ? 'OK' : 'ÉCHEC'}`,
    });
  }
  const v1 = forks.pairs['V1'];
  if (v1 !== undefined) {
    const cases = v1.with
      .filter((r) => r.forkTick !== null)
      .map((r) => r.vitrineSeries[Math.min(r.ticks, r.forkTick! + windowTicks)]!);
    const m = median(cases);
    const ok = cases.length > 0 && m >= P.vitrineCasesMin;
    parts.push({
      ok,
      text: `V1 cases pleines ${SIM_PROGRESS.fork.minutes} min après l'achat : médiane ${fmt(m, 1)} (≥ ${P.vitrineCasesMin}) ${ok ? 'OK' : 'ÉCHEC'}`,
    });
  }
  const usage = (
    label: string,
    reports: ProgressReport[] | undefined,
    pick: (r: ProgressReport) => readonly number[],
  ): void => {
    if (reports === undefined) return;
    const values = reports
      .map((r) => usePer5Min(r, pick(r)))
      .filter((x): x is number => x !== null);
    const m = median(values);
    const ok = values.length > 0 && m >= P.usagePer5MinMin;
    parts.push({
      ok,
      text: `${label} usages par 5 min : médiane ${fmt(m, 1)} (≥ ${P.usagePer5MinMin}) ${ok ? 'OK' : 'ÉCHEC'}`,
    });
  };
  usage('C3a livraisons', forks.crossroads['C3a'], (r) => r.deliverTicks);
  usage('C3b livraisons', forks.crossroads['C3b'], (r) => r.deliverTicks);
  usage('A5a peintures', forks.crossroads['A5a'], (r) => r.paintTicks);
  usage('A5b peintures', forks.crossroads['A5b'], (r) => r.paintTicks);
  usage('A4 maudites ouvertes', forks.pairs['A4']?.with, (r) => r.curseTicks);
  return {
    id: "P6'",
    title: `Chaque nœud rapporte (parties dédoublées avec / sans le nœud à son achat, ${SIM_PROGRESS.fork.minutes} min, pièces espérées, ${SIM_PROGRESS.fork.seeds} graines) : R4 ≥ + ${pct(P.earGainMin)} ; C4 entre + ${pct(P.collectorGainMin)} et + ${pct(P.collectorGainMax)} ; A4 ≥ 0 % posé et marteleur ≤ + ${pct(P.curseMarteleurMax)} ; V1 ≥ ${P.vitrineCasesMin} cases ; carrefours et A4 ≥ ${P.usagePer5MinMin} usage par 5 min`,
    ok: parts.length === 0 ? null : parts.every((p) => p.ok === true),
    detail: parts.map((p) => p.text).join(' ; '),
  };
}

/**
 * Ch2 (fiche §6) : pour chaque carrefour (C3 et A5), à l'instant de l'achat, partie dédoublée (la version a contre la version b,
 * mêmes graines, garde comprise), pièces espérées sur 10 minutes : |a − b| / max ≤ 15 % (somme des graines).
 */
export function checkCh2(forks: ForkRuns): ProgressCriterion {
  const parts: { ok: boolean; text: string }[] = [];
  for (const [a, b] of CROSSROADS) {
    const ra = forks.crossroads[a];
    const rb = forks.crossroads[b];
    if (ra === undefined || rb === undefined) continue;
    let sumA = 0;
    let sumB = 0;
    let n = 0;
    ra.forEach((r, k) => {
      const x = windowEarned(r);
      const y = rb[k] === undefined ? null : windowEarned(rb[k]!);
      if (x === null || y === null) return;
      sumA += x;
      sumB += y;
      n++;
    });
    const gap = Math.abs(sumA - sumB) / Math.max(sumA, sumB);
    const ok = n > 0 && gap <= PROGRESS_CRITERIA.crossroadsGapMax;
    parts.push({
      ok,
      text: `${a} / ${b} : ${fmt(sumA, 0)} contre ${fmt(sumB, 0)} pièces (écart ${pct(gap)}, ${n} graines) ${ok ? 'OK' : 'ÉCHEC'}`,
    });
  }
  return {
    id: 'Ch2',
    title: `Les deux versions d'un carrefour se valent : à l'achat, ${SIM_PROGRESS.fork.minutes} min en partie dédoublée (garde comprise), |a − b| / max ≤ ${pct(PROGRESS_CRITERIA.crossroadsGapMax)} (pièces espérées, somme de ${SIM_PROGRESS.fork.seeds} graines)`,
    ok: parts.length === 0 ? null : parts.every((p) => p.ok),
    detail: parts.map((p) => p.text).join(' ; '),
  };
}

/**
 * P8' (fiche §6) : relevés à 5, 10, … 35 minutes tant qu'il reste un nœud : (a) un nœud visible non acheté coûte plus que la banque
 * (la médiane des graines le fait à chaque relevé) ; (b) la banque vaut moins de 5 minutes de revenu à au moins 80 % des relevés
 * (médiane des graines, posé).
 */
export function checkP8(pose: Series): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const savingShare: number[] = [];
  const poorShare: number[] = [];
  for (const r of pose.reports) {
    if (r.checkpoints.length === 0) continue;
    savingShare.push(r.checkpoints.filter((c) => c.saving).length / r.checkpoints.length);
    const poor = r.checkpoints.filter((c) => c.money < P.bankMinutes * c.rate);
    poorShare.push(poor.length / r.checkpoints.length);
  }
  const marks = SIM_PROGRESS.checkpointMinutes.map((m) => {
    const cells = pose.reports.flatMap((r) => r.checkpoints.filter((c) => c.minute === m));
    if (cells.length === 0) return `${m} min : plus de nœud`;
    const bank = median(cells.map((c) => c.money));
    const rate = median(cells.map((c) => c.rate));
    return `${m} min : banque ${fmt(bank, 0)} / revenu ${fmt(rate, 0)} par min (${fmt(bank / rate, 1)} min)`;
  });
  const okA = savingShare.length > 0 && median(savingShare) >= 1;
  const okB = poorShare.length > 0 && median(poorShare) >= P.bankShareMin;
  return {
    id: "P8'",
    title: `Il y a toujours de quoi épargner : à chaque relevé (5, 10 … ${SIM_PROGRESS.minutes} min) tant qu'il reste un nœud, (a) un nœud visible coûte plus que la banque, (b) la banque vaut < ${P.bankMinutes} min de revenu à ≥ ${pct(P.bankShareMin)} des relevés (posé, médiane des graines)`,
    ok: okA && okB,
    detail: `(a) part des relevés avec un nœud plus cher que la banque : médiane ${pct(median(savingShare))}, pire graine ${pct(Math.min(...savingShare))} ${okA ? 'OK' : 'ÉCHEC'} ; (b) part des relevés avec banque < ${P.bankMinutes} min : médiane ${pct(median(poorShare))} ${okB ? 'OK' : 'ÉCHEC'} ; ${marks.join(' ; ')}`,
  };
}

/**
 * S2 (statique, fiche §6) : sur les cases (couche, note) des couches 1 à 4, au moins 3 où secouer avec l'Oreille fine rapporte au
 * moins `earMoreThanShake` pièces de plus que R3 seul, et au moins 3 où non.
 */
export function checkS2(): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const table = optimalTable();
  const ear = shakeGainEarTable(table);
  const plain = shakeGainTable(table);
  const cells = ear.flatMap((row, l) =>
    row.map((g, n) => ({
      layer: l + 1,
      note: n + 1,
      more: g.sub(plain[l]![n]!).toNumber(),
    })),
  );
  const yes = cells.filter((c) => c.more >= P.earMoreThanShake);
  const no = cells.filter((c) => c.more < P.earMoreThanShake);
  return {
    id: 'S2',
    title: `L'Oreille fine est un choix : sur les ${cells.length} cases (couche, note), ≥ ${P.earCellsYesMin} où secouer rapporte ≥ ${P.earMoreThanShake} pièces de plus qu'avec R3 seul et ≥ ${P.earCellsNoMin} où non (calcul statique)`,
    ok: yes.length >= P.earCellsYesMin && no.length >= P.earCellsNoMin,
    detail: `${yes.length} cases où R4 ajoute ≥ ${P.earMoreThanShake} : ${yes.map((c) => `c${c.layer} ${NOTES[c.note - 1]!.name} +${fmt(c.more)}`).join(', ') || 'aucune'} ; ${no.length} où non (plus grand écart de ces cases : +${fmt(Math.max(...no.map((c) => c.more)))})`,
  };
}

/** Coût mesuré d'un malus : moyenne (pièces espérées en moins sur `SIM_PROGRESS.malusProbe.windowMinutes` minutes) et selon la commande en cours. */
export interface MalusCost {
  readonly kind: CurseMalus;
  readonly mean: number;
  readonly n: number;
  readonly byOrder: Readonly<Record<'none' | 'order' | 'golden', { mean: number; n: number }>>;
}

/**
 * Coût de chaque malus de maudite (fiche §1.4, §6 « coût de chaque malus mesuré par partie dédoublée ») : la même partie du joueur
 * posé avec et sans le malus lancé aux minutes de `SIM_PROGRESS.malusProbe` (même graine, même instant), pièces espérées gagnées
 * pendant les minutes qui suivent ; moyenne sur les graines. Sert à régler `SIM_PROGRESS.malusCost`.
 */
export function measureMalusCosts(
  seed: number = SIM.seed,
  seeds: number = SIM_PROGRESS.fork.seeds,
): MalusCost[] {
  const { windowMinutes, atMinutes } = SIM_PROGRESS.malusProbe;
  const window = windowMinutes * TICKS_MIN;
  const costs = new Map<CurseMalus, { diff: number; order: 'none' | 'order' | 'golden' }[]>();
  for (const kind of CURSE.malusOrder) costs.set(kind, []);
  for (const minute of atMinutes) {
    const tick = minute * TICKS_MIN;
    const minutes = minute + windowMinutes;
    for (let k = 0; k < seeds; k++) {
      const base = { seed: seed + k, profile: 'pose', policy: 'optimale+', minutes } as const;
      const control = runProgress(base);
      const kept = expectedBetween(control, tick, tick + window);
      for (const kind of CURSE.malusOrder) {
        const probed = runProgress({ ...base, probe: { kind, tick } });
        costs.get(kind)!.push({
          diff: kept - expectedBetween(probed, tick, tick + window),
          order: probed.probeOrder ?? 'none',
        });
      }
    }
  }
  const mean = (xs: number[]): number =>
    xs.length === 0 ? NaN : xs.reduce((a, b) => a + b, 0) / xs.length;
  return CURSE.malusOrder.map((kind) => {
    const list = costs.get(kind)!;
    const split = (order: 'none' | 'order' | 'golden'): { mean: number; n: number } => {
      const part = list.filter((c) => c.order === order).map((c) => c.diff);
      return { mean: mean(part), n: part.length };
    };
    return {
      kind,
      mean: mean(list.map((c) => c.diff)),
      n: list.length,
      byOrder: { none: split('none'), order: split('order'), golden: split('golden') },
    };
  });
}

/** MA1 : le joueur simulé ouvre entre 40 % et 90 % des maudites (ni toujours, ni jamais). */
export function checkMA1(pose: Series, costs?: readonly MalusCost[]): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const seen = pose.reports.reduce((s, r) => s + r.cursesSeen, 0);
  const opened = pose.reports.reduce((s, r) => s + r.cursesOpened, 0);
  const share = seen === 0 ? NaN : opened / seen;
  return {
    id: 'MA1',
    title: `Une maudite est un choix : la politique simulée en ouvre entre ${pct(P.curseOpenShareMin)} et ${pct(P.curseOpenShareMax)} (posé, ${pose.reports.length} graines)`,
    ok: seen === 0 ? null : share >= P.curseOpenShareMin && share <= P.curseOpenShareMax,
    detail:
      `${opened} maudites ouvertes sur ${seen} vues (${pct(share)}) ; coûts utilisés par la politique : loupe ${SIM_PROGRESS.malusCost.loupe}, pinceau ${SIM_PROGRESS.malusCost.pinceau} (+ ${SIM_PROGRESS.malusCost.pinceauGolden} avec une commande dorée), clients ${SIM_PROGRESS.malusCost.clients} (+ ${SIM_PROGRESS.malusCost.clientsGolden} avec une commande dorée)` +
      (costs === undefined
        ? ''
        : ` ; coûts mesurés (parties dédoublées, ${SIM_PROGRESS.malusProbe.windowMinutes} min après le malus, à ${SIM_PROGRESS.malusProbe.atMinutes.join(', ')} min) : ${costs
            .map(
              (c) =>
                `${c.kind} ${fmt(c.mean, 0)} (${c.n} paires ; sans commande ${fmt(c.byOrder.none.mean, 0)} sur ${c.byOrder.none.n}, avec ${fmt(c.byOrder.order.mean, 0)} sur ${c.byOrder.order.n}, dorée ${fmt(c.byOrder.golden.mean, 0)} sur ${c.byOrder.golden.n})`,
            )
            .join(' ; ')}`),
  };
}

/**
 * V1'a (statique, fiche §6) : la règle « céder si (mult − 1) × prix(L) ≥ K_c × e^(−r_L × τ) » (r_L mesuré au simulateur, posé ;
 * τ = minutes restantes) : au moins une couche cédée à τ = 30 et à τ = 5, au moins une refusée aux deux, au moins deux dont la
 * décision change entre les deux.
 */
export function checkV1a(pose: Series): ProgressCriterion {
  const P = PROGRESS_CRITERIA;
  const minutes = pose.reports[0]!.ticks / TICKS_MIN;
  const [far, near] = P.collectorTaus;
  const layers = [1, 2, 3, 4, 5].map((layer) => {
    const seen = pose.reports.reduce((s, r) => s + r.superbeSeen[layer - 1]!, 0);
    const rate = seen / pose.reports.length / minutes;
    return {
      layer,
      rate,
      far: cedeRule(layer, far, rate),
      near: cedeRule(layer, near, rate),
      gain: salePrice(layer, SUPERBE_NOTE).toNumber() * (COLLECTOR.mult - 1),
    };
  });
  const both = layers.filter((l) => l.far && l.near);
  const never = layers.filter((l) => !l.far && !l.near);
  const changes = layers.filter((l) => l.far !== l.near);
  const ok = both.length >= 1 && never.length >= 1 && changes.length >= 2;
  const text = (l: (typeof layers)[number]): string =>
    `c${l.layer} (${fmt(l.rate, 2)} par min, gain ${fmt(l.gain, 0)}) τ=${far} ${l.far ? 'céder' : 'garder'}, τ=${near} ${l.near ? 'céder' : 'garder'}`;
  return {
    id: "V1'a",
    title: `Céder ou garder, selon la couche et le temps : K_c = ${SIM_PROGRESS.copeauCoinValue}, τ = ${far} et ${near} min ; ≥ 1 couche cédée aux deux, ≥ 1 refusée aux deux, ≥ 2 dont la décision change`,
    ok,
    detail: `${layers.map(text).join(' ; ')} ; cédées aux deux : ${both.map((l) => `c${l.layer}`).join(', ') || 'aucune'}, refusées aux deux : ${never.map((l) => `c${l.layer}`).join(', ') || 'aucune'}, décision qui change : ${changes.map((l) => `c${l.layer}`).join(', ') || 'aucune'}`,
  };
}

/** V1'b (imprimé) : cases pleines à la fin, par couche (part des graines), et copeaux comptés. */
export function checkV1b(pose: Series): ProgressCriterion {
  const n = pose.reports.length;
  const [l5min, l5max] = PROGRESS_CRITERIA.vitrineLayer5Share;
  const byLayer = [0, 1, 2, 3, 4].map(
    (k) => pose.reports.filter((r) => r.vitrineFinal[k] === true).length / n,
  );
  return {
    id: "V1'b",
    title: `Vitrine à ${SIM_PROGRESS.minutes}:00 (imprimé) : cases pleines par couche, part des graines ; couches 1 à 3 presque toujours, couche 5 dans ${pct(l5min)} à ${pct(l5max)}`,
    ok: true,
    detail: `${byLayer.map((s, k) => `c${k + 1} ${pct(s)}`).join(' · ')} ; copeaux comptés (médiane) ${fmt(median(pose.reports.map((r) => r.copeaux)), 1)}, dont pièces ⌊√(${fmt(median(pose.reports.map((r) => r.earnedWorld)), 0)} / ${COPEAUX.coinDivisor})⌋ ; offres du collectionneur (médiane) ${fmt(median(pose.reports.map((r) => r.offers)), 1)}, cédées ${fmt(median(pose.reports.map((r) => r.ceded)), 1)}`,
  };
}

/** L2 : après l'Oreille fine, la loupe est pleine au plus la moitié du temps (posé). Repli : Oreille fine = « tic-tac » seulement. */
export function checkL2(pose: Series): ProgressCriterion {
  const shares = pose.reports
    .map((r) => {
      const t = r.buys.find((b) => b.id === 'R4')?.tick;
      if (t === undefined || t >= r.ticks) return null;
      return (r.loupeFullSeries[r.ticks]! - r.loupeFullSeries[t]!) / (r.ticks - t);
    })
    .filter((x): x is number => x !== null);
  const m = median(shares);
  return {
    id: 'L2',
    title: `La loupe garde son rôle : après R4, loupe pleine ≤ ${pct(PROGRESS_CRITERIA.loupeFullAfterEarMax)} du temps (posé, médiane)`,
    ok: shares.length === 0 ? null : m <= PROGRESS_CRITERIA.loupeFullAfterEarMax,
    detail: `médiane ${pct(m)}, pire graine ${pct(Math.max(...shares))} (${shares.length} graines ont acheté R4) ; repli si ÉCHEC : l'Oreille fine n'ajoute que « tic-tac »`,
  };
}

/** K3 (imprimé) : part des poupées gardées livrées, attente moyenne au coin, part du gain venue des commandes taillées. */
export function checkK3(keepWith: ProgressReport[]): ProgressCriterion {
  const kept = keepWith.reduce((s, r) => s + r.kept, 0);
  const delivered = keepWith.reduce((s, r) => s + r.keptDelivered, 0);
  const waits = keepWith.flatMap((r) => r.keepWaits);
  const wait = waits.length === 0 ? NaN : waits.reduce((a, b) => a + b, 0) / waits.length;
  const earned = keepWith.reduce((s, r) => s + r.earned[r.ticks]!, 0);
  const tailored = keepWith.reduce((s, r) => s + r.tailoredGain.toNumber(), 0);
  const deliveredGain = keepWith.reduce((s, r) => s + r.deliveryGain.toNumber(), 0);
  return {
    id: 'K3',
    title:
      'Garder (imprimé) : part des gardées livrées, attente moyenne au coin, part du gain venue des commandes taillées',
    ok: true,
    detail: `${delivered} livrées sur ${kept} gardées (${pct(kept === 0 ? NaN : delivered / kept)}) ; attente moyenne au coin ${fmt(seconds(wait), 1)} s ; gain des commandes taillées ${fmt(tailored, 0)} sur ${fmt(deliveredGain, 0)} livrés (${pct(deliveredGain === 0 ? NaN : tailored / deliveredGain)}) et sur ${fmt(earned, 0)} gagnés (${pct(tailored / earned)})`,
  };
}

/** Tous les critères de l'étape 9 qui ne tiennent pas dans `checkProgressCriteria`. */
export function checkEtape9(
  suite: Record<string, Series>,
  forks: ForkRuns | undefined,
  keepWith: ProgressReport[] | undefined,
  malusCosts?: readonly MalusCost[],
): ProgressCriterion[] {
  const out: ProgressCriterion[] = [];
  const pose = suite['pose'];
  if (forks !== undefined) {
    out.push(checkCh2(forks));
    out.push(checkP6(forks));
  }
  if (pose !== undefined) {
    out.push(
      checkP8(pose),
      checkL2(pose),
      checkMA1(pose, malusCosts),
      checkV1a(pose),
      checkV1b(pose),
    );
  }
  out.push(checkS2());
  if (keepWith !== undefined) out.push(checkK3(keepWith));
  return out;
}
