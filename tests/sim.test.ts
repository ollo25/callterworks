import { describe, expect, it } from 'vitest';
import { drawDoll, salePrice } from '../src/core/doll.ts';
import { num } from '../src/core/numbers.ts';
import { checkCriteria } from '../src/sim/criteria.ts';
import { minutesPerTreasure, runStrategy } from '../src/sim/run.ts';
import {
  findDemoSeeds,
  fixedNames,
  layerSensitiveNotes,
  noteOnlyNames,
  optimalTable,
  STRATEGIES,
} from '../src/sim/strategies.ts';
import { CONTENT_ODDS, MAX_LAYER, NOTES, SIM_CRITERIA } from '../src/data/balance.ts';

const OPTIONS = { seed: 4242, dolls: 400, decisionSeconds: 0.8 };

describe('simulateur', () => {
  it('« vendre » rapporte exactement la somme des prix des poupées 0 à N−1 (même core que le jeu)', () => {
    const report = runStrategy(STRATEGIES.vendre!, OPTIONS);
    let expected = num(0);
    for (let i = 0; i < OPTIONS.dolls; i++) {
      const d = drawDoll(OPTIONS.seed, i);
      expected = expected.add(salePrice(d.layer, d.note));
    }
    expect(report.dolls).toBe(OPTIONS.dolls);
    expect(report.money.eq(expected)).toBe(true);
  });

  it('une stratégie qui ouvre toujours finit chaque chaîne ; le total des chaînes égale l’argent, trésors compris', () => {
    const report = runStrategy(STRATEGIES.ouvrir!, { ...OPTIONS, dolls: 3000 });
    expect(report.dolls).toBe(3000);
    expect(report.chainTotal.eq(report.money)).toBe(true);
    expect(report.treasures).toBeGreaterThan(0);
  });

  it('même graine, même stratégie : même rapport', () => {
    const a = runStrategy(STRATEGIES['arret-3']!, OPTIONS);
    const b = runStrategy(STRATEGIES['arret-3']!, OPTIONS);
    expect(a.money.eq(b.money)).toBe(true);
    expect(a.ticks).toBe(b.ticks);
  });

  it('les listes de stratégies se déduisent de MAX_LAYER et des notes (aucun arret-6)', () => {
    expect(fixedNames()).toEqual(['vendre', 'ouvrir', 'arret-2', 'arret-3', 'arret-4', 'arret-5']);
    expect(fixedNames().length).toBe(MAX_LAYER + 1);
    expect(noteOnlyNames()).toEqual(['note≥2', 'note≥3', 'belles', 'note≥5']);
    for (const name of [...fixedNames(), ...noteOnlyNames(), 'optimale']) {
      expect(STRATEGIES[name]).toBeDefined();
    }
    expect(STRATEGIES['arret-6']).toBeUndefined();
  });

  it('« note≥k » vend si la note vaut au moins k, à toute couche', () => {
    const doll = (layer: number, note: number) => ({
      layer,
      note,
      content: { kind: 'empty' as const },
    });
    for (const layer of [1, 3, 5]) {
      expect(STRATEGIES['belles']!.decide(doll(layer, 4))).toBe('sell');
      expect(STRATEGIES['belles']!.decide(doll(layer, 3))).toBe('open');
      expect(STRATEGIES['note≥2']!.decide(doll(layer, 2))).toBe('sell');
      expect(STRATEGIES['note≥5']!.decide(doll(layer, 4))).toBe('open');
    }
  });

  it('la table optimale ouvre les Abîmées et vend les Superbes de la couche 4 au cœur', () => {
    const table = optimalTable();
    expect(table.length).toBe(MAX_LAYER);
    for (let layer = 1; layer <= MAX_LAYER; layer++) {
      expect(table[layer - 1]![0]!.open).toBe(true);
    }
    for (let layer = 4; layer <= MAX_LAYER; layer++) {
      expect(table[layer - 1]![NOTES.length - 1]!.open).toBe(false);
    }
  });

  it('la moyenne pondérée des notes et le trésor entrent dans la valeur d’ouverture du cœur', () => {
    // ouvrir(cœur) = 0,30 × moyenne(26..52) + 0,37 × moyenne(92..151) = 0,3 × 39 + 0,37 × 121,5 = 56,655
    const heart = optimalTable()[MAX_LAYER - 1]![0]!;
    const heartValue = 0.3 * 39 + CONTENT_ODDS[MAX_LAYER - 1]!.treasure * 121.5;
    expect(heartValue).toBeCloseTo(56.655, 10);
    expect(heart.openValue.toNumber()).toBeCloseTo(56.655, 10);
    // couche 4 : 0,62 × W5 pondéré + 0,12 × 24,5 ; W5 = 0,25×56,655 + 0,22×56,655 + 0,25×85 + 0,2×144 + 0,08×328
    const w5 = 0.47 * heartValue + 0.25 * 85 + 0.2 * 144 + 0.08 * 328;
    const c4 = optimalTable()[3]![0]!;
    expect(c4.openValue.toNumber()).toBeCloseTo(0.62 * w5 + 0.12 * 24.5, 8);
  });

  it('la décision est comptée depuis l’apparition de l’étiquette : appui retenu pendant l’arrivée, joué au début du choix', () => {
    // Poupée n° 0 : arrivée de 10 ticks (lisible dès le tick 0). Décision à 0,4 s (8 ticks) : retenue, jouée au tick 10,
    // vente de 8 ticks => argent crédité au tick 18. Décision à 0,8 s (16 ticks) : exécutée au tick 16 => tick 24.
    const held = runStrategy(STRATEGIES.vendre!, { seed: 7, dolls: 1, decisionSeconds: 0.4 });
    const direct = runStrategy(STRATEGIES.vendre!, { seed: 7, dolls: 1, decisionSeconds: 0.8 });
    expect(held.ticks).toBe(18);
    expect(direct.ticks).toBe(24);
    const first = drawDoll(7, 0);
    for (const r of [held, direct]) {
      expect(r.money.eq(salePrice(first.layer, first.note))).toBe(true);
      expect(r.chainTotal.eq(r.money)).toBe(true);
    }
  });

  it('minutesPerTreasure : minutes de jeu par trésor (infini sans trésor)', () => {
    expect(minutesPerTreasure({ ticks: 20 * 60 * 30, treasures: 3 })).toBeCloseTo(10, 10);
    expect(minutesPerTreasure({ ticks: 1200, treasures: 0 })).toBe(Infinity);
  });

  it('critère 4c : au plus SIM_CRITERIA.minutesPerTreasureMax minutes par trésor, détail chiffré', () => {
    const reports = Object.fromEntries(
      Object.entries(STRATEGIES).map(([name, s]) => [
        name,
        runStrategy(s, { ...OPTIONS, dolls: 3000 }),
      ]),
    );
    const c4 = checkCriteria(reports, optimalTable())[3]!;
    expect(c4.id).toBe(4);
    const minutes = minutesPerTreasure(reports['optimale']!);
    expect(c4.detail).toContain(minutes.toFixed(1));
    expect(c4.title).toContain(String(SIM_CRITERIA.minutesPerTreasureMax));
  });

  it('layerSensitiveNotes repère les notes dont la décision change avec la couche', () => {
    const table = optimalTable();
    const notes = layerSensitiveNotes(table);
    for (const n of notes) {
      const decisions = new Set(table.map((row) => row[n - 1]!.open));
      expect(decisions.size).toBe(2);
    }
    // Une note jamais sensible : l'Abîmée est ouverte partout.
    expect(notes).not.toContain(1);
  });

  it('les graines de démonstration descendent jusqu’au cœur et donnent un trésor avec l’optimale', () => {
    const seeds = findDemoSeeds(drawDoll, 3, 200000);
    expect(seeds.length).toBe(3);
    const optimal = STRATEGIES['optimale']!;
    for (const seed of seeds) {
      let doll = drawDoll(seed, 0);
      while (doll.content.kind === 'doll') {
        expect(optimal.decide(doll)).toBe('open');
        doll = doll.content.doll;
      }
      expect(optimal.decide(doll)).toBe('open');
      expect(doll.layer).toBe(MAX_LAYER);
      expect(doll.content.kind).toBe('treasure');
    }
  });

  it('checkCriteria rend 7 conditions avec un verdict et des chiffres', () => {
    const reports = Object.fromEntries(
      Object.entries(STRATEGIES).map(([name, s]) => [name, runStrategy(s, OPTIONS)]),
    );
    const result = checkCriteria(reports, optimalTable());
    expect(result.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const c of result) {
      expect(typeof c.ok).toBe('boolean');
      expect(c.detail.length).toBeGreaterThan(0);
    }
  });
});
