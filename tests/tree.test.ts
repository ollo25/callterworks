// L'arbre de compétences (fiche arbre-de-competences.md §3 et §4, étape 8a) : données, achat, objectifs, carrefours, visibilité.
import { describe, expect, it } from 'vitest';
import {
  act,
  buy,
  buyNode,
  createGame,
  listedNodes,
  loupeMax,
  loupeRechargeDolls,
  paintMax,
  peek,
  perform,
  stateOf,
  step,
  ticksFor,
  type Game,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import {
  canBuyNode,
  nodeState,
  nodeVisibility,
  objectiveDone,
  objectiveProgress,
  offeredNodes,
  type TreeView,
} from '../src/core/tree.ts';
import {
  GOLDEN_ORDERS_ID,
  GRANDE_ID,
  GUARD_ID,
  LOUPE_ID,
  LOUPE_SACK_ID,
  emptyEvents,
  nodeById,
  OBJECTIVE_EVENTS,
  ORDERS_ID,
  PAINT_ID,
  SECOND_GUARD_ID,
  SECOND_POT_ID,
  SHAKE_ID,
  TREE,
  TREE_LIST_SIZE,
  TWO_HANDS_ID,
  type ObjectiveEvent,
  type TreeNode,
} from '../src/data/tree.ts';
import { putAtSocle } from './helpers.ts';

/** Les événements que le core sait compter pour un objectif : ni le temps, ni les poupées posées. */
const ALLOWED_EVENTS: readonly ObjectiveEvent[] = OBJECTIVE_EVENTS;
/** Mots qui trahissent une condition d'attente (temps, poupées posées) dans un nœud. */
const FORBIDDEN_KEYS = /unlock|second|seconds|time|temps|dolls|poup[ée]es?Pos|tick|minute/i;

const node = (id: string): TreeNode => nodeById(id)!;

function view(
  money: number,
  purchased: string[] = [],
  events: Partial<Record<ObjectiveEvent, number>> = {},
): TreeView {
  return { money: num(money), purchased, events: { ...emptyEvents(), ...events } };
}

describe('données de l’arbre', () => {
  it('aucun nœud n’a de condition de temps ni de poupées posées (fiche §15, test obligatoire)', () => {
    for (const n of TREE) {
      // Aucune clé du nœud ni de son objectif ne parle de temps ou de poupées posées (les réglages de l'effet, comme la
      // recharge de la loupe, sont des ressources qui se rechargent en jouant, pas des conditions d'accès : fiche §8.1).
      for (const key of [...Object.keys(n), ...Object.keys(n.objective ?? {})]) {
        expect(key, `${n.id} : clé « ${key} »`).not.toMatch(FORBIDDEN_KEYS);
      }
      // Seule condition hors parents : des pièces (prix), plus parfois un objectif d'événement choisi.
      expect(n.price, n.id).toBeGreaterThan(0);
      if (n.objective !== undefined) {
        expect(ALLOWED_EVENTS, n.id).toContain(n.objective.event);
        expect(n.objective.count, n.id).toBeGreaterThan(0);
      }
    }
  });

  it('ni le temps ni les poupées posées ne changent l’état d’un nœud, avec ou sans argent', () => {
    for (const money of [0, 100000]) {
      const game = createGame(1);
      game.money = num(money);
      const states = TREE.map((n) => stateOf(game, n));
      game.tick = ticksFor(100000);
      game.dollsPlaced = 1_000_000;
      game.opens = 1_000_000;
      expect(TREE.map((n) => stateOf(game, n))).toEqual(states);
    }
  });

  it('structure : identifiants uniques, parents connus et placés avant leurs enfants, aucun cycle', () => {
    const seen = new Set<string>();
    for (const n of TREE) {
      expect(seen.has(n.id), `doublon ${n.id}`).toBe(false);
      for (const parent of n.parents)
        expect(seen.has(parent), `${n.id} avant ${parent}`).toBe(true);
      seen.add(n.id);
      expect(n.name.length).toBeGreaterThan(0);
      expect(n.effect.length).toBeGreaterThan(0);
    }
    expect(TREE.map((n) => n.id).sort()).toEqual(
      [
        'A1',
        'A2',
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
        'M2',
        'M3',
        'R1',
        'R2',
        'R3',
        'R4',
        'V1',
      ].sort(),
    );
  });

  it('parents de la fiche : C2 réunit C1 et A1 (Combinaison) ; M3 et M2 viennent de M1 ; A2 et A3 de A1 ; R2 et R3 de R1', () => {
    expect(node(GOLDEN_ORDERS_ID).parents).toEqual([ORDERS_ID, PAINT_ID]);
    expect(node(TWO_HANDS_ID).parents).toEqual([GUARD_ID]);
    expect(node(SECOND_GUARD_ID).parents).toEqual([GUARD_ID]);
    expect(node(SECOND_POT_ID).parents).toEqual([PAINT_ID]);
    expect(node(GRANDE_ID).parents).toEqual([PAINT_ID]);
    expect(node(LOUPE_SACK_ID).parents).toEqual([LOUPE_ID]);
    expect(node(SHAKE_ID).parents).toEqual([LOUPE_ID]);
    expect(node(SHAKE_ID).objective?.event).toBe('peek');
    expect(node(GOLDEN_ORDERS_ID).objective?.event).toBe('deliver');
    expect(node(GRANDE_ID).farGoal).toBe(true);
  });

  it('carrefours : la relation est symétrique (C3a / C3b et A5a / A5b)', () => {
    for (const n of TREE) {
      if (n.exclusiveWith !== undefined) {
        expect(nodeById(n.exclusiveWith)?.exclusiveWith).toBe(n.id);
      }
    }
  });
});

describe('achat dans l’arbre', () => {
  it('sans parent : refusé, l’argent ne bouge pas ; avec : prix retiré en Decimal, effet appliqué', () => {
    const game = createGame(1);
    game.money = num(5000);
    expect(buyNode(game, LOUPE_SACK_ID)).toBe(false); // R1 manque
    expect(buyNode(game, TWO_HANDS_ID)).toBe(false); // M1 manque
    expect(game.money.toNumber()).toBe(5000);
    expect(game.purchased).toEqual([]);
    expect(buyNode(game, LOUPE_ID)).toBe(true);
    expect(game.money.toNumber()).toBe(5000 - node(LOUPE_ID).price);
    expect(buyNode(game, LOUPE_SACK_ID)).toBe(true);
    expect(loupeMax(game)).toBe(4);
    expect(loupeRechargeDolls(game)).toBe(5);
    expect(buyNode(game, LOUPE_ID)).toBe(false); // déjà acheté
  });

  it('trop cher : refusé, rien ne change ; un identifiant inconnu aussi', () => {
    const game = createGame(1);
    game.money = num(node(LOUPE_ID).price - 1);
    expect(buyNode(game, LOUPE_ID)).toBe(false);
    expect(buyNode(game, 'X9')).toBe(false);
    expect(game.money.toNumber()).toBe(node(LOUPE_ID).price - 1);
  });

  it('Combinaison : C2 demande C1 ET A1, plus son objectif (3 livraisons)', () => {
    const game = createGame(1, { owned: [ORDERS_ID] });
    game.money = num(100000);
    expect(buyNode(game, GOLDEN_ORDERS_ID)).toBe(false); // A1 manque
    buyNode(game, PAINT_ID);
    expect(stateOf(game, node(GOLDEN_ORDERS_ID))).toBe('objective');
    expect(buyNode(game, GOLDEN_ORDERS_ID)).toBe(false); // objectif non rempli
    game.events.deliver = 2;
    expect(buyNode(game, GOLDEN_ORDERS_ID)).toBe(false);
    game.events.deliver = 3;
    expect(buyNode(game, GOLDEN_ORDERS_ID)).toBe(true);
    expect(paintMax(game)).toBe(1);
  });

  it('Secouer (R3) demande 3 regards à la loupe ; chaque regard compte une fois', () => {
    const game = createGame(1, { owned: [LOUPE_ID] });
    game.money = num(100000);
    expect(objectiveProgress(game, node(SHAKE_ID))).toEqual({ done: 0, total: 3 });
    expect(buyNode(game, SHAKE_ID)).toBe(false);
    for (let i = 0; i < 3; i++) {
      putAtSocle(game, { index: 20 + i, doll: { layer: 2, note: 3, content: { kind: 'empty' } } });
      expect(peek(game)).toBe(true);
    }
    expect(game.events.peek).toBe(3);
    expect(objectiveDone(game, node(SHAKE_ID))).toBe(true);
    expect(buyNode(game, SHAKE_ID)).toBe(true);
    // Un regard refusé (même poupée) ne compte pas.
    expect(peek(game)).toBe(false);
    expect(game.events.peek).toBe(3);
  });

  it('livrer une commande compte une livraison ; en laisser partir une n’en compte pas', () => {
    const game = createGame(1, { owned: [ORDERS_ID] });
    const order = game.orders.active!.order;
    putAtSocle(game, {
      index: 30,
      doll: { layer: order.layer, note: Math.max(order.minNote, 3), content: { kind: 'empty' } },
    });
    if (order.painted) return; // la première commande tirée n'est jamais dorée sans C2
    expect(act(game, 'sell')).toBe('executed');
    expect(game.events.deliver).toBe(1);
    expect(game.orders.filled).toBe(1);
  });

  it('A3 : l’achat lance la première Grande (même prix qu’elle) ; A2 monte le maximum de pots', () => {
    const game = createGame(1, { owned: [PAINT_ID] });
    game.money = num(100000);
    expect(buyNode(game, SECOND_POT_ID)).toBe(true);
    expect(paintMax(game)).toBe(2);
    expect(buyNode(game, GRANDE_ID)).toBe(true);
    expect(game.grande.bought).toBe(1);
    expect(game.belt[0]!.slot.index).toBe(-1);
  });

  it('perform : { kind: "buy", id } achète ce nœud ; buy1..3 achètent le n-ième nœud de la liste (les moins chers d’abord)', () => {
    const game = createGame(1);
    game.money = num(100000);
    const listed = listedNodes(game).map((n) => n.id);
    expect(listed).toEqual(['R1', 'C1', 'M1', 'A1'].slice(0, TREE_LIST_SIZE));
    perform(game, { kind: 'buy', id: 'A1' });
    expect(game.purchased).toEqual(['A1']);
    perform(game, 'buy2'); // liste : R1, C1, M1, R… -> le 2e
    expect(game.purchased[1]).toBe(listedNodes(createGame(1, { owned: ['A1'] }))[1]!.id);
    expect(buy(game, 99)).toBe(false);
  });

  it('achat possible à tout moment, sans toucher à l’animation en cours', () => {
    const game = createGame(1);
    game.money = num(500);
    putAtSocle(game, { index: 5, doll: { layer: 1, note: 3, content: { kind: 'empty' } } });
    act(game, 'open');
    step(game);
    const phase = game.phase;
    expect(buyNode(game, LOUPE_ID)).toBe(true);
    expect(game.phase).toBe(phase);
  });
});

describe('états d’un nœud (quatre états lisibles sans couleur, fiche §3)', () => {
  it('acheté · achetable · trop cher · objectif à remplir · verrouillé', () => {
    const price = node(LOUPE_ID).price;
    expect(nodeState(view(price), node(LOUPE_ID))).toBe('available');
    expect(nodeState(view(price - 1), node(LOUPE_ID))).toBe('poor');
    expect(nodeState(view(price, [LOUPE_ID]), node(LOUPE_ID))).toBe('owned');
    expect(nodeState(view(99999), node(LOUPE_SACK_ID))).toBe('locked');
    expect(nodeState(view(99999, [LOUPE_ID]), node(SHAKE_ID))).toBe('objective');
    expect(nodeState(view(99999, [LOUPE_ID], { peek: 3, deliver: 0 }), node(SHAKE_ID))).toBe(
      'available',
    );
    expect(canBuyNode(view(99999, [LOUPE_ID], { peek: 3, deliver: 0 }), node(SHAKE_ID))).toBe(true);
  });
});

describe('carrefours (structure ; les nœuds C3 et A5 arrivent à l’étape 9)', () => {
  const a: TreeNode = { ...node(LOUPE_ID), id: 'Xa', exclusiveWith: 'Xb', parents: [] };
  const b: TreeNode = { ...node(LOUPE_ID), id: 'Xb', exclusiveWith: 'Xa', parents: [] };

  it('acheter l’un grise l’autre ; tant qu’aucun n’est pris, les deux sont achetables', () => {
    expect(nodeState(view(999), a)).toBe('available');
    expect(nodeState(view(999), b)).toBe('available');
    expect(nodeState(view(999, ['Xa']), a)).toBe('owned');
    expect(nodeState(view(999, ['Xa']), b)).toBe('excluded');
    expect(canBuyNode(view(999, ['Xa']), b)).toBe(false);
    expect(canBuyNode(view(999, ['Xb']), a)).toBe(false);
  });

  it('un nœud grisé n’est plus proposé', () => {
    const tree = [a, b];
    expect(offeredNodes(view(999), tree).map((n) => n.id)).toEqual(['Xa', 'Xb']);
    expect(offeredNodes(view(999, ['Xa']), tree).map((n) => n.id)).toEqual([]);
  });
});

describe('visibilité (fiche §3)', () => {
  it('au départ : les fils de la racine, leurs enfants, et l’objectif lointain A3 sont montrés en entier ; leurs petits-enfants en silhouette', () => {
    const v = view(0);
    const silhouettes = ['R4', 'A4', 'A5a', 'A5b', 'C4'];
    for (const n of TREE) {
      expect(nodeVisibility(v, n), n.id).toBe(silhouettes.includes(n.id) ? 'silhouette' : 'full');
    }
  });

  it('chaîne de trois nœuds : le petit-enfant d’un nœud proposé est en silhouette, plus loin il est caché', () => {
    const root: TreeNode = { ...node(LOUPE_ID), id: 'T0', parents: [] };
    const child: TreeNode = { ...node(LOUPE_ID), id: 'T1', parents: ['T0'] };
    const grand: TreeNode = { ...node(LOUPE_ID), id: 'T2', parents: ['T1'] };
    const great: TreeNode = { ...node(LOUPE_ID), id: 'T3', parents: ['T2'] };
    const tree = [root, child, grand, great];
    const at = (purchased: string[]): string[] =>
      tree.map((n) => nodeVisibility(view(0, purchased), n, tree));
    expect(at([])).toEqual(['full', 'full', 'silhouette', 'hidden']);
    expect(at(['T0'])).toEqual(['full', 'full', 'full', 'silhouette']);
    expect(at(['T0', 'T1'])).toEqual(['full', 'full', 'full', 'full']);
  });

  it('un objectif lointain reste montré en entier avant ses parents', () => {
    const far: TreeNode = { ...node(GRANDE_ID), parents: ['Z9'] };
    expect(nodeVisibility(view(0), far, [far])).toBe('full');
    const notFar: TreeNode = { ...far };
    delete (notFar as { farGoal?: true }).farGoal;
    expect(nodeVisibility(view(0), notFar, [notFar])).toBe('hidden');
  });
});

describe('liste minimale (en attendant le panneau de l’étape 8b)', () => {
  it('les nœuds proposés, les moins chers d’abord, sans la Grande (qui a sa carte)', () => {
    const game = createGame(1, { owned: [PAINT_ID, LOUPE_ID] });
    const ids = listedNodes(game).map((n) => n.id);
    expect(ids).not.toContain(GRANDE_ID);
    expect(ids.length).toBeLessThanOrEqual(TREE_LIST_SIZE);
    const prices = listedNodes(game).map((n) => n.price);
    expect([...prices].sort((x, y) => x - y)).toEqual(prices);
  });

  it('partie neuve : un seul achat à la fois change l’argent exactement du prix', () => {
    const game: Game = createGame(1);
    game.money = num(70);
    expect(buy(game, 0)).toBe(true);
    expect(game.money.toNumber()).toBe(0);
    expect(game.purchased).toEqual([LOUPE_ID]);
  });
});
