import { describe, expect, it } from 'vitest';
import { drawDoll, salePrice, type Doll } from '../src/core/doll.ts';
import {
  act,
  buy,
  createGame,
  matchingOrder,
  readableSlot,
  sellGain,
  step,
  ticksFor,
  visibleShop,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { drawOrder, fillsOrder, orderDelay, type Order } from '../src/core/orders.ts';
import { ORDERS } from '../src/data/balance.ts';
import { ORDERS_ID, SHOP } from '../src/data/shop.ts';
import { DURATIONS } from '../src/data/feel.ts';
import { createFeelEvents, type FeelEvent } from '../src/render/feelEvents.ts';
import { clearBench, deliverNext, putAtSocle } from './helpers.ts';

const coins = (amount: number): Doll['content'] => ({ kind: 'coins', amount: num(amount) });

function doll(layer: number, note: number, content: Doll['content'] = coins(10)): Doll {
  return { layer, note, content };
}

/** La commande de la table (data/balance.ts) d'identifiant `id`, avec son délai de base. */
function order(id: string): Order {
  const spec = [...ORDERS.table, ...ORDERS.golden].find((s) => s.id === id)!;
  return {
    id: spec.id,
    layer: spec.layer,
    minNote: spec.minNote,
    mult: spec.mult,
    painted: spec.painted,
    delay: spec.delay,
  };
}

/** Partie avec le carnet, une commande choisie et une poupée lisible depuis assez longtemps. */
function withOrder(id: string, d: Doll, remaining = 10): Game {
  const game = createGame(1, { owned: ['carnet'] });
  game.orders.active = { order: order(id), remaining };
  const slot: Slot = { index: 0, doll: d };
  putAtSocle(game, slot);
  return game;
}

/** Pose la prochaine poupée sur le socle vide (comme le tapis) : un tick de logique. */
function place(game: Game, d: Doll = doll(1, 1)): void {
  clearBench(game);
  deliverNext(game, { index: 500 + game.orders.count + game.tick, doll: d });
  step(game);
}

describe('tirage des commandes (fiche commandes.md §2)', () => {
  const plain = { golden: false, patient: false };

  it('même graine et même numéro : même commande ; la suite varie', () => {
    expect(drawOrder(42, 5, plain)).toEqual(drawOrder(42, 5, plain));
    const ids = new Set(Array.from({ length: 40 }, (_, n) => drawOrder(42, n, plain).id));
    expect(ids.size).toBeGreaterThan(3);
    const other = Array.from({ length: 40 }, (_, n) => drawOrder(43, n, plain).id).join();
    expect(other).not.toBe(Array.from({ length: 40 }, (_, n) => drawOrder(42, n, plain).id).join());
  });

  it('fréquences de la table (poids) à 3 points près sur 6 000 tirages ; aucune dorée sans l’article', () => {
    const counts: Record<string, number> = {};
    for (let n = 0; n < 6000; n++) {
      const o = drawOrder(9, n, plain);
      counts[o.id] = (counts[o.id] ?? 0) + 1;
      expect(o.painted).toBe(false);
    }
    for (const spec of ORDERS.table) {
      expect(Math.abs((counts[spec.id] ?? 0) / 6000 - spec.weight)).toBeLessThan(0.03);
    }
  });

  it('1 commande sur 3 est dorée après l’achat (± 2 points sur 3 000 tirages)', () => {
    let golden = 0;
    for (let n = 0; n < 3000; n++) {
      if (drawOrder(11, n, { golden: true, patient: false }).painted) golden++;
    }
    expect(Math.abs(golden / 3000 - 1 / 3)).toBeLessThan(0.02);
  });

  it('débloquer les dorées ne décale pas le flux : les commandes non dorées restent les mêmes', () => {
    for (let n = 0; n < 300; n++) {
      const open = drawOrder(5, n, { golden: true, patient: false });
      if (!open.painted) expect(open).toEqual(drawOrder(5, n, plain));
    }
  });

  it('Clients patients : délai × 1,5 arrondi au supérieur', () => {
    const spec = ORDERS.table[3]!; // o4 : 15 -> 23
    expect(orderDelay(spec, false)).toBe(15);
    expect(orderDelay(spec, true)).toBe(23);
    const patient = drawOrder(3, 0, { golden: false, patient: true });
    const base = drawOrder(3, 0, plain);
    expect(patient.delay).toBe(Math.ceil(base.delay * ORDERS.patientFactor));
  });

  it('correspondance : couche exacte, note ≥ N, et peinte pour une commande dorée', () => {
    const o2 = order('o2'); // couche 3, note ≥ 3
    expect(fillsOrder(o2, doll(3, 3), false)).toBe(true);
    expect(fillsOrder(o2, doll(3, 5), false)).toBe(true);
    expect(fillsOrder(o2, doll(3, 2), false)).toBe(false);
    expect(fillsOrder(o2, doll(2, 4), false)).toBe(false);
    expect(fillsOrder(o2, doll(4, 4), false)).toBe(false);
    const g2 = order('g2'); // couche 3, note ≥ 4, peinte
    expect(fillsOrder(g2, doll(3, 4), false)).toBe(false);
    expect(fillsOrder(g2, doll(3, 4), true)).toBe(true);
    expect(fillsOrder(g2, doll(3, 3), true)).toBe(false);
  });
});

describe('carnet de commandes : règle du core', () => {
  it('acheter le carnet tire tout de suite une commande ; les poupées de la graine ne changent pas', () => {
    const game = createGame(1, { owned: ['loupe', 'tapis-rapide', 'loupe-recharge'] });
    game.money = num(SHOP.find((i) => i.id === ORDERS_ID)!.price);
    game.dollsPlaced = SHOP.find((i) => i.id === ORDERS_ID)!.unlockDolls;
    expect(visibleShop(game)[0]!.id).toBe('carnet');
    expect(game.orders.active).toBeNull();
    expect(buy(game, 0)).toBe(true);
    expect(game.orders.active).not.toBeNull();
    expect(game.orders.count).toBe(1);
    expect(game.money.toNumber()).toBe(0);
    for (let i = 0; i < 400; i++) {
      step(game);
      for (const slot of [...game.belt.map((b) => b.slot), ...game.table.map((p) => p.slot)]) {
        expect(JSON.stringify(slot.doll)).toBe(JSON.stringify(drawDoll(1, slot.index)));
      }
    }
  });

  it('Vendre devient Livrer : gain = arrondi(M × prix) en Decimal, commande remplie', () => {
    const game = withOrder('o2', doll(3, 4)); // Très belle de couche 3 : 56 pièces, × M (data/balance.ts)
    const slot = readableSlot(game);
    expect(matchingOrder(game, slot!)?.id).toBe('o2');
    expect(salePrice(3, 4).toNumber()).toBe(56);
    const deliveredGain = Math.round(56 * order('o2').mult);
    expect(sellGain(game, slot!).toNumber()).toBe(deliveredGain);
    expect(act(game, 'sell')).toBe('executed');
    expect(game.phase.kind).toBe('selling');
    expect(game.orders.active).toBeNull();
    expect(game.orders.filled).toBe(1);
    expect(game.orders.stats['o2']).toEqual({ filled: 1, left: 0 });
    expect(game.orders.gap).toBe(ORDERS.gap);
    for (let i = 0; i < ticksFor(DURATIONS.sell); i++) step(game);
    expect(game.money.toNumber()).toBe(deliveredGain);
  });

  it('une poupée qui ne correspond pas se vend à son prix, la commande reste', () => {
    for (const d of [doll(3, 2), doll(2, 5), doll(4, 5)]) {
      const game = withOrder('o2', d);
      const slot = readableSlot(game)!;
      expect(matchingOrder(game, slot)).toBeNull();
      act(game, 'sell');
      for (let i = 0; i < ticksFor(DURATIONS.sell); i++) step(game);
      expect(game.money.toNumber()).toBe(salePrice(d.layer, d.note).toNumber());
      expect(game.orders.active).not.toBeNull();
      expect(game.orders.filled).toBe(0);
    }
  });

  it('ouvrir une poupée qui correspond ne remplit pas la commande', () => {
    const game = withOrder('o2', doll(3, 4));
    act(game, 'open');
    expect(game.orders.active).not.toBeNull();
    expect(game.orders.filled).toBe(0);
  });

  it('commande dorée : il faut que la chaîne soit peinte ; la peinture est perdue après la livraison', () => {
    const game = withOrder('g2', doll(3, 4)); // × M de g2 (data/balance.ts)
    const goldenGain = Math.round(56 * order('g2').mult);
    const slot = readableSlot(game)!;
    expect(matchingOrder(game, slot)).toBeNull();
    expect(sellGain(game, slot).toNumber()).toBe(56);
    game.painted = true;
    expect(matchingOrder(game, slot)?.id).toBe('g2');
    expect(sellGain(game, slot).toNumber()).toBe(goldenGain);
    act(game, 'sell');
    for (let i = 0; i < ticksFor(DURATIONS.sell); i++) step(game);
    expect(game.money.toNumber()).toBe(goldenGain);
    expect(game.painted).toBe(false);
  });

  it('chaîne peinte livrée à une commande ordinaire : prix × M (pas × 3), peinture perdue', () => {
    const game = withOrder('o2', doll(3, 4));
    game.painted = true;
    act(game, 'sell');
    for (let i = 0; i < ticksFor(DURATIONS.sell); i++) step(game);
    expect(game.money.toNumber()).toBe(Math.round(56 * order('o2').mult));
    expect(game.painted).toBe(false);
  });

  it('le délai baisse de 1 à chaque poupée posée ; à 0 le client part, sans pénalité', () => {
    const game = withOrder('o2', doll(3, 1), 3);
    game.money = num(100);
    place(game);
    expect(game.orders.active!.remaining).toBe(2);
    place(game);
    expect(game.orders.active!.remaining).toBe(1);
    place(game);
    expect(game.orders.active).toBeNull();
    expect(game.orders.left).toBe(1);
    expect(game.orders.stats['o2']).toEqual({ filled: 0, left: 1 });
    expect(game.money.toNumber()).toBe(100);
    expect(game.orders.gap).toBe(ORDERS.gap);
  });

  it('une nouvelle commande vient ORDERS.gap poupées après une commande finie, tirée par (graine, numéro)', () => {
    const game = withOrder('o2', doll(3, 4));
    const before = game.orders.count;
    act(game, 'sell'); // livrée
    for (let i = 0; i < ORDERS.gap; i++) {
      place(game);
      if (i < ORDERS.gap - 1) expect(game.orders.active).toBeNull();
    }
    expect(game.orders.active).not.toBeNull();
    expect(game.orders.count).toBe(before + 1);
    const expected = drawOrder(game.seed, before, { golden: false, patient: false });
    expect(game.orders.active!.order).toEqual(expected);
    expect(game.orders.active!.remaining).toBe(expected.delay);
  });

  it('même graine, mêmes commandes tirées dans le même ordre', () => {
    const sequence = (seed: number): string[] => {
      const game = createGame(seed, { owned: ['carnet'] });
      const ids: string[] = [game.orders.active!.order.id];
      for (let k = 0; k < 40; k++) {
        place(game);
        place(game);
        const active = game.orders.active;
        if (active !== null) ids.push(active.order.id);
        game.orders.active = null; // le client part
        game.orders.gap = 0;
      }
      return ids;
    };
    expect(sequence(8)).toEqual(sequence(8));
  });

  it('Clients patients : la commande tirée après l’achat a un délai × 1,5', () => {
    const game = createGame(2, { owned: ['carnet', 'clients-patients'] });
    const o = game.orders.active!.order;
    const spec = [...ORDERS.table].find((s) => s.id === o.id)!;
    expect(o.delay).toBe(Math.ceil(spec.delay * 1.5));
  });

  it('état sérialisable (objets simples, nombres, chaînes)', () => {
    const game = createGame(3, { owned: ['carnet'] });
    const copy = JSON.parse(JSON.stringify(game.orders)) as typeof game.orders;
    expect(copy).toEqual(game.orders);
  });
});

describe('événements de sensation des commandes', () => {
  function play(game: Game, ticks: number): FeelEvent[] {
    const detector = createFeelEvents();
    const seen: FeelEvent[] = [];
    for (let i = 0; i <= ticks; i++) {
      seen.push(...detector.update(game, 0));
      step(game);
    }
    return seen;
  }

  it('livrer annonce sell puis orderDelivered (gain, multiplicateur, dorée ou non)', () => {
    const game = withOrder('o2', doll(3, 4));
    const detector = createFeelEvents();
    detector.update(game, 0); // état de départ
    act(game, 'sell');
    const events = [...detector.update(game, 0)];
    expect(events.map((e) => e.type)).toEqual(['sell', 'orderDelivered']);
    const delivered = events[1] as Extract<FeelEvent, { type: 'orderDelivered' }>;
    expect(delivered.gain.toNumber()).toBe(Math.round(56 * order('o2').mult));
    expect(delivered.mult).toBe(order('o2').mult);
    expect(delivered.golden).toBe(false);
  });

  it('une vente ordinaire n’annonce pas orderDelivered', () => {
    const game = withOrder('o2', doll(3, 1));
    act(game, 'sell');
    const types = play(game, 10).map((e) => e.type);
    expect(types).toContain('sell');
    expect(types).not.toContain('orderDelivered');
  });

  it('le départ du client est annoncé une fois, le passé n’est pas annoncé', () => {
    const game = withOrder('o2', doll(3, 1), 1);
    const detector = createFeelEvents();
    expect(detector.update(game, 0)).toEqual([]);
    place(game);
    expect(detector.update(game, 0).map((e) => e.type)).toEqual(['orderLeft']);
    expect(detector.update(game, 0)).toEqual([]);
    // Un détecteur créé après coup n'annonce pas les départs déjà passés.
    expect(createFeelEvents().update(game, 0)).toEqual([]);
  });
});
