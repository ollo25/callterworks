// Simulateur de l'étape 9 (fiche docs/mecaniques/etape-09.md §6) : tables des maudites, de l'Oreille fine, politiques (maudites,
// vitrine, collectionneur, objectifs), parties dédoublées, carrefours, critères statiques.
import { describe, expect, it } from 'vitest';
import { cursedChainPrice, cursedSellPrice, SUPERBE_NOTE } from '../src/core/collection.ts';
import { createGame, type Game, type Slot } from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { drawOrder } from '../src/core/orders.ts';
import { NOTES, PROGRESS_CRITERIA, SIM_PROGRESS } from '../src/data/balance.ts';
import { EAR_ID, GUARD_ID, SHAKE_ID, VITRINE_ID } from '../src/data/tree.ts';
import { checkS2, measureMalusCosts } from '../src/sim/etape9Criteria.ts';
import {
  cedeRule,
  malusCost,
  runProgress,
  storeSuperbes,
  wantsCede,
  wantsObjectiveKeep,
  wantsObjectiveOpen,
  wantsPeekAfterShake,
  wantsShake,
  type ToolContext,
} from '../src/sim/progress.ts';
import { groupTick, noveltyGap, NOVELTY_GROUPS } from '../src/sim/progressCriteria.ts';
import {
  optimalTable,
  peekGainAfterShake,
  shakeGain,
  shakeGainEar,
  shakeOutcomes,
} from '../src/sim/strategies.ts';
import { putAtSocle } from './helpers.ts';

const SEED = 20261107;
const slot = (layer: number, note: number, index = 5): Slot => ({
  index,
  doll: { layer, note, content: { kind: 'empty' } },
});

describe('tables des maudites (A4)', () => {
  const plain = optimalTable();
  const cursed = optimalTable({ cursed: true });

  it('la maudite fermée se vend × 0,5, ses poupées × 4 ; pièces, trésors et amendes inchangés', () => {
    for (let note = 1; note <= NOTES.length; note++) {
      expect(cursed[0]![note - 1]!.price.toNumber()).toBe(cursedSellPrice(1, note).toNumber());
      for (let layer = 2; layer <= 5; layer++) {
        expect(cursed[layer - 1]![note - 1]!.price.toNumber()).toBe(
          cursedChainPrice(layer, note).toNumber(),
        );
      }
    }
    // Ouvrir une maudite vaut bien plus que d'ouvrir une poupée normale : sa chaîne se vend × 4.
    expect(cursed[0]![2]!.openValue.gt(plain[0]![2]!.openValue)).toBe(true);
    // Le cœur : ses pièces et son trésor ne changent pas, seule la vente de la poupée du cœur passe × 4.
    expect(cursed[4]![0]!.openValue.toNumber()).toBe(plain[4]![0]!.openValue.toNumber());
  });
});

describe('Oreille fine (R4) : valeur d’un bruit', () => {
  const table = optimalTable();

  it('les quatre bruits ont pour probabilités celles du contenu, et leur moyenne est la valeur d’ouverture', () => {
    for (let layer = 1; layer <= 4; layer++) {
      for (let note = 1; note <= NOTES.length; note++) {
        const outcomes = shakeOutcomes(table, layer, note);
        expect(outcomes.reduce((s, o) => s + o.p, 0)).toBeCloseTo(1, 9);
        const mean = outcomes.reduce((s, o) => s + o.p * o.open.toNumber(), 0);
        expect(mean).toBeCloseTo(table[layer - 1]![note - 1]!.openValue.toNumber(), 6);
      }
    }
  });

  it('savoir plus ne coûte jamais : R4 rapporte au moins ce que rapporte R3 ; c3 Belle gagne plus de 5 pièces', () => {
    for (let layer = 1; layer <= 4; layer++) {
      for (let note = 1; note <= NOTES.length; note++) {
        const ear = shakeGainEar(table, layer, note).toNumber();
        const r3 = shakeGain(table[layer - 1]![note - 1]!, layer).toNumber();
        expect(ear).toBeGreaterThanOrEqual(r3 - 1e-9);
      }
    }
    const more = shakeGainEar(table, 3, 3).toNumber() - shakeGain(table[2]![2]!, 3).toNumber();
    expect(more).toBeGreaterThan(5); // fiche §1.2 : + 5,6 en couche 3, Belle
  });

  it('la loupe après un « tic-tac » ou un silence ne sert à rien ; après un « toc » ou un cliquetis elle choisit encore', () => {
    expect(peekGainAfterShake(table, 3, 3, 'trap').toNumber()).toBe(0);
    expect(peekGainAfterShake(table, 3, 3, 'silence').toNumber()).toBe(0);
    expect(peekGainAfterShake(table, 3, 3, 'doll').toNumber()).toBeGreaterThanOrEqual(0);
    expect(peekGainAfterShake(table, 3, 3, 'coins').toNumber()).toBeGreaterThanOrEqual(0);
  });

  it('S2 : au moins 3 cases où R4 ajoute 5 pièces à R3, et 3 où non', () => {
    const s2 = checkS2();
    expect(s2.id).toBe('S2');
    expect(s2.ok).toBe(true);
    expect(PROGRESS_CRITERIA.earCellsYesMin).toBe(3);
  });

  it('le joueur secoue tout tant que l’objectif de R4 n’est pas rempli, puis seulement quand le gain le justifie', () => {
    const game = createGame(SEED, { owned: [SHAKE_ID] });
    const ctx: ToolContext = {
      useTools: true,
      paintRule: 'auto',
      fullDolls: 0,
      reserve: false,
      useShake: true,
    };
    putAtSocle(game, slot(1, 2));
    expect(wantsShake(game, slot(1, 2), ctx)).toBe(true); // objectif de R4 en cours
    game.events.sellSilent = 3;
    expect(wantsShake(game, slot(1, 2), ctx)).toBe(false);
    const withEar = createGame(SEED, { owned: [SHAKE_ID, EAR_ID] });
    putAtSocle(withEar, slot(3, 3));
    expect(wantsShake(withEar, slot(3, 3), ctx)).toBe(true);
    // Après le cliquetis d'une poupée de couche 1 Ordinaire, regarder à la loupe ne vaut pas une charge.
    expect(wantsPeekAfterShake(withEar, slot(1, 2), 'silence')).toBe(false);
  });
});

