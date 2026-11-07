import { describe, expect, it } from 'vitest';
import { orderOf } from '../src/core/orders.ts';
import { ORDERS, PAINT, PLAYER_PROFILES, SIM_PROGRESS } from '../src/data/balance.ts';
import {
  buyTick,
  earnedBetween,
  idleShareBetween,
  runProgress,
  runSeeds,
} from '../src/sim/progress.ts';
import {
  buyGaps,
  median,
  orderChoiceCells,
  paintVariantGap,
  runPaintVariants,
  worst,
} from '../src/sim/progressCriteria.ts';
import { optimalTable, peekGainTable, tableFor } from '../src/sim/strategies.ts';

const SEED = 20261107;

describe('table optimale avec piège (fiche piege.md §5)', () => {
  it('valeurs d’ouverture : c1 18,3 · c2 24,6 · c3 34,2 · c4 48,8 · c5 57,8', () => {
    const table = optimalTable();
    const expected = [18.3, 24.6, 34.2, 48.8, 57.8];
    expected.forEach((value, k) => {
      expect(table[k]![0]!.openValue.toNumber()).toBeCloseTo(value, 0);
    });
  });

  it('la Très belle de couche 3 devient serrée (+3,5 %) et reste ouverte ; aucune décision ne change', () => {
    const table = optimalTable();
    expect(table[2]![3]!.gap).toBeCloseTo(0.035, 2);
    expect(table[2]![3]!.open).toBe(true);
    expect(table.map((row) => row.map((e) => (e.open ? 'O' : 'V')).join(''))).toEqual([
      'OOOOV',
      'OOOOV',
      'OOOOV',
      'OOOVV',
      'OOVVV',
    ]);
  });
});

describe('gain d’une charge de loupe (fiche loupe.md §4)', () => {
  it('reprend les valeurs de la fiche à 0,1 près', () => {
    const gains = peekGainTable(optimalTable());
    const g = (layer: number, note: number): number => gains[layer - 1]![note - 1]!.toNumber();
    expect(g(4, 4)).toBeCloseTo(13.0, 0);
    expect(g(4, 3)).toBeCloseTo(12.6, 0);
    expect(g(3, 4)).toBeCloseTo(11.3, 0);
    expect(g(3, 3)).toBeCloseTo(8.7, 0);
    expect(g(4, 1)).toBeCloseTo(4.2, 0);
    expect(g(2, 4)).toBeCloseTo(6.0, 0);
  });

  it('jamais négatif (voir ne peut pas coûter) et seulement pour les couches 1 à 4', () => {
    const gains = peekGainTable(optimalTable());
    expect(gains.length).toBe(4);
    for (const row of gains) for (const g of row) expect(g.gte(-1e-9)).toBe(true);
  });
});

