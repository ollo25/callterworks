// Stratégies comparées par le simulateur (fiche §6.2). N'importe jamais render/ ni ui/.
import { cursedChainPrice, cursedSellPrice } from '../core/collection.ts';
import {
  baseValue,
  coinBounds,
  contentOdds,
  salePrice,
  trapFine,
  treasureBounds,
  type Content,
  type Doll,
} from '../core/doll.ts';
import type { Action } from '../core/game.ts';
import { num, roundHalfUp, type Num } from '../core/numbers.ts';
import type { Order } from '../core/orders.ts';
import { LOUPE, MAX_LAYER, NOTES, PAINT } from '../data/balance.ts';

export interface Strategy {
  readonly name: string;
  /** Famille : fixe (ignore la note), note seule (ignore la couche) ou optimale. */
  readonly kind: 'fixe' | 'note' | 'optimale';
  decide(doll: Doll): Action;
}

/** Une case (couche, note) de la politique optimale. */
export interface OptimalEntry {
  readonly layer: number;
  readonly note: number;
  /** Prix de vente de cette poupée. */
  readonly price: Num;
  /** Ce que rapporte la vente : le prix, ou `arrondi(M × prix)` si la poupée remplit la commande de la table. */
  readonly sellValue: Num;
  /** Vrai si la vente remplit la commande (Vendre devient Livrer). */
  readonly deliver: boolean;
  /** Valeur d'ouverture espérée de CETTE poupée (couche et note : l'amende du piège est le prix de cette poupée). */
  readonly openValue: Num;
  readonly open: boolean;
  /** (valeur d'ouverture − valeur de vente) / valeur de vente : > 0 si ouvrir vaut mieux. */
  readonly gap: number;
}

/**
 * Options de la table : `factor` = chaîne peinte (pièces et trésor × facteur) ; `order` = commande applicable
 * (l'appelant ne la passe que si la chaîne peut la remplir : une commande dorée exige `factor` > 1). Le délai est ignoré.
 */
export interface TableOptions {
  readonly factor?: number;
  readonly order?: Order | null;
  /**
   * Chaîne de poupée maudite (nœud A4) : la maudite fermée (couche 1) se vend × `CURSE.sellFactor`, chaque poupée de sa chaîne
   * (couches 2 à 5) × `CURSE.priceFactor` ; pièces, trésors et amendes inchangés.
   */
  readonly cursed?: boolean;
}

/**
 * Récurrence arrière commune aux tables : W(d, n) = valeur de la décision `rule` ;
 * ouvrir(d, n) = P_poupée × moyenne pondérée_n' W(d+1, n') + P_pièces × moyenne des pièces + P_trésor × moyenne du trésor
 * − P_piège × amende(d, n) (le vide vaut 0). L'amende est le prix de la poupée ouverte : la valeur d'ouverture dépend
 * de la note. `rule` dit si l'on ouvre (vendre sinon) d'après la valeur d'ouverture, la valeur de vente et la note.
 */
function buildTable(
  options: TableOptions,
  rule: (openValue: Num, sellValue: Num, note: number) => boolean,
): OptimalEntry[][] {
  const factor = options.factor ?? 1;
  const order = options.order ?? null;
  const cursed = options.cursed === true;
  const table: OptimalEntry[][] = [];
  let meanNext = num(0); // moyenne pondérée sur les notes de W(d+1, ·)
  const meanTreasure = treasureBounds().min.add(treasureBounds().max).div(2).mul(factor);
  for (let layer = MAX_LAYER; layer >= 1; layer--) {
    const odds = contentOdds(layer);
    const { min, max } = coinBounds(layer);
    const meanCoins = min.add(max).div(2).mul(factor);
    // Part de la valeur d'ouverture qui ne dépend pas de la note ; l'amende du piège s'y retranche case par case.
    const common = num(odds.doll)
      .mul(meanNext)
      .add(num(odds.coins).mul(meanCoins))
      .add(num(odds.treasure).mul(meanTreasure));
    const row: OptimalEntry[] = [];
    let weighted = num(0);
    NOTES.forEach((noteSpec, k) => {
      const note = k + 1;
      const price = !cursed
        ? salePrice(layer, note)
        : layer === 1
          ? cursedSellPrice(layer, note)
          : cursedChainPrice(layer, note);
      const openValue = common.sub(num(odds.trap).mul(trapFine(layer, note)));
      const deliver = order !== null && layer === order.layer && note >= order.minNote;
      const delivered = deliver ? roundHalfUp(price.mul(order.mult)) : price;
      const sellValue = delivered.gt(price) ? delivered : price;
      const open = rule(openValue, sellValue, note);
      weighted = weighted.add(num(noteSpec.weight).mul(open ? openValue : sellValue));
      row.push({
        layer,
        note,
        price,
        sellValue,
        deliver: deliver && delivered.gte(price),
        openValue,
        open,
        gap: openValue.sub(sellValue).div(sellValue).toNumber(),
      });
    });
    meanNext = weighted;
    table[layer - 1] = row;
  }
  return table;
}

