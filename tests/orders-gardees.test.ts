// Commandes tirées parmi les poupées gardées (fiche arbre-de-competences.md, « Révision étape 8 », RG2) : RG-T1.
import { describe, expect, it } from 'vitest';
import { createRng, deriveSeed } from '../src/core/rng.ts';
import { demandOf, drawOrder, orderOf, type KeptDoll } from '../src/core/orders.ts';
import { ORDERS, type OrderSpec } from '../src/data/balance.ts';

const SEED = 20261113;
const plain = { golden: false, patient: false };
const golden = { golden: true, patient: false };
const kept = (layer: number, note: number): KeptDoll => ({ layer, note, painted: false });

/** Référence : le tirage d'avant les poupées gardées (deux nombres, seuils cumulés). */
function before(seed: number, number: number, options: { golden: boolean; patient: boolean }) {
  const rng = createRng(deriveSeed((seed ^ ORDERS.seedSalt) >>> 0, number));
  const kind = rng.next();
  const which = rng.next();
  const isGolden = options.golden && kind < ORDERS.goldenShare;
  const table: readonly OrderSpec[] = isGolden ? ORDERS.golden : ORDERS.table;
  let cumulative = 0;
  let found: OrderSpec = table[table.length - 1]!;
  for (const spec of table) {
    cumulative += spec.weight;
    if (which < cumulative) {
      found = spec;
      break;
    }
  }
  return orderOf(found, options.patient);
}

/** Pour un test : règle `ORDERS.keptShare` le temps de `body`. */
function withKeptShare<T>(value: number, body: () => T): T {
  const orders = ORDERS as unknown as { keptShare: number };
  const old = orders.keptShare;
  orders.keptShare = value;
  try {
    return body();
  } finally {
    orders.keptShare = old;
  }
}

describe('RG-T1 : drawOrder avec des poupées gardées', () => {
  it('sans poupée gardée, ou seulement de couche 1 : le tirage d’avant, pour les numéros 0 à 2 999', () => {
    for (let n = 0; n < 3000; n++) {
      for (const options of [plain, golden]) {
        const old = before(SEED, n, options);
        expect(drawOrder(SEED, n, options)).toEqual(old);
        expect(drawOrder(SEED, n, { ...options, kept: [] })).toEqual(old);
        expect(drawOrder(SEED, n, { ...options, kept: [kept(1, 5)] })).toEqual(old);
      }
    }
  });

  it('keptShare = 1 : une Belle de couche 3 gardée donne toujours o2 ; une Très belle, o2 ou o3', () => {
    withKeptShare(1, () => {
      const seen = new Set<string>();
      for (let n = 0; n < 2000; n++) {
        expect(drawOrder(SEED, n, { ...plain, kept: [kept(3, 3)] }).id).toBe('o2');
        seen.add(drawOrder(SEED, n, { ...plain, kept: [kept(3, 4)] }).id);
      }
      expect([...seen].sort()).toEqual(['o2', 'o3']);
    });
  });

  it('une poupée de la couche 5 de note 1 ne remplit rien : aucune commande taillée', () => {
    withKeptShare(1, () => {
      for (let n = 0; n < 500; n++) {
        expect(drawOrder(SEED, n, { ...plain, kept: [kept(5, 1)] })).toEqual(
          before(SEED, n, plain),
        );
      }
    });
  });

  it('part taillée = keptShare à 2 points près (couche 3 gardée : seules les commandes de couche 3 sont taillées)', () => {
    // Avec une Très belle de couche 3 gardée, une commande taillée est de couche 3 ; une non taillée l'est dans 40 % des cas
    // (o2 + o3 = 0,25 + 0,15). La part non taillée se lit donc sur les commandes qui ne sont PAS de couche 3.
    const draws = 20000;
    let other = 0;
    for (let n = 0; n < draws; n++) {
      if (drawOrder(SEED, n, { ...plain, kept: [kept(3, 4)] }).layer !== 3) other++;
    }
    const untailored = other / draws / 0.6; // 0,6 = poids des commandes qui ne sont pas de couche 3
    const tailored = 1 - untailored;
    expect(Math.abs(tailored - ORDERS.keptShare)).toBeLessThan(0.02);
  });

  it('une commande dorée n’est jamais taillée', () => {
    withKeptShare(1, () => {
      let goldens = 0;
      for (let n = 0; n < 3000; n++) {
        const rng = createRng(deriveSeed((SEED ^ ORDERS.seedSalt) >>> 0, n));
        if (rng.next() >= ORDERS.goldenShare) continue;
        goldens++;
        const order = drawOrder(SEED, n, { ...golden, kept: [kept(3, 4), kept(4, 5)] });
        expect(order).toEqual(before(SEED, n, golden));
        expect(order.painted).toBe(true);
      }
      expect(goldens).toBeGreaterThan(900);
    });
  });

  it('même graine, mêmes poupées gardées : même commande (et l’ordre des coins ne change pas le résultat)', () => {
    for (let n = 0; n < 500; n++) {
      const a = drawOrder(SEED, n, { ...plain, kept: [kept(3, 3), kept(4, 5)] });
      const b = drawOrder(SEED, n, { ...plain, kept: [kept(3, 3), kept(4, 5)] });
      const c = drawOrder(SEED, n, { ...plain, kept: [kept(4, 5), kept(3, 3)] });
      expect(b).toEqual(a);
      expect(c).toEqual(a);
    }
  });

  it('demandOf : le plus grand multiplicateur parmi les commandes de la table qu’une poupée remplit', () => {
    expect(demandOf({ layer: 1, note: 5 })).toBeNull();
    expect(demandOf({ layer: 5, note: 1 })).toBeNull();
    expect(demandOf({ layer: 2, note: 2 })).toBeNull();
    expect(demandOf({ layer: 2, note: 3 })).toBe(2); // o1
    expect(demandOf({ layer: 3, note: 3 })).toBe(2.5); // o2
    expect(demandOf({ layer: 3, note: 5 })).toBe(2.5); // o2 et o3
    expect(demandOf({ layer: 4, note: 3 })).toBe(1.3); // o4 seule
    expect(demandOf({ layer: 4, note: 4 })).toBe(2.5); // o4 et o5
    expect(demandOf({ layer: 5, note: 2 })).toBe(2); // o6
  });
});
