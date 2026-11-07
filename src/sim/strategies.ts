// Stratégies comparées par le simulateur (fiche §6.2). N'importe jamais render/ ni ui/.
import {
  baseValue,
  coinBounds,
  contentOdds,
  salePrice,
  treasureBounds,
  type Doll,
} from '../core/doll.ts';
import type { Action } from '../core/game.ts';
import { num, type Num } from '../core/numbers.ts';
import { MAX_LAYER, NOTES } from '../data/balance.ts';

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
  /** Valeur d'ouverture espérée à cette couche (identique pour toutes les notes). */
  readonly openValue: Num;
  readonly open: boolean;
  /** (valeur d'ouverture − prix) / prix : > 0 si ouvrir vaut mieux. */
  readonly gap: number;
}

/**
 * Politique optimale par récurrence arrière, depuis src/data/ :
 * W(d, n) = max(prix(d, n), ouvrir(d)) ;
 * ouvrir(d) = P_poupée × moyenne pondérée_n' W(d+1, n') + P_pièces × moyenne des pièces + P_trésor × moyenne du trésor.
 * Renvoie la table [couche − 1][note − 1].
 */
export function optimalTable(): OptimalEntry[][] {
  const table: OptimalEntry[][] = [];
  let meanNext = num(0); // moyenne pondérée sur les notes de W(d+1, ·)
  const meanTreasure = treasureBounds().min.add(treasureBounds().max).div(2);
  for (let layer = MAX_LAYER; layer >= 1; layer--) {
    const odds = contentOdds(layer);
    const { min, max } = coinBounds(layer);
    const meanCoins = min.add(max).div(2);
    const openValue = num(odds.doll)
      .mul(meanNext)
      .add(num(odds.coins).mul(meanCoins))
      .add(num(odds.treasure).mul(meanTreasure));
    const row: OptimalEntry[] = [];
    let weighted = num(0);
    NOTES.forEach((noteSpec, k) => {
      const note = k + 1;
      const price = salePrice(layer, note);
      const open = openValue.gt(price);
      weighted = weighted.add(num(noteSpec.weight).mul(open ? openValue : price));
      row.push({
        layer,
        note,
        price,
        openValue,
        open,
        gap: openValue.sub(price).div(price).toNumber(),
      });
    });
    meanNext = weighted;
    table[layer - 1] = row;
  }
  return table;
}

/** Facteur de seuil d'une couche : valeur d'ouverture / valeur de base (on ouvre si le facteur de la note est plus bas). */
export function thresholdFactor(entry: OptimalEntry): number {
  return entry.openValue.div(baseValue(entry.layer)).toNumber();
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
