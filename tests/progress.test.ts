import { describe, expect, it } from 'vitest';
import {
  coinBounds,
  contentOdds,
  grandePrice,
  grandeScale,
  trapFine,
  treasureBounds,
} from '../src/core/doll.ts';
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
  pressureAfterTapis,
  runPaintVariants,
  worst,
} from '../src/sim/progressCriteria.ts';
import {
  bestValue,
  blindOpenValue,
  optimalTable,
  peekGain,
  peekGainTable,
  tableFor,
} from '../src/sim/strategies.ts';
import { GRANDE, SHOP } from '../src/data/shop.ts';

const SEED = 20261107;

describe('table optimale par case (boucle-de-base.md §R3.2, piege.md §R1)', () => {
  it('valeurs d’ouverture par case : c1 29,8 · c2 40,5 à 36,6 · c3 53,4 à 48,4 · c4 66,7 · c5 56,7 (le piège reprend le prix)', () => {
    const table = optimalTable();
    // Valeurs de l'équilibrage du 2026-11-08 (facteurs 0,1 / 0,2 / 1,3 / 2,2 / 5), arrondies à 0,1 : écart toléré 0,06.
    const open = (layer: number): number[] => table[layer - 1]!.map((e) => e.openValue.toNumber());
    const expected = [
      [29.8, 29.8, 29.8, 29.8, 29.8],
      [40.5, 40.5, 39.6, 38.9, 36.6],
      [53.4, 53.3, 52.2, 51.3, 48.4],
      [66.7, 66.7, 66.7, 66.7, 66.7],
      [56.7, 56.7, 56.7, 56.7, 56.7],
    ];
    expected.forEach((row, k) =>
      row.forEach((value, n) => expect(Math.abs(open(k + 1)[n]! - value)).toBeLessThan(0.06)),
    );
  });

  it('décisions du tableau, cas serrés : Très belle de couche 2 (+11,1 %), Très belle de couche 3 (−8,4 %)', () => {
    const table = optimalTable();
    expect(table.map((row) => row.map((e) => (e.open ? 'O' : 'V')).join(''))).toEqual([
      'OOOOV',
      'OOOOV',
      'OOOVV',
      'OOOVV',
      'OOVVV',
    ]);
    expect(table[1]![3]!.gap).toBeCloseTo(0.111, 3);
    expect(table[2]![3]!.gap).toBeCloseTo(-0.084, 3);
  });

  it('valeur par poupée de la politique optimale : 31,43 ± 0,05 ; de « ouvrir » (aveugle) : 12,84 ± 0,05', () => {
    const table = optimalTable();
    const optimal = NOTES.reduce(
      (sum, note, k) => sum + note.weight * bestValue(table[0]![k]!).toNumber(),
      0,
    );
    expect(Math.abs(optimal - 31.43)).toBeLessThan(0.05);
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
    expect(Math.abs(next - 12.84)).toBeLessThan(0.05);
    expect(optimal / next).toBeGreaterThan(2.3); // lire vaut plus de 2,3 fois l'aveugle (mesuré : 2,45)
  });
});

