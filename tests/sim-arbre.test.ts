// Simulateur et arbre (étape 8a) : politiques d'achat, Deux mains, Secouer, critères P2', Ch1, D2, S1.
import { describe, expect, it } from 'vitest';
import { createGame, step, type Slot } from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { NOTES, PLAYER_PROFILES, PROGRESS_CRITERIA, SIM_PROGRESS } from '../src/data/balance.ts';
import {
  GUARD_ID,
  LOUPE_ID,
  nodeById,
  SHAKE_ID,
  TREE,
  TWO_HANDS_ID,
  type TreeNode,
} from '../src/data/tree.ts';
import { INPUT } from '../src/data/feel.ts';
import { pickNode, runProgress, wantsShake, type ToolContext } from '../src/sim/progress.ts';
import {
  checkHumain,
  checkProgressCriteria,
  checkShake,
  checkTwoHands,
  choiceShare,
  NOVELTIES,
  NOVELTY_GROUPS,
  noveltyGap,
  runSuite,
  sameNatureInARow,
  type TwoHandsRuns,
} from '../src/sim/progressCriteria.ts';
import { optimalTable, shakeGain, shakeGainTable } from '../src/sim/strategies.ts';
import { ticksFor } from '../src/core/game.ts';
import { putAtSocle, run } from './helpers.ts';

const SEED = 20261107;
const byId = (id: string): TreeNode => nodeById(id)!;

describe('politiques d’achat dans l’arbre', () => {
  const offered = ['R1', 'C1', 'M1', 'A1'].map(byId);

  it('« moins cher d’abord » : le nœud achetable le moins cher', () => {
    expect(pickNode(offered)?.id).toBe('R1');
    expect(pickNode(offered, 'moins-cher')?.id).toBe('R1');
    expect(pickNode(offered.slice(1))?.id).toBe('C1');
    expect(pickNode([])).toBeNull();
  });

  it('« branche X d’abord » : la branche choisie, le moins cher d’abord, puis les autres', () => {
    expect(pickNode(offered, { branche: 'audace' })?.id).toBe('A1');
    expect(pickNode(offered, { branche: 'mains' })?.id).toBe('M1');
    expect(pickNode(offered, { branche: 'clients' })?.id).toBe('C1');
    // Aucun nœud de la branche : retombe sur le moins cher.
    expect(
      pickNode(
        offered.filter((n) => n.branch !== 'audace'),
        { branche: 'audace' },
      )?.id,
    ).toBe('R1');
    const two = ['R1', 'R2'].map(byId);
    expect(pickNode(two, { branche: 'regard' })?.id).toBe('R1');
  });

  it('la politique « branche d’abord » change l’ordre des achats d’une partie', () => {
    const cheapest = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+', minutes: 8 });
    const mains = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      minutes: 8,
      buyPolicy: { branche: 'mains' },
    });
    expect(cheapest.buys[0]!.id).toBe('R1');
    expect(mains.buys[0]!.id).toBe('M1');
    expect(mains.buys.slice(0, 2).map((b) => b.id)).toEqual(['M1', 'M3']);
  });
});

describe("P2' : écart entre nœuds façon de jouer", () => {
  it('les nœuds « chiffres » (nature N) ne comptent pas comme nouveautés', () => {
    expect([...NOVELTIES].sort()).toEqual(
      [
        'A1',
        'A3',
        'A4',
        'A5a',
        'A5b',
        'C1',
        'C2',
        'C3a',
        'C3b',
        'C4',
        'M1',
        'M3',
        'R1',
        'R3',
        'R4',
        'V1',
      ].sort(),
    );
    for (const id of ['R2', 'M2', 'A2']) expect(NOVELTIES).not.toContain(id);
    // Un carrefour ne fait qu'un groupe : on n'achète qu'une des deux versions.
    expect(NOVELTY_GROUPS).toContainEqual(['C3a', 'C3b']);
    expect(NOVELTY_GROUPS).toContainEqual(['A5a', 'A5b']);
    expect(NOVELTY_GROUPS).toHaveLength(14);
  });

  it('contrôle des données : jamais deux nœuds de même nature à la suite sur le chemin « moins cher d’abord »', () => {
    expect(sameNatureInARow()).toEqual([]);
  });

  it('l’écart compte depuis 0 et jusqu’à la fin tant qu’il reste une nouveauté à acheter', () => {
    const base = runProgress({ seed: SEED, profile: 'marteleur', policy: 'ouvrir', minutes: 4 });
    // Le marteleur n'achète pas tout en 4 minutes : le temps qui reste compte.
    expect(base.buys.length).toBeLessThan(TREE.length);
    expect(noveltyGap(base)).toBeGreaterThan(0);
    expect(noveltyGap(base)).toBeLessThanOrEqual(base.ticks);
    const all = {
      ...base,
      ticks: 100000,
      buys: NOVELTY_GROUPS.map((group, k) => ({ id: group[0]!, tick: (k + 1) * 100, dolls: 0 })),
    };
    expect(noveltyGap(all)).toBe(100); // tout est acheté : le temps après le dernier achat ne compte pas
  });
});

