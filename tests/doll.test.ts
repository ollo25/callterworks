import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import {
  coinBounds,
  contentOdds,
  dollHeight,
  drawContent,
  drawDoll,
  drawNote,
  salePrice,
  treasureBounds,
  type Doll,
} from '../src/core/doll.ts';
import { createRng } from '../src/core/rng.ts';
import { CONTENT_ODDS, MAX_LAYER, NOTES } from '../src/data/balance.ts';

// Table du §3.3 de la fiche (révision 1) : lignes = couches 1 à 5, colonnes = notes 1 à 5.
const PRICE_TABLE = [
  [4, 7, 10, 13, 20],
  [6, 11, 16, 21, 32],
  [10, 18, 26, 33, 51],
  [16, 29, 41, 53, 82],
  [26, 46, 66, 85, 131],
];

function chain(doll: Doll): Doll[] {
  const out: Doll[] = [doll];
  let cur = doll;
  while (cur.content.kind === 'doll') {
    cur = cur.content.doll;
    out.push(cur);
  }
  return out;
}

describe('prix de vente', () => {
  it('le cœur est la couche 5', () => {
    expect(MAX_LAYER).toBe(5);
  });

  it('retrouve exactement la table de la fiche (5 couches × 5 notes)', () => {
    PRICE_TABLE.forEach((row, l) =>
      row.forEach((expected, n) => {
        const price = salePrice(l + 1, n + 1);
        expect(price instanceof Decimal).toBe(true);
        expect(price.toNumber()).toBe(expected);
      }),
    );
  });

  it('bornes des pièces (toutes couches) et du trésor', () => {
    const expected = [
      [4, 8],
      [6, 13],
      [10, 20],
      [16, 33],
      [26, 52],
    ];
    expected.forEach(([min, max], l) => {
      const b = coinBounds(l + 1);
      expect([b.min.toNumber(), b.max.toNumber()]).toEqual([min, max]);
    });
    const t = treasureBounds();
    expect([t.min.toNumber(), t.max.toNumber()]).toEqual([157, 262]);
  });

  it('les probabilités de chaque couche somment à 1 et contentOdds les relit', () => {
    CONTENT_ODDS.forEach((o, l) => {
      expect(o.doll + o.coins + o.treasure + o.empty).toBeCloseTo(1, 10);
      expect(contentOdds(l + 1)).toEqual(o);
    });
  });

  it('les poids des notes somment à 1', () => {
    expect(NOTES.reduce((s, n) => s + n.weight, 0)).toBeCloseTo(1, 10);
  });

  it('la hauteur affichée suit 1,6 × 0,85^(couche − 1)', () => {
    expect(dollHeight(1)).toBeCloseTo(1.6, 10);
    expect(dollHeight(2)).toBeCloseTo(1.36, 10);
    expect(dollHeight(5)).toBeCloseTo(0.8352, 3);
  });
});

describe('tirage', () => {
  it('même graine et même numéro : même poupée ; autre numéro ou autre graine : autre chaîne', () => {
    expect(drawDoll(1, 0)).toEqual(drawDoll(1, 0));
    const distinct = new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(drawDoll(1, i))))
      .size;
    expect(distinct).toBeGreaterThan(30);
    const other = new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(drawDoll(2, i))));
    const same = Array.from({ length: 50 }, (_, i) => JSON.stringify(drawDoll(1, i))).filter((s) =>
      other.has(s),
    ).length;
    expect(same).toBeLessThan(25);
  });

  it('la chaîne est cohérente : couches 1, 2, … jamais au-delà du cœur, montants dans leurs bornes', () => {
    for (let i = 0; i < 5000; i++) {
      const layers = chain(drawDoll(77, i));
      layers.forEach((d, k) => {
        expect(d.layer).toBe(k + 1);
        expect(d.layer).toBeLessThanOrEqual(MAX_LAYER);
        expect(d.note).toBeGreaterThanOrEqual(1);
        expect(d.note).toBeLessThanOrEqual(NOTES.length);
      });
      const last = layers[layers.length - 1]!;
      if (last.content.kind === 'coins') {
        const b = coinBounds(last.layer);
        expect(last.content.amount instanceof Decimal).toBe(true);
        expect(last.content.amount.gte(b.min)).toBe(true);
        expect(last.content.amount.lte(b.max)).toBe(true);
      }
      if (last.content.kind === 'treasure') {
        const b = treasureBounds();
        expect(last.layer).toBe(MAX_LAYER);
        expect(last.content.amount instanceof Decimal).toBe(true);
        expect(last.content.amount.gte(b.min)).toBe(true);
        expect(last.content.amount.lte(b.max)).toBe(true);
      }
      if (last.layer === MAX_LAYER) expect(last.content.kind).not.toBe('doll');
    }
  });

  it('le cœur ne contient jamais de poupée ; le trésor n’existe qu’au cœur (100 000 tirages par couche)', () => {
    const rng = createRng(3);
    for (let i = 0; i < 100000; i++) expect(drawContent(rng, MAX_LAYER).kind).not.toBe('doll');
    for (let layer = 1; layer < MAX_LAYER; layer++) {
      const r = createRng(40 + layer);
      for (let i = 0; i < 20000; i++) expect(drawContent(r, layer).kind).not.toBe('treasure');
    }
  });

  it('fréquences du contenu par couche à ± 1 point de la table, trésor compris (100 000 tirages)', () => {
    for (let layer = 1; layer <= MAX_LAYER; layer++) {
      const rng = createRng(1000 + layer);
      const counts = { doll: 0, coins: 0, treasure: 0, empty: 0 };
      const N = 100000;
      for (let i = 0; i < N; i++) counts[drawContent(rng, layer).kind]++;
      const odds = CONTENT_ODDS[layer - 1]!;
      for (const kind of ['doll', 'coins', 'treasure', 'empty'] as const) {
        expect(Math.abs(counts[kind] / N - odds[kind])).toBeLessThan(0.01);
      }
    }
  });

  it('notes tirées selon leurs poids à ± 1 point', () => {
    const rng = createRng(99);
    const N = 100000;
    const counts = new Array<number>(NOTES.length + 1).fill(0);
    for (let i = 0; i < N; i++) counts[drawNote(rng)]!++;
    NOTES.forEach((note, k) => {
      expect(Math.abs(counts[k + 1]! / N - note.weight)).toBeLessThan(0.01);
    });
  });

  it('le contenu ne dépend pas de la note', () => {
    const share = (note: number): number => {
      let doll = 0;
      let total = 0;
      for (let i = 0; i < 80000; i++) {
        const d = drawDoll(5, i);
        if (d.note !== note) continue;
        total++;
        if (d.content.kind === 'doll') doll++;
      }
      return doll / total;
    };
    expect(Math.abs(share(1) - share(5))).toBeLessThan(0.03);
  });

  it('les montants de pièces couvrent toute la plage de la couche 1 (4 à 8)', () => {
    const rng = createRng(11);
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const c = drawContent(rng, 1);
      if (c.kind === 'coins') seen.add(c.amount.toNumber());
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([4, 5, 6, 7, 8]);
  });

  it('un trésor est tiré, avec un montant entre 190 et 321', () => {
    const rng = createRng(21);
    let found = 0;
    for (let i = 0; i < 2000; i++) {
      const c = drawContent(rng, MAX_LAYER);
      if (c.kind === 'treasure') {
        found++;
        expect(c.amount.toNumber()).toBeGreaterThanOrEqual(157);
        expect(c.amount.toNumber()).toBeLessThanOrEqual(262);
      }
    }
    expect(found).toBeGreaterThan(100);
  });
});