describe('maudites : le coût d’un malus', () => {
  it('loupe aveugle fixe ; pinceau sec et clients absents coûtent surtout quand une commande dorée est en cours', () => {
    const game = createGame(SEED);
    const c = SIM_PROGRESS.malusCost;
    expect(malusCost(game, 'loupe').toNumber()).toBe(c.loupe);
    expect(malusCost(game, 'pinceau').toNumber()).toBe(c.pinceau);
    expect(malusCost(game, 'clients').toNumber()).toBe(c.clients);
    game.orders.active = {
      order: { ...drawOrder(SEED, 0, { golden: true, patient: false }), painted: true },
      remaining: 5,
    };
    expect(malusCost(game, 'pinceau').toNumber()).toBe(c.pinceau + c.pinceauGolden);
    expect(malusCost(game, 'clients').toNumber()).toBe(c.clients + c.clientsGolden);
  });

  it('measureMalusCosts : un coût par malus, mesuré sur des paires dédoublées', () => {
    const costs = measureMalusCosts(SEED, 2);
    expect(costs.map((x) => x.kind)).toEqual(['loupe', 'pinceau', 'clients']);
    for (const x of costs) {
      expect(x.n).toBe(6);
      expect(Number.isFinite(x.mean)).toBe(true);
    }
  }, 60000);

  it('une partie avec sonde lance le malus au tick demandé et le dit', () => {
    const r = runProgress({
      seed: SEED,
      profile: 'pose',
      policy: 'optimale+',
      minutes: 6,
      probe: { kind: 'clients', tick: 20 * 60 * 5 },
    });
    expect(r.probeOrder).not.toBeNull();
    expect(
      runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+', minutes: 1 }).probeOrder,
    ).toBeNull();
  });
});

describe('vitrine et collectionneur : la politique simulée', () => {
  it('la règle de cession : céder tôt, garder une rare tard (couches 3 à 5 changent avec le temps)', () => {
    // Couche 1 : la Superbe revient vite, on cède toujours ; couche 5 rare : on la garde à 5 min du recul.
    expect(cedeRule(1, 30, 1)).toBe(true);
    expect(cedeRule(1, 5, 1)).toBe(true);
    expect(cedeRule(5, 5, 0.03)).toBe(false);
    expect(cedeRule(5, 30, 0.03)).toBe(false);
    expect(cedeRule(3, 30, 0.25)).toBe(true);
    expect(cedeRule(3, 5, 0.25)).toBe(false);
    expect(wantsCede(1, 0)).toBe(true);
  });

  it('objectif de V1 : garder la 1re Superbe tant que la vitrine n’est pas achetée ; ranger celles du coin ensuite', () => {
    const game = createGame(SEED, { owned: [GUARD_ID] });
    putAtSocle(game, slot(2, SUPERBE_NOTE));
    expect(wantsObjectiveKeep(game, slot(2, SUPERBE_NOTE), false)).toBe(true);
    expect(wantsObjectiveKeep(game, slot(2, SUPERBE_NOTE - 1), false)).toBe(false);
    expect(wantsObjectiveKeep(game, slot(2, SUPERBE_NOTE), true)).toBe(false); // qui sort de sa chaîne
    game.events.keepSuperbe = 1;
    expect(wantsObjectiveKeep(game, slot(2, SUPERBE_NOTE), false)).toBe(false);
    // Avec la vitrine : la Superbe de l'établi est rangée, pas les autres.
    const shop = createGame(SEED, { owned: [GUARD_ID, VITRINE_ID] });
    putAtSocle(shop, slot(2, SUPERBE_NOTE));
    storeSuperbes(shop);
    expect(shop.vitrine[1]).toBe(true);
    expect(shop.table).toHaveLength(0);
    putAtSocle(shop, slot(3, SUPERBE_NOTE - 1));
    storeSuperbes(shop);
    expect(shop.table).toHaveLength(1);
  });

  it('objectif de A4 : la Grande se joue ouverte tant qu’aucune n’a été ouverte', () => {
    const game = createGame(SEED, { owned: ['A1', 'A3'] });
    expect(wantsObjectiveOpen(game)).toBe(true);
    game.events.grandeOpened = 1;
    expect(wantsObjectiveOpen(game)).toBe(false);
  });
});

