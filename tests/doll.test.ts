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
  trapFine,
  treasureBounds,
  type Doll,
} from '../src/core/doll.ts';
import { createRng, deriveSeed } from '../src/core/rng.ts';
import { CONTENT_ODDS, MAX_LAYER, NOTES } from '../src/data/balance.ts';
import { DOLL_HEIGHT } from '../src/data/feel.ts';

// Table de prix (facteurs 0,1 / 0,2 / 1,3 / 2,2 / 5, équilibrage du 2026-11-08) : lignes = couches 1 à 5, colonnes = notes 1 à 5.
const PRICE_TABLE = [
  [1, 2, 13, 22, 50],
  [2, 3, 21, 35, 80],
  [3, 5, 33, 56, 128],
  [4, 8, 53, 90, 205],
  [7, 13, 85, 144, 328],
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
    expect([t.min.toNumber(), t.max.toNumber()]).toEqual([92, 151]);
  });

  it('les probabilités de chaque couche somment à 1 et contentOdds les relit', () => {
    CONTENT_ODDS.forEach((o, l) => {
      expect(o.doll + o.coins + o.treasure + o.trap + o.empty).toBeCloseTo(1, 10);
      expect(contentOdds(l + 1)).toEqual(o);
    });
  });

  it('les poids des notes somment à 1', () => {
    expect(NOTES.reduce((s, n) => s + n.weight, 0)).toBeCloseTo(1, 10);
  });

  it('la hauteur affichée suit first × shrink^(couche − 1) (data/feel.ts)', () => {
    for (let layer = 1; layer <= 5; layer++) {
      expect(dollHeight(layer)).toBeCloseTo(
        DOLL_HEIGHT.first * DOLL_HEIGHT.shrink ** (layer - 1),
        10,
      );
    }
    expect(dollHeight(2)).toBeLessThan(dollHeight(1));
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
    for (let i = 0; i < 100000; i++) expect(drawContent(rng, MAX_LAYER, 3).kind).not.toBe('doll');
    for (let layer = 1; layer < MAX_LAYER; layer++) {
      const r = createRng(40 + layer);
      for (let i = 0; i < 20000; i++) expect(drawContent(r, layer, 3).kind).not.toBe('treasure');
    }
  });

  it('fréquences du contenu par couche à ± 1 point de la table, trésor compris (100 000 tirages)', () => {
    for (let layer = 1; layer <= MAX_LAYER; layer++) {
      const rng = createRng(1000 + layer);
      const counts = { doll: 0, coins: 0, treasure: 0, trap: 0, empty: 0 };
      const N = 100000;
      for (let i = 0; i < N; i++) counts[drawContent(rng, layer, 3).kind]++;
      const odds = CONTENT_ODDS[layer - 1]!;
      for (const kind of ['doll', 'coins', 'treasure', 'trap', 'empty'] as const) {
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
      const c = drawContent(rng, 1, 3);
      if (c.kind === 'coins') seen.add(c.amount.toNumber());
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([4, 5, 6, 7, 8]);
  });

  it('un trésor est tiré, avec un montant entre 92 et 151', () => {
    const rng = createRng(21);
    let found = 0;
    for (let i = 0; i < 2000; i++) {
      const c = drawContent(rng, MAX_LAYER, 3);
      if (c.kind === 'treasure') {
        found++;
        expect(c.amount.toNumber()).toBeGreaterThanOrEqual(92);
        expect(c.amount.toNumber()).toBeLessThanOrEqual(151);
      }
    }
    expect(found).toBeGreaterThan(100);
  });
});