describe('Ch1 : fenêtre de choix', () => {
  const r = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+' });

  it('un relevé par seconde de jeu, à 0, 1 ou 2 (sans objet)', () => {
    expect(r.choice.length).toBe(SIM_PROGRESS.minutes * 60 + 1);
    for (const sample of r.choice) expect([0, 1, 2]).toContain(sample);
    expect(r.choice.some((sample) => sample === 1)).toBe(true);
  });

  it('la part est un rapport entre 0 et 1, et vaut 1 si tout est sans objet', () => {
    const share = choiceShare(r);
    expect(share).toBeGreaterThanOrEqual(0);
    expect(share).toBeLessThanOrEqual(1);
    expect(choiceShare({ ...r, choice: new Uint8Array([2, 2, 2]) })).toBe(1);
    expect(choiceShare({ ...r, choice: new Uint8Array([1, 1, 0, 0, 2]) })).toBe(0.5);
  });
});

describe('S1 : secouer', () => {
  it('le gain est exact : P(vide) × prix si on allait ouvrir ; max(0, ouvrir − (1 − P(vide)) × prix) si on allait vendre', () => {
    const table = optimalTable();
    // c4 Belle (vendre 53, ouvrir 66,7, vide 26 %) : on ouvrirait, secouer rapporte 0,26 × 53 = 13,8.
    expect(shakeGain(table[3]![2]!, 4).toNumber()).toBeCloseTo(0.26 * 53, 1);
    // c4 Superbe (vendre 205, ouvrir 66,7) : on vendrait, secouer ne change rien.
    expect(shakeGain(table[3]![4]!, 4).toNumber()).toBe(0);
    // Jamais négatif.
    for (const row of shakeGainTable(table)) for (const g of row) expect(g.gte(0)).toBe(true);
    expect(shakeGainTable(table)).toHaveLength(4); // couches 1 à 4 : le cœur ne se secoue pas
  });

  it('le critère S1 est évalué : au moins 3 cases où secouer paie et 3 où il ne paie pas', () => {
    const s1 = checkShake();
    expect(s1.id).toBe('S1');
    expect(s1.ok).toBe(true);
    expect(PROGRESS_CRITERIA.shakeCellsYesMin).toBe(3);
    expect(s1.detail).toContain('cases où secouer paie');
    expect(NOTES).toHaveLength(5);
  });

  it('le joueur simulé secoue quand le gain dépasse le seuil, jamais sans R3 ni une poupée regardée', () => {
    const game = createGame(SEED, { owned: [SHAKE_ID] });
    game.events.sellSilent = 3; // l'objectif de R4 est rempli : plus de secousse « à tout prix »
    const ctx: ToolContext = {
      useTools: true,
      paintRule: 'auto',
      fullDolls: 0,
      reserve: false,
      useShake: true,
    };
    const belle4: Slot = { index: 9, doll: { layer: 4, note: 3, content: { kind: 'empty' } } };
    const ordinaire1: Slot = { index: 10, doll: { layer: 1, note: 2, content: { kind: 'empty' } } };
    putAtSocle(game, belle4);
    expect(wantsShake(game, belle4, ctx)).toBe(true); // c4 Belle : 13,8 ≥ le seuil
    expect(wantsShake(game, belle4, { ...ctx, useShake: false })).toBe(false);
    putAtSocle(game, ordinaire1);
    expect(wantsShake(game, ordinaire1, ctx)).toBe(false); // c1 Ordinaire : gain ≈ 0
    const bare = createGame(SEED);
    putAtSocle(bare, belle4);
    expect(wantsShake(bare, belle4, ctx)).toBe(false); // sans R3
  });

  it('une partie avec R3 secoue et vend les poupées qui font « silence »', () => {
    const r = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      minutes: 10,
      noBuy: true,
      owned: [LOUPE_ID, SHAKE_ID],
    });
    expect(r.shakes).toBeGreaterThan(5);
    const without = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      minutes: 10,
      noBuy: true,
      owned: [LOUPE_ID],
    });
    expect(without.shakes).toBe(0);
    expect(INPUT.minReadSeconds).toBeGreaterThan(0);
  });
});