/** Politique optimale par récurrence arrière, depuis src/data/ : on ouvre si l'ouverture vaut plus que la vente. Renvoie la table [couche − 1][note − 1]. */
export function optimalTable(options: TableOptions = {}): OptimalEntry[][] {
  return buildTable(options, (openValue, sellValue) => openValue.gt(sellValue));
}

/**
 * Table d'une règle de note fixe (sans commande) : on vend si la note vaut au moins `minNote`, sinon on ouvre, à toute
 * couche. Même récurrence que `optimalTable`. `minNote` = NOTES.length + 1 : toujours ouvrir (valeur = `blindOpenValue`) ;
 * `minNote` = 1 : toujours vendre (valeur = prix de vente). `factor` = chaîne peinte.
 */
export function noteRuleTable(minNote: number, factor = 1): OptimalEntry[][] {
  return buildTable({ factor }, (_open, _sell, note) => note < minNote);
}

/** Facteur de seuil d'une case : valeur d'ouverture / valeur de base (on ouvre si le facteur de la note est plus bas). */
export function thresholdFactor(entry: OptimalEntry): number {
  return entry.openValue.div(baseValue(entry.layer)).toNumber();
}

/** Plage des facteurs de seuil d'une couche (la valeur d'ouverture varie avec la note par le piège), du plus bas au plus haut. */
export function thresholdRange(row: readonly OptimalEntry[]): { min: number; max: number } {
  const values = row.map(thresholdFactor);
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Notes dont la décision optimale (vendre / ouvrir) change selon la couche. */
export function layerSensitiveNotes(table: OptimalEntry[][]): number[] {
  const notes: number[] = [];
  for (let note = 1; note <= NOTES.length; note++) {
    const decisions = new Set(table.map((row) => row[note - 1]!.open));
    if (decisions.size > 1) notes.push(note);
  }
  return notes;
}

/** Nom de la stratégie « vendre si la note vaut au moins k » (`belles` pour k = NOTES.length − 1). */
export function noteOnlyName(k: number): string {
  return k === NOTES.length - 1 ? 'belles' : `note≥${k}`;
}

/** Noms des stratégies fixes : vendre, ouvrir, puis arret-N pour N = 2 à MAX_LAYER. */
export function fixedNames(): string[] {
  const names = ['vendre', 'ouvrir'];
  for (let n = 2; n <= MAX_LAYER; n++) names.push(`arret-${n}`);
  return names;
}

/** Noms des stratégies « note seule » : k = 2 à NOTES.length. */
export function noteOnlyNames(): string[] {
  const names: string[] = [];
  for (let k = 2; k <= NOTES.length; k++) names.push(noteOnlyName(k));
  return names;
}

function buildStrategies(): Record<string, Strategy> {
  const table = optimalTable();
  const list: Strategy[] = [
    { name: 'vendre', kind: 'fixe', decide: () => 'sell' },
    { name: 'ouvrir', kind: 'fixe', decide: () => 'open' },
  ];
  for (let n = 2; n <= MAX_LAYER; n++) {
    list.push({ name: `arret-${n}`, kind: 'fixe', decide: (d) => (d.layer < n ? 'open' : 'sell') });
  }
  for (let k = 2; k <= NOTES.length; k++) {
    list.push({
      name: noteOnlyName(k),
      kind: 'note',
      decide: (d) => (d.note >= k ? 'sell' : 'open'),
    });
  }
  list.push({
    name: 'optimale',
    kind: 'optimale',
    decide: (d) => (table[d.layer - 1]![d.note - 1]!.open ? 'open' : 'sell'),
  });
  return Object.fromEntries(list.map((s) => [s.name, s]));
}

export const STRATEGIES: Record<string, Strategy> = buildStrategies();

/**
 * Graines de démonstration : les `count` premières graines (1, 2, 3…) pour lesquelles la poupée n° 0, jouée par
 * la stratégie optimale, atteint le cœur et donne un trésor. Sert au GIF (`?seed=N`).
 */
export function findDemoSeeds(
  draw: (seed: number, index: number) => Doll,
  count: number,
  limit: number,
): number[] {
  const optimal = STRATEGIES['optimale']!;
  const found: number[] = [];
  for (let seed = 1; seed <= limit && found.length < count; seed++) {
    let doll = draw(seed, 0);
    for (;;) {
      if (optimal.decide(doll) === 'sell') break;
      const content = doll.content;
      if (content.kind === 'doll') {
        doll = content.doll;
        continue;
      }
      if (content.kind === 'treasure') found.push(seed);
      break;
    }
  }
  return found;
}

/** Valeur de la meilleure suite connue d'une poupée : vendre (prix) ou ouvrir (valeur d'ouverture de sa couche). */
export function bestValue(entry: OptimalEntry): Num {
  return entry.open ? entry.openValue : entry.sellValue;
}

const TABLES = new Map<string, OptimalEntry[][]>();

/**
 * Table de la chaîne dans cet état : peinte ou non, avec la commande en cours si la chaîne peut la remplir (une commande
 * dorée ne compte que si la chaîne est peinte). Gardée en mémoire (une table par commande et par état).
 */
export function tableFor(
  order: Order | null,
  painted: boolean,
  paintFactor: number = PAINT.factor,
  cursed = false,
): OptimalEntry[][] {
  const usable = order !== null && (!order.painted || painted) ? order : null;
  const key = `${usable === null ? '-' : `${usable.id}:${usable.mult}`}|${painted ? paintFactor : 1}|${cursed ? 1 : 0}`;
  let table = TABLES.get(key);
  if (table === undefined) {
    table = optimalTable({ factor: painted ? paintFactor : 1, order: usable, cursed });
    TABLES.set(key, table);
  }
  return table;
}

/**
 * Valeur d'ouverture d'un contenu CONNU (vu à la loupe) de la poupée de cette couche : poupée intérieure = sa valeur
 * optimale W(couche + 1, note), pièces et trésor = leur montant, piège = moins l'amende, vide = 0.
 */
export function contentValue(
  table: OptimalEntry[][],
  layer: number,
  content: Content,
  factor = 1,
  scale?: Num,
): Num {
  switch (content.kind) {
    case 'doll': {
      const inner = bestValue(table[layer]![content.doll.note - 1]!);
      return scale === undefined ? inner : inner.mul(scale);
    }
    case 'coins':
    case 'treasure':
      return content.amount.mul(factor); // les montants d'une Grande sont déjà à l'échelle
    case 'trap':
      return content.amount.neg();
    case 'empty':
      return num(0);
  }
}

/** Espérance de max(prix, facteur × x) pour x entier uniforme entre min et max (bornes incluses). */
function expectedMaxUniform(price: Num, min: Num, max: Num, factor: number): Num {
  let total = num(0);
  let count = 0;
  for (let x = min; x.lte(max); x = x.add(1)) {
    const amount = x.mul(factor);
    total = total.add(amount.gt(price) ? amount : price);
    count++;
  }
  return total.div(count);
}

/**
 * Gain d'une charge de loupe G(d, n) = espérance en choisissant après avoir vu le contenu − valeur sans loupe
 * W(d, n) (fiche loupe.md §4). Renvoie la table [couche − 1][note − 1] pour les couches 1 à LOUPE.lastPeekLayer.
 */
export function peekGainTable(table: OptimalEntry[][], factor = 1): Num[][] {
  const gains: Num[][] = [];
  for (let layer = 1; layer <= LOUPE.lastPeekLayer; layer++) {
    const row: Num[] = [];
    for (let note = 1; note <= NOTES.length; note++) row.push(peekGain(table, layer, note, factor));
    gains.push(row);
  }
  return gains;
}

/**
 * Gain d'une charge de loupe sur UNE poupée (formule de `peekGainTable`). `scale` et `outerPrice` : poupée d'une Grande
 * (fiche la-grande.md) : toutes les valeurs de la table × l'échelle, et le prix de la couche 1 est le prix payé.
 */
export function peekGain(
  table: OptimalEntry[][],
  layer: number,
  note: number,
  factor = 1,
  scale: Num = num(1),
  outerPrice?: Num,
): Num {
  const odds = contentOdds(layer);
  const { min, max } = coinBounds(layer);
  const entry = table[layer - 1]![note - 1]!;
  const price = outerPrice ?? entry.sellValue.mul(scale);
  const open = entry.openValue.mul(scale);
  let seen = num(0);
  if (odds.doll > 0) {
    let inner = num(0);
    NOTES.forEach((spec, k) => {
      const v = bestValue(table[layer]![k]!).mul(scale);
      inner = inner.add(num(spec.weight).mul(v.gt(price) ? v : price));
    });
    seen = seen.add(num(odds.doll).mul(inner));
  }
  if (odds.coins > 0) {
    // E[max(prix, x × échelle × facteur)] = échelle × E[max(prix / échelle, x × facteur)] pour x uniforme normal.
    seen = seen.add(
      num(odds.coins).mul(expectedMaxUniform(price.div(scale), min, max, factor).mul(scale)),
    );
  }
  // Piège et vide valent moins que le prix : on vend (max = prix).
  seen = seen.add(num(odds.trap + odds.empty).mul(price));
  return seen.sub(open.gt(price) ? open : price);
}

/**
 * Gain de secouer (nœud R3) la poupée de cette case : on apprend seulement si elle est vide. « Silence » : on vend
 * (ouvrir ne vaut rien) ; « ça sonne » : on ouvre si la valeur d'ouverture sachant qu'elle n'est pas vide dépasse le prix.
 * Gain = valeur avec le geste − valeur sans le geste = max(0, P(vide) × prix + max((1 − P(vide)) × prix, ouvrir) − max(prix, ouvrir)).
 */
export function shakeGain(entry: OptimalEntry, layer: number): Num {
  const empty = contentOdds(layer).empty;
  const sell = entry.sellValue;
  const open = entry.openValue;
  const keepSell = sell.mul(1 - empty);
  const withShake = sell.mul(empty).add(open.gt(keepSell) ? open : keepSell);
  return withShake.sub(open.gt(sell) ? open : sell);
}

/** Gain de secouer pour chaque case (couche, note) des couches 1 à LOUPE.lastPeekLayer (le cœur ne se secoue pas). */
export function shakeGainTable(table: OptimalEntry[][]): Num[][] {
  const gains: Num[][] = [];
  for (let layer = 1; layer <= LOUPE.lastPeekLayer; layer++) {
    gains.push(table[layer - 1]!.map((entry) => shakeGain(entry, layer)));
  }
  return gains;
}

/**
 * Valeur d'une poupée de cette couche et de cette note que l'on ouvre toujours, sans regarder (stratégie « ouvrir ») :
 * P_poupée × moyenne des notes de la suivante + P_pièces × moyenne des pièces + P_trésor × moyenne du trésor − P_piège × amende.
 * Sert au critère G1 (la Grande : aveugle / prix).
 */
export function blindOpenValue(layer: number, note: number): Num {
  const odds = contentOdds(layer);
  const { min, max } = coinBounds(layer);
  const treasure = treasureBounds();
  let next = num(0);
  if (odds.doll > 0) {
    NOTES.forEach((spec, k) => {
      next = next.add(num(spec.weight).mul(blindOpenValue(layer + 1, k + 1)));
    });
  }
  return num(odds.doll)
    .mul(next)
    .add(num(odds.coins).mul(min.add(max).div(2)))
    .add(num(odds.treasure).mul(treasure.min.add(treasure.max).div(2)))
    .sub(num(odds.trap).mul(trapFine(layer, note)));
}

/**
 * Valeur espérée d'une poupée de cette couche selon ce que la secousse a dit (nœud R4 « Oreille fine ») : `value` de chaque
 * résultat et sa probabilité. cliquetis = pièces (moyenne × facteur), toc = poupée (valeur moyenne de la suivante), tic-tac =
 * piège (moins l'amende), silence = vide (0). La somme pondérée est la valeur d'ouverture de la case.
 */
export interface ShakeOutcome {
  readonly kind: 'coins' | 'doll' | 'trap' | 'silence';
  readonly p: number;
  /** Valeur d'ouvrir si l'on sait que c'est ce contenu (le piège vaut moins l'amende). */
  readonly open: Num;
}

export function shakeOutcomes(
  table: OptimalEntry[][],
  layer: number,
  note: number,
  factor = 1,
): ShakeOutcome[] {
  const odds = contentOdds(layer);
  const { min, max } = coinBounds(layer);
  let nextMean = num(0);
  if (odds.doll > 0) {
    NOTES.forEach((spec, k) => {
      nextMean = nextMean.add(num(spec.weight).mul(bestValue(table[layer]![k]!)));
    });
  }
  const out: ShakeOutcome[] = [];
  if (odds.doll > 0) out.push({ kind: 'doll', p: odds.doll, open: nextMean });
  if (odds.coins > 0) {
    out.push({ kind: 'coins', p: odds.coins, open: min.add(max).div(2).mul(factor) });
  }
  if (odds.trap > 0) out.push({ kind: 'trap', p: odds.trap, open: trapFine(layer, note).neg() });
  if (odds.empty > 0) out.push({ kind: 'silence', p: odds.empty, open: num(0) });
  return out;
}

/**
 * Gain de secouer avec « Oreille fine » (R4) la poupée de cette case : on apprend lequel des quatre bruits, donc on choisit
 * entre le prix de vente et la valeur d'ouvrir CE contenu. Gain = Σ p × max(vendre, ouvrir ce contenu) − max(vendre, ouvrir à l'aveugle).
 */
export function shakeGainEar(
  table: OptimalEntry[][],
  layer: number,
  note: number,
  factor = 1,
): Num {
  const entry = table[layer - 1]![note - 1]!;
  const sell = entry.sellValue;
  let informed = num(0);
  for (const o of shakeOutcomes(table, layer, note, factor)) {
    informed = informed.add(num(o.p).mul(o.open.gt(sell) ? o.open : sell));
  }
  return informed.sub(entry.openValue.gt(sell) ? entry.openValue : sell);
}

/** Gain de secouer avec R4 pour chaque case (couche, note) des couches 1 à LOUPE.lastPeekLayer. */
export function shakeGainEarTable(table: OptimalEntry[][], factor = 1): Num[][] {
  const gains: Num[][] = [];
  for (let layer = 1; layer <= LOUPE.lastPeekLayer; layer++) {
    gains.push(NOTES.map((_, k) => shakeGainEar(table, layer, k + 1, factor)));
  }
  return gains;
}

/**
 * Gain d'une charge de loupe sur une poupée dont la secousse a déjà dit « cliquetis » (pièces) ou « toc » (poupée) : la loupe
 * ne sert plus qu'à choisir entre le prix et ce qu'il y a vraiment (le montant, ou la note de la poupée intérieure). 0 pour
 * « tic-tac » et « silence » (on vend, rien à apprendre).
 */
export function peekGainAfterShake(
  table: OptimalEntry[][],
  layer: number,
  note: number,
  result: 'coins' | 'doll' | 'trap' | 'silence',
  factor = 1,
): Num {
  const sell = table[layer - 1]![note - 1]!.sellValue;
  const outcome = shakeOutcomes(table, layer, note, factor).find((o) => o.kind === result);
  if (outcome === undefined || result === 'trap' || result === 'silence') return num(0);
  const blind = outcome.open.gt(sell) ? outcome.open : sell;
  if (result === 'doll') {
    let seen = num(0);
    NOTES.forEach((spec, k) => {
      const v = bestValue(table[layer]![k]!);
      seen = seen.add(num(spec.weight).mul(v.gt(sell) ? v : sell));
    });
    return seen.sub(blind);
  }
  const { min, max } = coinBounds(layer);
  return expectedMaxUniform(sell, min, max, factor).sub(blind);
}
