import { describe, expect, it } from 'vitest';
import { coinBounds, contentOdds, trapFine, treasureBounds } from '../src/core/doll.ts';
import { act, createGame, step, ticksFor } from '../src/core/game.ts';
import { orderOf } from '../src/core/orders.ts';
import {
  MAX_LAYER,
  NOTES,
  ORDERS,
  PAINT,
  PLAYER_PROFILES,
  SIM_PROGRESS,
} from '../src/data/balance.ts';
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
import { bestValue, optimalTable, peekGainTable, tableFor } from '../src/sim/strategies.ts';

const SEED = 20261107;

describe('table optimale par case (boucle-de-base.md §R3.2, piege.md §R1)', () => {
  it('valeurs d’ouverture par case : c1 25,7 · c2 35,0 à 31,5 · c3 46,5 à 39,0 · c4 59,2 · c5 57,8 (le piège reprend le prix)', () => {
    const table = optimalTable();
    // Valeurs de la fiche (arrondies à 0,1) : écart toléré 0,06 (31,449 contre 31,5).
    const open = (layer: number): number[] => table[layer - 1]!.map((e) => e.openValue.toNumber());
    const expected = [
      [25.7, 25.7, 25.7, 25.7, 25.7],
      [35.0, 34.7, 34.3, 33.4, 31.5],
      [46.5, 46.0, 45.1, 43.1, 39.0],
      [59.3, 59.3, 59.3, 59.3, 59.3],
      [57.8, 57.8, 57.8, 57.8, 57.8],
    ];
    expected.forEach((row, k) =>
      row.forEach((value, n) => expect(Math.abs(open(k + 1)[n]! - value)).toBeLessThan(0.06)),
    );
  });

  it('décisions du tableau R3.2, cas serrés : Très belle de couche 2 (+4,3 %), Belle du cœur (−12,4 %)', () => {
    const table = optimalTable();
    expect(table.map((row) => row.map((e) => (e.open ? 'O' : 'V')).join(''))).toEqual([
      'OOOOV',
      'OOOOV',
      'OOOVV',
      'OOOVV',
      'OOVVV',
    ]);
    expect(table[1]![3]!.gap).toBeCloseTo(0.043, 3);
    expect(table[4]![2]!.gap).toBeCloseTo(-0.124, 3);
  });

  it('valeur par poupée de la politique optimale : 26,84 ± 0,05 ; de « ouvrir » (aveugle) : 12,45 ± 0,05', () => {
    const table = optimalTable();
    const optimal = NOTES.reduce(
      (sum, note, k) => sum + note.weight * bestValue(table[0]![k]!).toNumber(),
      0,
    );
    expect(Math.abs(optimal - 26.84)).toBeLessThan(0.05);
    // Récurrence exacte de « toujours ouvrir » : l'amende dépend de la note de la poupée ouverte.
    let next = 0;
    for (let layer = MAX_LAYER; layer >= 1; layer--) {
      const odds = contentOdds(layer);
      const coins = coinBounds(layer);
      const treasure = treasureBounds();
      let mean = 0;
      NOTES.forEach((note, k) => {
        const value =
          odds.doll * next +
          odds.coins * (coins.min.toNumber() + coins.max.toNumber()) * 0.5 +
          odds.treasure * (treasure.min.toNumber() + treasure.max.toNumber()) * 0.5 -
          odds.trap * trapFine(layer, k + 1).toNumber();
        mean += note.weight * value;
      });
      next = mean;
    }
    expect(Math.abs(next - 12.45)).toBeLessThan(0.05);
    expect(optimal / next).toBeGreaterThan(2.1); // lire vaut plus de 2 fois l'aveugle (cible de la fiche : 2,16)
  });
});