describe('D2 : Deux mains dans le simulateur', () => {
  const each = (
    profile: 'reflechie' | 'marteleur',
    owned: string[],
  ): ReturnType<typeof runProgress>[] =>
    Array.from({ length: 4 }, (_, k) =>
      runProgress({
        seed: SEED + k,
        profile,
        policy: profile === 'marteleur' ? 'ouvrir' : 'optimale+',
        minutes: 4,
        noBuy: true,
        owned,
      }),
    );
  const hands: TwoHandsRuns = {
    reflechie: {
      without: each('reflechie', [GUARD_ID]),
      with: each('reflechie', [GUARD_ID, TWO_HANDS_ID]),
    },
    marteleur: {
      without: each('marteleur', [GUARD_ID]),
      with: each('marteleur', [GUARD_ID, TWO_HANDS_ID]),
    },
  };

  it('le joueur qui lit pose beaucoup plus de poupées avec M3 ; le marteleur ne gagne rien', () => {
    const dolls = (list: typeof hands.reflechie.with): number =>
      list.reduce((s, x) => s + x.dollsPlaced, 0);
    const gain = dolls(hands.reflechie.with) / dolls(hands.reflechie.without) - 1;
    expect(gain).toBeGreaterThanOrEqual(PROGRESS_CRITERIA.twoHandsReflechieMin);
    expect(dolls(hands.marteleur.with) / dolls(hands.marteleur.without) - 1).toBeLessThanOrEqual(
      PROGRESS_CRITERIA.twoHandsMarteleurMax,
    );
    // Sans aucun geste de déplacement : la suivante se pose seule au 2e socle (RM1, RM3).
    expect(hands.reflechie.with.every((x) => x.secondSocle > 10)).toBe(true);
    expect(hands.reflechie.without.every((x) => x.secondSocle === 0)).toBe(true);
  });

  it('le critère D2 est calculé sur ces parties', () => {
    const d2 = checkTwoHands(hands);
    expect(d2.id).toBe('D2');
    expect(d2.ok).toBe(true);
  });

  it('les règles d’arrivée tiennent avec M3 : jamais plus de 2 poupées fermées devant soi avant un départ', () => {
    for (const r of [...hands.reflechie.with, ...hands.marteleur.with]) {
      expect(r.maxClosedAhead).toBeLessThanOrEqual(2);
      expect(r.earlyDeparts).toBe(0);
    }
    const game = createGame(SEED, { owned: [GUARD_ID, TWO_HANDS_ID] });
    run(game, ticksFor(2));
    expect(step).toBeDefined();
    expect(num(0).eq(0)).toBe(true);
  });
});

describe('suite complète restreinte (option --only)', () => {
  it('runSuite ne lance que les séries demandées ; les critères manquants ne cassent pas', () => {
    const suite = runSuite(SEED, [
      'pose',
      'lent',
      'presse',
      'marteleur',
      'marteleur sans deux mains',
      'marteleur déplace',
    ]);
    expect(Object.keys(suite)).toEqual([
      'pose',
      'lent',
      'presse',
      'marteleur',
      'marteleur sans deux mains',
      'marteleur déplace',
    ]);
    const ids = checkProgressCriteria(suite).map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['P1', "P2'", 'Ch1', 'P3', 'A1', 'S1', 'G1']));
    expect(ids.some((id) => id.startsWith('M1'))).toBe(false);
    for (const gone of ['P5', 'P6', 'P8', 'G2']) expect(ids).not.toContain(gone);
  }, 120000);
});

describe('joueur humain mesuré (critère H1)', () => {
  it('le profil humain décide plus lentement que lent ; H1 : la Grande avant la limite, médiane des graines', () => {
    expect(PLAYER_PROFILES.humain.decisionSeconds).toBeGreaterThan(
      PLAYER_PROFILES.lent.decisionSeconds,
    );
    const suite = runSuite(SEED, ['humain']);
    const humain = suite['humain']!;
    expect(humain.profile).toBe('humain');
    const result = checkHumain(humain);
    expect(result.id).toBe('H1');
    expect(result.ok).toBe(true);
    // Le même joueur dont l'achat de la Grande arrive trop tard : ÉCHEC.
    const late = {
      ...humain,
      reports: humain.reports.map((r) => ({
        ...r,
        buys: r.buys.map((b) =>
          b.id === 'A3'
            ? { ...b, tick: ticksFor(PROGRESS_CRITERIA.humainGrandeMinutes * 60 + 1) }
            : b,
        ),
      })),
    };
    expect(checkHumain(late).ok).toBe(false);
    // Avec la série présente, checkProgressCriteria la rapporte.
    expect(
      checkProgressCriteria({
        ...suite,
        ...runSuite(SEED, [
          'pose',
          'lent',
          'presse',
          'marteleur',
          'marteleur sans deux mains',
          'marteleur déplace',
        ]),
      }).map((c) => c.id),
    ).toContain('H1');
  }, 120000);
});