describe('piège (fiche piege.md)', () => {
  it('fréquences affichées : 5 % en couche 2, 4 % en couche 3 (± 1 point sur 100 000 tirages), 0 ailleurs', () => {
    const expected = [0, 0.05, 0.04, 0, 0];
    expected.forEach((p, k) => {
      expect(contentOdds(k + 1).trap).toBe(p);
      const rng = createRng(500 + k);
      const N = 100000;
      let traps = 0;
      for (let i = 0; i < N; i++) if (drawContent(rng, k + 1, 3).kind === 'trap') traps++;
      expect(Math.abs(traps / N - p)).toBeLessThan(0.01);
      if (p === 0) expect(traps).toBe(0);
    });
  });

  it('aucun piège en couches 1, 4 et 5, sur des chaînes entières', () => {
    for (let i = 0; i < 20000; i++) {
      for (const d of chain(drawDoll(31, i))) {
        if (d.content.kind === 'trap') expect([2, 3]).toContain(d.layer);
      }
    }
  });

  it('amende = prix de vente de la poupée qui contient le piège (Superbe couche 2 : 80 ; Abîmée couche 3 : 3), en Decimal', () => {
    expect(trapFine(2, 5).toNumber()).toBe(80);
    expect(trapFine(3, 1).toNumber()).toBe(3);
    for (const layer of [2, 3]) {
      for (let note = 1; note <= NOTES.length; note++) {
        expect(trapFine(layer, note).toNumber()).toBe(PRICE_TABLE[layer - 1]![note - 1]);
        const rng = createRng(9 + layer * 10 + note);
        let seen = 0;
        for (let i = 0; i < 3000; i++) {
          const c = drawContent(rng, layer, note);
          if (c.kind === 'trap') {
            seen++;
            expect(c.amount instanceof Decimal).toBe(true);
            expect(c.amount.toNumber()).toBe(PRICE_TABLE[layer - 1]![note - 1]);
          }
        }
        expect(seen).toBeGreaterThan(50);
      }
    }
  });

  it('sur des chaînes entières, chaque piège vaut le prix de la poupée qui le contient', () => {
    let traps = 0;
    for (let i = 0; i < 20000; i++) {
      for (const d of chain(drawDoll(32, i))) {
        if (d.content.kind !== 'trap') continue;
        traps++;
        expect(d.content.amount.eq(salePrice(d.layer, d.note))).toBe(true);
      }
    }
    expect(traps).toBeGreaterThan(100);
  });

  it('même graine : poupées, notes, pièces et trésors inchangés (aucun tirage de plus) ; seuls des vides deviennent des pièges', () => {
    // Référence indépendante : l'ancien tirage (sans piège), mêmes seuils cumulés, le piège pris sur le vide.
    const OLD = [
      { doll: 0.65, coins: 0.3, treasure: 0 },
      { doll: 0.65, coins: 0.2, treasure: 0 },
      { doll: 0.62, coins: 0.16, treasure: 0 },
      { doll: 0.62, coins: 0.12, treasure: 0 },
      { doll: 0, coins: 0.3, treasure: 0.37 },
    ];
    let traps = 0;
    for (let seed = 1; seed <= 3; seed++) {
      for (let index = 0; index < 4000; index++) {
        const rng = createRng(deriveSeed(seed, index));
        drawNote(rng);
        const notes: number[] = [];
        let layer = 1;
        let terminal: string;
        for (;;) {
          const o = OLD[layer - 1]!;
          const r = rng.next();
          if (r < o.doll) {
            notes.push(drawNote(rng));
            layer++;
            continue;
          }
          terminal =
            r < o.doll + o.coins
              ? 'coins'
              : r < o.doll + o.coins + o.treasure
                ? 'treasure'
                : 'empty';
          break;
        }
        // Le montant suit le type dans le même flux : un tirage de plus pour le piège décalerait les chaînes suivantes.
        let amount: number | null = null;
        if (terminal === 'coins' || terminal === 'treasure') {
          const { min, max } = terminal === 'coins' ? coinBounds(layer) : treasureBounds();
          amount = min.toNumber() + Math.floor(rng.next() * (max.toNumber() - min.toNumber() + 1));
        }
        const layers = chain(drawDoll(seed, index));
        const last = layers[layers.length - 1]!;
        expect(last.layer).toBe(layer);
        expect(layers.slice(1).map((d) => d.note)).toEqual(notes);
        if (last.content.kind === 'trap') {
          traps++;
          expect(terminal).toBe('empty');
        } else {
          expect(last.content.kind).toBe(terminal);
          if (last.content.kind === 'coins' || last.content.kind === 'treasure') {
            expect(last.content.amount.toNumber()).toBe(amount);
          }
        }
      }
    }
    expect(traps).toBeGreaterThan(50);
  });
});