describe('gain d’une charge de loupe (fiche loupe.md §4)', () => {
  it('reprend les valeurs de la fiche à 0,1 près', () => {
    const gains = peekGainTable(optimalTable());
    const g = (layer: number, note: number): number => gains[layer - 1]![note - 1]!.toNumber();
    // Équilibrage du 2026-11-08 : c4 Très belle +18,5 · c3 Très belle +16,4 · c4 Belle +17,2 · c2 Très belle +12,1 ·
    // c3 Belle +11,5 · c1 Très belle +5,9 · c2 Superbe +2,5.
    expect(g(4, 4)).toBeCloseTo(18.5, 1);
    expect(g(3, 4)).toBeCloseTo(16.4, 1);
    expect(g(4, 3)).toBeCloseTo(17.2, 1);
    expect(g(2, 4)).toBeCloseTo(12.1, 1);
    expect(g(3, 3)).toBeCloseTo(11.46, 1);
    expect(g(1, 4)).toBeCloseTo(5.9, 1);
    expect(g(2, 5)).toBeCloseTo(2.5, 1);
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
    expect(hammer.forgoneTotal.gt(0)).toBe(true);
    expect(hammer.forgoneCount).toBeGreaterThan(10);
    expect(hammer.forgoneTotal.toNumber() / hammer.chains).toBeGreaterThan(
      reader.forgoneTotal.toNumber() / reader.chains,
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
  it('valeurs d’ouverture peintes (Abîmée) : c5 198,3 · c4 139,7 · c1 52,8 (facteur 3,5)', () => {
    const table = optimalTable({ factor: PAINT.factor });
    [52.78, 71.4, 98.11, 139.66, 198.29].forEach((value, k) => {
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

  it('gain de peindre G_P : cœur +141,6 (Abîmée), 0 (Superbe, qui se vend) ; couche 4 +72,9 ; couche 3 +44,7', () => {
    const plain = optimalTable();
    const gilded = optimalTable({ factor: PAINT.factor });
    const gain = (layer: number, note: number): number => {
      const a = plain[layer - 1]![note - 1]!;
      const b = gilded[layer - 1]![note - 1]!;
      const best = (e: typeof a): number => (e.open ? e.openValue : e.sellValue).toNumber();
      return best(b) - best(a);
    };
    expect(gain(5, 1)).toBeCloseTo(141.6, 0);
    expect(gain(5, 5)).toBeCloseTo(0, 5);
    expect(gain(4, 1)).toBeCloseTo(72.9, 0);
    expect(gain(3, 1)).toBeCloseTo(44.7, 0);
  });
});

describe('tables avec commande (fiche commandes.md §2.1 et §4)', () => {
  const o2 = orderOf(ORDERS.table[1]!);
  const o1 = orderOf(ORDERS.table[0]!);
  const o4 = orderOf(ORDERS.table[3]!);

  it('livrer remplace vendre : la Belle de couche 3 vaut arrondi(M × prix) avec o2', () => {
    const entry = tableFor(o2, false)[2]![2]!;
    expect(entry.deliver).toBe(true);
    expect(entry.sellValue.toNumber()).toBe(Math.round(33 * o2.mult)); // Belle de couche 3 : 33 pièces
    expect(entry.open).toBe(false);
  });

  it('o2 (couche 3) relève la valeur d’ouverture de la couche 2 sans faire ouvrir la Superbe (80 en vente)', () => {
    const entry = tableFor(o2, false)[1]![4]!;
    expect(entry.open).toBe(false);
    expect(entry.sellValue.toNumber()).toBe(80);
    expect(entry.openValue.toNumber()).toBeGreaterThan(optimalTable()[1]![4]!.openValue.toNumber());
  });

  it('cas serrés (loupe, commandes §R1) : o1 Belle de couche 2 (livrer 42 contre 39,6) et o4 Belle de couche 4 (livrer 69 contre 66,7)', () => {
    const c2 = tableFor(o1, false)[1]![2]!;
    expect(c2.sellValue.toNumber()).toBe(Math.round(21 * o1.mult));
    expect(c2.open).toBe(false);
    expect(c2.openValue.toNumber()).toBeCloseTo(39.6, 1);
    const c4 = tableFor(o4, false)[3]![2]!;
    expect(c4.sellValue.toNumber()).toBe(Math.round(53 * o4.mult));
    expect(c4.open).toBe(false);
    expect(c4.openValue.toNumber()).toBeCloseTo(66.7, 1);
  });

  it('une commande dorée ne change rien tant que la chaîne n’est pas peinte', () => {
    const g1 = orderOf(ORDERS.golden[0]!);
    expect(tableFor(g1, false)).toBe(tableFor(null, false));
    const painted = tableFor(g1, true)[3]![2]!;
    expect(painted.deliver).toBe(true);
    expect(painted.sellValue.toNumber()).toBe(Math.round(53 * g1.mult)); // Belle de couche 4 : 53 pièces
  });

  it('critères C1 et C2 : au moins 2 cases serrées (dont o1 et o4 sur la Belle), au moins 1 case où ne pas livrer vaut mieux (o6 Ordinaire)', () => {
    const cells = orderChoiceCells();
    expect(cells.filter((c) => c.relGap < 0.15).length).toBeGreaterThanOrEqual(2);
    expect(cells.some((c) => c.relGap < 0.15 && c.order === 'o1' && c.note === 3)).toBe(true);
    expect(cells.some((c) => c.relGap < 0.15 && c.order === 'o4' && c.note === 3)).toBe(true);
    expect(cells.some((c) => c.keepBetter && c.order === 'o6' && c.note === 2)).toBe(true);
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

describe('verrous et Grande dans le simulateur (progression-15-min §R2.8, la-grande.md §7)', () => {
  const pose = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+' });

  it('l’acheteur respecte les verrous : aucun article acheté avant son déblocage, tick de déblocage noté', () => {
    for (const item of SHOP) {
      const bought = buyTick(pose, item.id);
      const unlocked = pose.unlocks[item.id];
      expect(unlocked).toBeDefined();
      expect(unlocked!).toBeLessThanOrEqual(ticksFor(item.unlockSeconds) || unlocked!);
      if (bought !== null) expect(bought).toBeGreaterThanOrEqual(unlocked!);
    }
    // Les verrous retardent bien l'achat : le carnet n'est pas acheté avant ses 35 poupées ni ses 3:00.
    const carnet = SHOP.find((i) => i.id === 'carnet')!;
    const entry = pose.buys.find((b) => b.id === 'carnet')!;
    expect(entry.dolls >= carnet.unlockDolls || entry.tick >= ticksFor(carnet.unlockSeconds)).toBe(
      true,
    );
  });

  it('la Grande est achetée dès qu’elle est offerte et payable, tous profils, et sa mise est rendue en fin de chaîne', () => {
    const grandes = pose.buys.filter((b) => b.id === 'grande');
    expect(grandes.length).toBe(pose.grandeBought);
    expect(grandes.length).toBeGreaterThan(0);
    expect(grandes[0]!.dolls).toBeGreaterThanOrEqual(GRANDE.firstUnlockDolls);
    expect(pose.grandeSold + pose.grandeOpened).toBeGreaterThan(0);
    // Le marteleur n'a jamais 2 500 d'avance : pas de Grande avant 15:00.
    const hammer = runProgress({ seed: SEED, profile: 'marteleur', policy: 'ouvrir' });
    expect(hammer.grandeBought).toBe(0);
    // Sans achat de Grande : même partie, mais aucune ligne `grande`.
    const without = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      exclude: ['grande'],
    });
    expect(without.buys.some((b) => b.id === 'grande')).toBe(false);
  });

  it('agrégats d’argent en Decimal', () => {
    expect(pose.finalMoney.gte(0)).toBe(true);
    expect(pose.finesTotal.gte(0)).toBe(true);
    expect(pose.forgoneTotal.gt(0)).toBe(true);
    expect(pose.nextGrandePrice.toNumber()).toBe(grandePrice(pose.grandeBought + 1).toNumber());
  });

  it('P4a’ : plancher = max(0 ; 1 − s_jeu / intervalle), excès = socle vide − plancher', () => {
    const p = pressureAfterTapis(
      runProgress({ seed: SEED, profile: 'presse', policy: 'optimale+' }),
    );
    expect(p.floor).toBeCloseTo(Math.max(0, 1 - p.gameSeconds / 3.3), 10);
    expect(p.excess).toBeCloseTo(p.idle - p.floor, 10);
    expect(p.gameSeconds).toBeGreaterThan(1);
  });

  it('G1 statique : optimale / prix ≈ 1,147 et aveugle / prix ≈ 0,494 (fiche la-grande.md §4)', () => {
    const optimal = optimalTable()[0]![GRANDE.outerNote - 1]!.openValue;
    expect(optimal.div(GRANDE.innerDivisor).toNumber()).toBeCloseTo(1.147, 2);
    expect(blindOpenValue(1, GRANDE.outerNote).div(GRANDE.innerDivisor).toNumber()).toBeCloseTo(
      0.494,
      2,
    );
  });

  it('gain d’une charge de loupe : à l’échelle 1, la même valeur que la table ; sur la Grande, un ordre de grandeur de plus', () => {
    const table = optimalTable();
    const gains = peekGainTable(table);
    expect(peekGain(table, 2, 4).toNumber()).toBeCloseTo(gains[1]![3]!.toNumber(), 9);
    const scale = grandeScale(1);
    const grande = peekGain(table, 1, GRANDE.outerNote, 1, scale, grandePrice(1)).toNumber();
    expect(grande).toBeGreaterThan(100); // fiche : ≈ + 700 pour une charge sur la 1re Grande
    expect(grande).toBeLessThan(2000);
  });
});
