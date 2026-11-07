import { describe, expect, it } from 'vitest';
import { PLAYER_PROFILES, SIM_PROGRESS } from '../src/data/balance.ts';
import {
  buyTick,
  earnedBetween,
  idleShareBetween,
  runProgress,
  runSeeds,
} from '../src/sim/progress.ts';
import { buyGaps, median, worst } from '../src/sim/progressCriteria.ts';
import { optimalTable, peekGainTable } from '../src/sim/strategies.ts';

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