describe('mode progression', () => {
  const pose = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+' });

  it('même graine, mêmes options : même partie', () => {
    const again = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+' });
    expect(again.buys).toEqual(pose.buys);
    expect(again.earned[again.ticks]).toBe(pose.earned[pose.ticks]);
  });

  it('dure 15 minutes (18 000 ticks) et achète la loupe en premier, avant 60 s', () => {
    expect(pose.ticks).toBe(SIM_PROGRESS.minutes * 60 * 20);
    expect(pose.buys[0]!.id).toBe('loupe');
    expect(pose.buys[0]!.tick).toBeGreaterThan(0);
    expect(pose.buys[0]!.tick / 20).toBeLessThan(60);
    expect(buyGaps(pose).every((gap) => gap > 0)).toBe(true);
  });

  it('une série compte 20 graines distinctes', () => {
    const series = runSeeds({ profile: 'pose', policy: 'optimale+', minutes: 2 }, SEED);
    expect(series.length).toBe(SIM_PROGRESS.seeds);
    const ends = new Set(series.map((r) => r.earned[r.ticks]));
    expect(ends.size).toBeGreaterThan(5);
  });

  it('sans la loupe dans la boutique : jamais achetée, jamais utilisée', () => {
    const r = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      exclude: ['loupe', 'loupe-recharge', 'loupe-grande'],
    });
    expect(buyTick(r, 'loupe')).toBeNull();
    expect(r.peeks).toBe(0);
    expect(buyTick(r, 'tapis-rapide')).not.toBeNull();
  });

  it('le marteleur ouvre toujours et ne regarde jamais ; le profil pressé attend davantage que le posé', () => {
    const hammer = runProgress({ seed: SEED, profile: 'marteleur', policy: 'ouvrir' });
    expect(PLAYER_PROFILES.marteleur.rushes).toBe(true);
    expect(hammer.peeks).toBe(0);
    const pressed = runProgress({ seed: SEED, profile: 'presse', policy: 'optimale+' });
    expect(idleShareBetween(pressed, 0, pressed.ticks)).toBeGreaterThan(
      idleShareBetween(pose, 0, pose.ticks),
    );
  });

  it('livraison immédiate (option de mesure) : plus aucune attente de socle vide', () => {
    const instant = runProgress({
      seed: SEED,
      profile: 'presse',
      policy: 'optimale+',
      instantWhenEmpty: true,
    });
    expect(instant.longestIdle).toBe(0);
    const normal = runProgress({ seed: SEED, profile: 'presse', policy: 'optimale+' });
    expect(earnedBetween(instant, 0, instant.ticks)).toBeGreaterThan(
      earnedBetween(normal, 0, normal.ticks),
    );
  });

  it('les pièces gagnées comptent les amendes en négatif et les achats ne les diminuent pas', () => {
    // Sans achat possible (loupe et tapis exclus), « gagné » = argent final.
    const r = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      exclude: ['loupe', 'tapis-rapide', 'loupe-recharge', 'loupe-grande'],
      minutes: 3,
    });
    expect(r.buys.length).toBe(0);
    expect(r.earned[r.ticks]).toBeGreaterThan(0);
  });
});

describe('statistiques', () => {
  it('médiane et pire valeur', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(Number.isNaN(median([]))).toBe(true);
    expect(worst([1, 9, 4])).toBe(9);
  });
});

describe('table optimale avec peinture (fiche peinture-doree.md §4)', () => {
  it('valeurs d’ouverture peintes : c5 173,4 · c4 116,3 · c3 78,1 · c2 55,9 · c1 41,7', () => {
    const table = optimalTable({ factor: PAINT.factor });
    [41.7, 55.9, 78.1, 116.3, 173.4].forEach((value, k) => {
      expect(table[k]![0]!.openValue.toNumber()).toBeCloseTo(value, 0);
    });
  });

  it('peinte, on ouvre toutes les notes à toutes les couches (même la Superbe du cœur)', () => {
    const table = optimalTable({ factor: PAINT.factor });
    for (const row of table) for (const entry of row) expect(entry.open).toBe(true);
  });

  it('gain de peindre G_P : cœur +115,6 (Abîmée), +42,4 (Superbe) ; couche 4 +67,5 ; couche 3 +43,9', () => {
    const plain = optimalTable();
    const gilded = optimalTable({ factor: PAINT.factor });
    const gain = (layer: number, note: number): number => {
      const a = plain[layer - 1]![note - 1]!;
      const b = gilded[layer - 1]![note - 1]!;
      const best = (e: typeof a): number => (e.open ? e.openValue : e.sellValue).toNumber();
      return best(b) - best(a);
    };
    expect(gain(5, 1)).toBeCloseTo(115.6, 0);
    expect(gain(5, 5)).toBeCloseTo(42.4, 0);
    expect(gain(4, 1)).toBeCloseTo(67.5, 0);
    expect(gain(3, 1)).toBeCloseTo(43.9, 0);
  });
});