describe('gain d’une charge de loupe (fiche loupe.md §4)', () => {
  it('reprend les valeurs de la fiche à 0,1 près', () => {
    const gains = peekGainTable(optimalTable());
    const g = (layer: number, note: number): number => gains[layer - 1]![note - 1]!.toNumber();
    // Révision 1 de loupe.md : c4 Très belle +15,0 · c3 Très belle +13,1 · c4 Belle +12,6 · c2 Très belle +11,2 ·
    // c3 Belle +9,6 · c1 Très belle +5,2 · c2 Superbe +2,0.
    expect(g(4, 4)).toBeCloseTo(15.0, 1);
    expect(g(3, 4)).toBeCloseTo(13.1, 1);
    expect(g(4, 3)).toBeCloseTo(12.6, 1);
    expect(g(2, 4)).toBeCloseTo(11.2, 1);
    expect(g(3, 3)).toBeCloseTo(9.6, 1);
    expect(g(1, 4)).toBeCloseTo(5.2, 1);
    expect(g(2, 5)).toBeCloseTo(2.0, 1);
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
    expect(buyTick(r, 'carnet')).not.toBeNull();
  });

  it('le marteleur ouvre toujours et ne regarde jamais ; le profil pressé attend davantage que le posé', () => {
    const hammer = runProgress({ seed: SEED, profile: 'marteleur', policy: 'ouvrir' });
    expect(PLAYER_PROFILES.marteleur.pressSeconds).toBe(0.15);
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
      exclude: ['loupe', 'loupe-recharge', 'carnet'],
      minutes: 3,
    });
    expect(r.buys.length).toBe(0);
    expect(r.earned[r.ticks]).toBeGreaterThan(0);
  });
});