describe('parties dédoublées et carrefours', () => {
  it('même partie jusqu’au moment de l’achat : avec le nœud on l’achète, sans on ne l’achète pas, puis plus aucun achat', () => {
    const base = { seed: SEED, profile: 'pose', policy: 'optimale+', minutes: 25 } as const;
    const withEar = runProgress({ ...base, fork: { id: EAR_ID, buy: true } });
    const without = runProgress({ ...base, fork: { id: EAR_ID, buy: false } });
    expect(withEar.forkTick).not.toBeNull();
    expect(without.forkTick).toBe(withEar.forkTick);
    expect(withEar.buys.at(-1)!.id).toBe(EAR_ID);
    expect(without.buys.map((b) => b.id)).not.toContain(EAR_ID);
    expect(without.buys.length).toBe(withEar.buys.length - 1);
    const t = withEar.forkTick!;
    for (let i = 0; i <= t; i += 200) expect(without.earned[i]).toBe(withEar.earned[i]);
  });

  it('carrefour : les graines paires prennent la 1re version, les impaires la 2e ; une version forcée gagne', () => {
    const base = { profile: 'pose', policy: 'optimale+', minutes: 30 } as const;
    const bought = (seed: number, extra: { exclude?: string[] } = {}): string[] =>
      runProgress({ ...base, seed, ...extra }).buys.map((b) => b.id);
    expect(bought(20261108)).toContain('C3a');
    expect(bought(20261108)).not.toContain('C3b');
    expect(bought(20261107)).toContain('C3b');
    expect(bought(20261107)).not.toContain('C3a');
    expect(bought(20261108, { exclude: ['C3a'] })).toContain('C3b');
  });

  it('P2’ : un carrefour est un seul nœud ; l’écart ne compte plus le temps restant quand les 14 groupes sont achetés', () => {
    expect(NOVELTY_GROUPS).toHaveLength(14);
    const report = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+', minutes: 1 });
    expect(groupTick({ ...report, buys: [{ id: 'C3b', tick: 7, dolls: 0 }] }, ['C3a', 'C3b'])).toBe(
      7,
    );
    expect(groupTick(report, ['C3a', 'C3b'])).toBeNull();
    const all = {
      ...report,
      ticks: 100000,
      buys: NOVELTY_GROUPS.map((g, k) => ({ id: g[g.length - 1]!, tick: (k + 1) * 100, dolls: 0 })),
    };
    expect(noveltyGap(all)).toBe(100);
  });
});

describe('une partie de 35 minutes du joueur posé', () => {
  const r = runProgress({ seed: SEED, profile: 'pose', policy: 'optimale+' });
  const ids = r.buys.map((b) => b.id);

  it('dure 35 minutes et achète les 8 nœuds de l’étape 9 (un seul de chaque carrefour)', () => {
    expect(r.ticks).toBe(35 * 60 * 20);
    for (const id of ['R4', 'V1', 'A4', 'C4']) expect(ids, id).toContain(id);
    expect(ids.filter((id) => id === 'C3a' || id === 'C3b')).toHaveLength(1);
    expect(ids.filter((id) => id === 'A5a' || id === 'A5b')).toHaveLength(1);
  });

  it('range des Superbes, ouvre des maudites, compte des copeaux et reçoit des offres du collectionneur', () => {
    expect(r.vitrineFinal.filter(Boolean).length + r.ceded).toBeGreaterThan(0);
    expect(r.cursesSeen).toBeGreaterThan(0);
    expect(r.cursesOpened).toBeGreaterThan(0);
    expect(r.cursesOpened).toBeLessThanOrEqual(r.cursesSeen);
    expect(r.copeaux).toBeGreaterThan(0);
    expect(r.offers).toBeGreaterThan(0);
    expect(r.superbeSeen.some((n) => n > 0)).toBe(true);
    expect(r.checkpoints.length).toBeGreaterThan(0);
  });

  it('la sauvegarde d’une partie à ce stade se relit (règle d’or 9)', async () => {
    const { decodeSave, encodeSave } = await import('../src/core/save.ts');
    const game: Game = createGame(SEED, { owned: ['M1', 'V1'] });
    game.vitrine[2] = true;
    game.money = num(5);
    expect(decodeSave(encodeSave(game))?.vitrine[2]).toBe(true);
  });
});