describe('tables avec commande (fiche commandes.md §2.1 et §4)', () => {
  const o2 = orderOf(ORDERS.table[1]!);
  const o1 = orderOf(ORDERS.table[0]!);
  const o4 = orderOf(ORDERS.table[3]!);

  it('livrer remplace vendre : la Belle de couche 3 vaut arrondi(M × prix) avec o2', () => {
    const entry = tableFor(o2, false)[2]![2]!;
    expect(entry.deliver).toBe(true);
    expect(entry.sellValue.toNumber()).toBe(Math.round(26 * o2.mult)); // Belle de couche 3 : 26 pièces
    expect(entry.open).toBe(false);
  });

  it('o2 fait ouvrir la Superbe de couche 2 (≈ 36 contre 32), ce qu’on ne fait pas sans commande', () => {
    expect(optimalTable()[1]![4]!.open).toBe(false);
    const entry = tableFor(o2, false)[1]![4]!;
    expect(entry.open).toBe(true);
    expect(entry.openValue.toNumber()).toBeGreaterThan(32); // 32 = prix de vente de la Superbe de couche 2
  });

  it('cas serrés : la Belle de couche 2 pour o1 (24 contre 24,6 : on ouvre), celle de couche 4 pour o4 (53 contre 48,8 : on livre)', () => {
    const c2 = tableFor(o1, false)[1]![2]!;
    expect(c2.sellValue.toNumber()).toBe(24);
    expect(c2.open).toBe(true);
    const c4 = tableFor(o4, false)[3]![2]!;
    expect(c4.sellValue.toNumber()).toBe(53);
    expect(c4.open).toBe(false);
  });

  it('une commande dorée ne change rien tant que la chaîne n’est pas peinte', () => {
    const g1 = orderOf(ORDERS.golden[0]!);
    expect(tableFor(g1, false)).toBe(tableFor(null, false));
    const painted = tableFor(g1, true)[3]![2]!;
    expect(painted.deliver).toBe(true);
    expect(painted.sellValue.toNumber()).toBe(Math.round(41 * g1.mult)); // Belle de couche 4 : 41 pièces
  });

  it('critères C1 et C2 de la fiche : au moins 2 cases serrées, au moins 1 case où ne pas livrer vaut mieux', () => {
    const cells = orderChoiceCells();
    expect(cells.filter((c) => c.relGap < 0.15).length).toBeGreaterThanOrEqual(2);
    expect(cells.some((c) => c.keepBetter && c.order === 'o1' && c.note === 3)).toBe(true);
  });
});

describe('mode progression : commandes, peinture', () => {
  const full = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+' });

  it('achète le carnet, la peinture et les commandes dorées dans l’ordre de la liste', () => {
    const ids = full.buys.map((b) => b.id);
    expect(ids.indexOf('carnet')).toBeGreaterThan(ids.indexOf('loupe-recharge'));
    expect(ids.indexOf('peinture-doree')).toBeGreaterThan(ids.indexOf('carnet'));
    expect(ids.indexOf('commandes-dorees')).toBeGreaterThan(ids.indexOf('second-pot'));
  });

  it('remplit des commandes, utilise la peinture, et le gain d’une chaîne peinte est compté', () => {
    expect(full.ordersFilled).toBeGreaterThan(0);
    expect(full.paintUses).toBeGreaterThan(0);
    expect(Object.values(full.paintedOutcomes).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    expect(full.chains).toBeGreaterThan(100);
  });

  it('sans le carnet dans la boutique : aucune commande, jamais achetée', () => {
    const r = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      exclude: ['carnet', 'commandes-dorees', 'clients-patients'],
    });
    expect(buyTick(r, 'carnet')).toBeNull();
    expect(r.ordersFilled + r.ordersLeft).toBe(0);
  });

  it('articles donnés au départ, sans achat : la peinture sert, rien n’est acheté', () => {
    const r = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      owned: ['peinture-doree'],
      noBuy: true,
      minutes: 10,
    });
    expect(r.buys.length).toBe(0);
    expect(r.paintUses).toBeGreaterThan(0);
  });

  it('le marteleur ne peint pas et ne livre aucune commande (il ouvre toujours)', () => {
    const r = runProgress({ seed: SEED, profile: 'marteleur', policy: 'ouvrir' });
    expect(r.paintUses).toBe(0);
    expect(r.ordersFilled).toBe(0);
  });

  it('comparaison D1 : mêmes parties, mêmes poupées ; la peinture rapporte quelque chose dans les deux variantes', () => {
    const variants = runPaintVariants(SEED, 1);
    expect(variants.base.length).toBe(1);
    const gap = paintVariantGap(variants);
    expect(gap.heart).toBeGreaterThan(0);
    expect(gap.c4).toBeGreaterThan(0);
    expect(gap.gap).toBeGreaterThanOrEqual(0);
    expect(gap.gap).toBeLessThan(1);
    expect(variants.base[0]!.paintUses).toBe(0);
  });
});