describe('profils de M1 (progression-15-min.md §R1.2)', () => {
  const lowTicks = ticksFor(PLAYER_PROFILES.reflechie.decisionMinSeconds);
  const highTicks = ticksFor(PLAYER_PROFILES.reflechie.decisionMaxSeconds);

  it('la lecture de la réfléchie dure toujours de 16 à 30 ticks, avec de la variété', () => {
    expect([lowTicks, highTicks]).toEqual([16, 30]);
    const r = runProgress({ seed: SEED, profile: 'reflechie', policy: 'optimale+', minutes: 5 });
    expect(r.readDraws.length).toBeGreaterThan(50);
    for (const ticks of r.readDraws) {
      expect(ticks).toBeGreaterThanOrEqual(lowTicks);
      expect(ticks).toBeLessThanOrEqual(highTicks);
      expect(Number.isInteger(ticks)).toBe(true);
    }
    expect(new Set(r.readDraws).size).toBeGreaterThan(8);
    const mean = r.readDraws.reduce((a, b) => a + b, 0) / r.readDraws.length;
    expect(mean / 20).toBeGreaterThan(1.0); // moyenne attendue 1,15 s
    expect(mean / 20).toBeLessThan(1.3);
  });

  it('mêmes temps pour une même graine, même avec d’autres achats (générateur à part) ; autres temps pour une autre graine', () => {
    const base = { profile: 'reflechie', policy: 'optimale+', minutes: 3 } as const;
    const a = runProgress({ seed: SEED, ...base });
    const b = runProgress({ seed: SEED, ...base });
    expect(b.readDraws).toEqual(a.readDraws);
    const other = runProgress({ seed: SEED, ...base, exclude: ['loupe'] });
    expect(other.readDraws.slice(0, 15)).toEqual(a.readDraws.slice(0, 15));
    const c = runProgress({ seed: SEED + 1, ...base });
    expect(c.readDraws.slice(0, 15)).not.toEqual(a.readDraws.slice(0, 15));
  });

  it('la réfléchie ne regarde plus à 0,8 s fixe : ses décisions suivent les temps tirés', () => {
    const r = runProgress({ seed: SEED, profile: 'reflechie', policy: 'optimale+', minutes: 5 });
    const posed = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+', minutes: 5 });
    expect(r.earned[r.ticks]).not.toBe(posed.earned[posed.ticks]);
  });

  it('marteler appelle act exactement une fois tous les 3 ticks (Ouvrir), et rien d’autre', () => {
    expect(ticksFor(PLAYER_PROFILES.marteleur.pressSeconds)).toBe(3);
    const minutes = 3;
    const r = runProgress({
      seed: SEED,
      profile: 'marteleur',
      policy: 'ouvrir',
      minutes,
      noBuy: true,
    });
    expect(r.presses).toBe((minutes * 60 * 20) / 3);
    expect(r.peeks).toBe(0);
    expect(r.paintUses).toBe(0);
    expect(r.ordersFilled).toBe(0);
    // Même résultat qu'une boucle écrite à la main : step, puis act(open) tous les 3 ticks.
    const game = createGame(SEED);
    for (let t = 1; t <= minutes * 60 * 20; t++) {
      step(game);
      if (game.tick % 3 === 0) act(game, 'open');
    }
    expect(r.earned[r.ticks]).toBe(game.money.toNumber());
    // Les autres profils n'appuient pas à ce rythme.
    const pose = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+', minutes: 1 });
    expect(pose.presses).toBe(0);
  });

  it('« renoncé » est compté : le marteleur renonce à beaucoup, la réfléchie à bien moins', () => {
    const hammer = runProgress({ seed: SEED, profile: 'marteleur', policy: 'ouvrir', minutes: 5 });
    const reader = runProgress({
      seed: SEED,
      profile: 'reflechie',
      policy: 'optimale+',
      minutes: 5,
    });
    expect(hammer.forgoneTotal).toBeGreaterThan(0);
    expect(hammer.forgoneCount).toBeGreaterThan(10);
    expect(hammer.forgoneTotal / hammer.chains).toBeGreaterThan(
      reader.forgoneTotal / reader.chains,
    );
    expect(hammer.finesPaid).toBeLessThanOrEqual(hammer.trapsOpened);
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
  it('valeurs d’ouverture peintes (Abîmée) : c5 173,4 · c4 120,7 (peinture-doree.md R1) · c1 44,2', () => {
    const table = optimalTable({ factor: PAINT.factor });
    [44.2, 59.9, 83.5, 120.7, 173.4].forEach((value, k) => {
      expect(table[k]![0]!.openValue.toNumber()).toBeCloseTo(value, 1);
    });
  });

  it('peinte, on ouvre les notes 1 à 4 partout ; la Superbe se vend dès la couche 2 (peindre une Superbe est une erreur)', () => {
    const table = optimalTable({ factor: PAINT.factor });
    expect(table.map((row) => row.map((e) => (e.open ? 'O' : 'V')).join(''))).toEqual([
      'OOOOO',
      'OOOOV',
      'OOOOV',
      'OOOOV',
      'OOOOV',
    ]);
  });

  it('gain de peindre G_P : cœur +115,6 (Abîmée), 0 (Superbe, qui se vend) ; couche 4 +61,5 ; couche 3 +37,0', () => {
    const plain = optimalTable();
    const gilded = optimalTable({ factor: PAINT.factor });
    const gain = (layer: number, note: number): number => {
      const a = plain[layer - 1]![note - 1]!;
      const b = gilded[layer - 1]![note - 1]!;
      const best = (e: typeof a): number => (e.open ? e.openValue : e.sellValue).toNumber();
      return best(b) - best(a);
    };
    expect(gain(5, 1)).toBeCloseTo(115.6, 0);
    expect(gain(5, 5)).toBeCloseTo(0, 5);
    expect(gain(4, 1)).toBeCloseTo(61.5, 0);
    expect(gain(3, 1)).toBeCloseTo(37.0, 0);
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

  it('o2 (couche 3) relève la valeur d’ouverture de la couche 2 sans faire ouvrir la Superbe (52,7 contre 64)', () => {
    const entry = tableFor(o2, false)[1]![4]!;
    expect(entry.open).toBe(false);
    expect(entry.sellValue.toNumber()).toBe(64);
    expect(entry.openValue.toNumber()).toBeGreaterThan(optimalTable()[1]![4]!.openValue.toNumber());
  });

  it('cas serrés (loupe, commandes §R1) : o1 Belle de couche 2 (32 contre 34,3) et o4 Belle de couche 4 (53 contre 59,2) : ne pas livrer', () => {
    const c2 = tableFor(o1, false)[1]![2]!;
    expect(c2.sellValue.toNumber()).toBe(32);
    expect(c2.open).toBe(true);
    expect(c2.openValue.toNumber()).toBeCloseTo(34.3, 1);
    const c4 = tableFor(o4, false)[3]![2]!;
    expect(c4.sellValue.toNumber()).toBe(53);
    expect(c4.open).toBe(true);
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
    expect(cells.some((c) => c.keepBetter && c.order === 'o4' && c.note === 3)).toBe(true);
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
