// La Grande (fiche docs/mecaniques/la-grande.md §2 et §7) : le nœud A3 de l'arbre, puis une Grande à la fin de la précédente.
import { describe, expect, it } from 'vitest';
import {
  drawDoll,
  drawGrande,
  grandePrice,
  grandeScale,
  salePrice,
  scaleAmount,
  trapFine,
  type Content,
  type Doll,
} from '../src/core/doll.ts';
import {
  act,
  buyGrande,
  canBuyGrande,
  createGame,
  forgone,
  grandeOffer,
  isGrande,
  kindOf,
  matchingOrder,
  perform,
  readableSlot,
  slotPrice,
  step,
  ticksFor,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num, roundHalfUp } from '../src/core/numbers.ts';
import { GRANDE, GRANDE_ID, nodeById, PAINT_ID } from '../src/data/tree.ts';
import { GUARD, run } from './helpers.ts';

const kind = kindOf;

/** Avance jusqu'à ce que la phase soit `wanted` (garde-fou : 5 000 ticks). */
function runUntil(game: Game, wanted: ReturnType<typeof kindOf>): void {
  for (let guard = 0; guard < 5000 && kind(game) !== wanted; guard++) step(game);
  expect(kind(game)).toBe(wanted);
  if (wanted === 'choice') run(game, GUARD); // la poupée est lisible depuis assez longtemps
}

/** Partie dont la Grande n° 1 est offerte (la Peinture, parent de A3, est possédée) et payable. */
function rich(seed = 1): Game {
  const game = createGame(seed, { owned: [PAINT_ID] });
  game.money = num(GRANDE.firstPrice);
  return game;
}

describe('poupées posées', () => {
  it('dollsPlaced : + 1 par poupée posée sur le socle (la première livrée au départ ne compte pas)', () => {
    const game = createGame(1);
    expect(game.dollsPlaced).toBe(0);
    let last = 0;
    let placed = 0;
    for (let guard = 0; guard < 20000 && placed < 5; guard++) {
      step(game);
      if (kind(game) === 'choice') act(game, 'sell');
      if (game.dollsPlaced !== last) {
        expect(game.dollsPlaced).toBe(last + 1);
        last = game.dollsPlaced;
        placed++;
      }
    }
    expect(game.dollsPlaced).toBe(5);
  });
});

describe('la Grande : prix et déblocage', () => {
  it('prix = premier prix × croissance^(n−1) (data/tree.ts) ; échelle = prix / diviseur', () => {
    const price = (n: number): number => GRANDE.firstPrice * GRANDE.priceGrowth ** (n - 1);
    expect([1, 2, 3].map((n) => grandePrice(n).toNumber())).toEqual([1, 2, 3].map(price));
    expect(grandeScale(1).toNumber()).toBeCloseTo(price(1) / GRANDE.innerDivisor, 10);
    expect(grandeScale(2).toNumber()).toBeCloseTo(price(2) / GRANDE.innerDivisor, 10);
  });

  it('la 1re est le nœud A3 : proposée quand la Peinture (A1) est possédée, ni les poupées posées ni le temps n’y changent rien', () => {
    const game = createGame(1);
    game.money = num(99999);
    game.dollsPlaced = 100000;
    game.tick = ticksFor(100000);
    expect(grandeOffer(game).unlocked).toBe(false); // le parent A1 manque
    expect(canBuyGrande(game)).toBe(false);
    expect(buyGrande(game)).toBe(false);
    expect(game.money.toNumber()).toBe(99999);
    const ready = createGame(1, { owned: [PAINT_ID] });
    ready.money = num(99999);
    expect(grandeOffer(ready).unlocked).toBe(true);
    expect(canBuyGrande(ready)).toBe(true);
    expect(buyGrande(ready)).toBe(true);
    expect(ready.purchased).toEqual([PAINT_ID, GRANDE_ID]);
    expect(ready.money.toNumber()).toBe(99999 - GRANDE.firstPrice);
    expect(ready.grande.bought).toBe(1);
    expect(nodeById(GRANDE_ID)!.price).toBe(GRANDE.firstPrice);
  });

  it('refusée si trop chère : l’argent ne bouge pas', () => {
    const game = rich();
    game.money = num(GRANDE.firstPrice - 1);
    expect(canBuyGrande(game)).toBe(false);
    expect(buyGrande(game)).toBe(false);
    perform(game, 'buyGrande');
    perform(game, { kind: 'buy', id: GRANDE_ID });
    expect(game.money.toNumber()).toBe(GRANDE.firstPrice - 1);
    expect(game.grande.bought).toBe(0);
  });

  it('la 2e : prix × croissance, offerte dès que la 1re est finie (vendue ou ouverte), jamais avant, quel que soit le temps', () => {
    const game = rich();
    expect(buyGrande(game)).toBe(true);
    expect(game.money.toNumber()).toBe(0);
    game.money = num(GRANDE.firstPrice * GRANDE.priceGrowth);
    const offer = grandeOffer(game);
    expect(offer.n).toBe(2);
    expect(offer.price.toNumber()).toBe(GRANDE.firstPrice * GRANDE.priceGrowth);
    expect(offer.unlocked).toBe(false);
    game.tick = ticksFor(100000);
    game.dollsPlaced = 100000;
    expect(grandeOffer(game).unlocked).toBe(false);
    expect(buyGrande(game)).toBe(false);
    // On vend la couche 1 de la 1re : la chaîne est finie, la suivante est offerte tout de suite.
    runUntil(game, 'choice');
    act(game, 'sell');
    run(game, 20);
    expect(game.grande.finished).toBe(1);
    expect(grandeOffer(game).unlocked).toBe(true);
    expect(canBuyGrande(game)).toBe(true);
    expect(buyGrande(game)).toBe(true);
    expect(game.grande.bought).toBe(2);
    expect(grandeOffer(game).price.toNumber()).toBe(GRANDE.firstPrice * GRANDE.priceGrowth ** 2);
  });

  it('une Grande ouverte jusqu’au bout (sans poupée dedans) finit aussi la chaîne', () => {
    const game = rich();
    buyGrande(game);
    game.belt[0] = {
      ...game.belt[0]!,
      slot: { ...game.belt[0]!.slot, doll: { layer: 1, note: 3, content: { kind: 'empty' } } },
    };
    runUntil(game, 'choice');
    act(game, 'open');
    run(game, 400);
    expect(game.grande.finished).toBe(1);
  });
});

describe('la Grande : chaîne et prix', () => {
  it('achat : en tête du tapis (même avec des poupées qui attendent), numéro −n, prix payé en `outerPrice`, couche 1 = Belle', () => {
    const game = rich();
    run(game, ticksFor(10)); // une poupée au socle, la suivante attend derrière
    const waiting = game.belt.length;
    expect(buyGrande(game)).toBe(true);
    expect(game.belt.length).toBe(waiting + 1);
    const slot = game.belt[0]!.slot;
    expect(slot.index).toBe(-1);
    expect(isGrande(slot)).toBe(true);
    expect(slot.outerPrice!.toNumber()).toBe(GRANDE.firstPrice);
    expect(slot.doll.layer).toBe(1);
    expect(slot.doll.note).toBe(GRANDE.outerNote);
  });

  it('même graine, même Grande ; flux à part : les poupées du tapis ne changent pas, avec ou sans Grande', () => {
    expect(drawGrande(7, 1)).toEqual(drawGrande(7, 1));
    expect(drawGrande(7, 1)).not.toEqual(drawGrande(7, 2));
    const seen = (withGrande: boolean): Map<number, Doll> => {
      const game = rich(7);
      const dolls = new Map<number, Doll>();
      const note = (slot: Slot): void => {
        if (slot.index >= 0) dolls.set(slot.index, slot.doll);
      };
      for (let t = 0; t < 3000; t++) {
        step(game);
        if (withGrande && t === 100) buyGrande(game);
        if (kind(game) === 'choice') act(game, 'sell');
        for (const b of game.belt) note(b.slot);
        for (const p of game.table) note(p.slot);
        if (game.phase.kind !== 'idle') note(game.phase.slot);
      }
      return dolls;
    };
    const without = seen(false);
    const withG = seen(true);
    // Les poupées du tapis sont celles du tirage (graine, numéro) : numéros identiques, chaînes identiques.
    for (const [index, doll] of withG) {
      if (without.has(index)) expect(doll).toEqual(without.get(index));
      expect(doll).toEqual(drawDoll(7, index));
    }
    expect(withG.size).toBeGreaterThan(5);
    // La Grande n'a pas consommé de numéro de livraison : les mêmes numéros sont livrés.
    expect([...withG.keys()].sort((a, b) => a - b).slice(0, 5)).toEqual(
      [...without.keys()].sort((a, b) => a - b).slice(0, 5),
    );
  });

  it('montants intérieurs = arrondi(montant normal × P / 26), prix des couches 2 à 5 compris', () => {
    for (const n of [1, 2, 3]) {
      const scale = grandeScale(n);
      const walk = (doll: Doll): void => {
        const content: Content = doll.content;
        if (content.kind === 'doll') {
          expect(salePrice(content.doll.layer, content.doll.note).mul(scale).gt(0)).toBe(true);
          walk(content.doll);
        } else if (content.kind === 'trap') {
          // L'amende reprend le prix de la poupée ouverte (priceFactor 1) : même échelle.
          expect(content.amount.eq(roundHalfUp(trapFine(doll.layer, doll.note).mul(scale)))).toBe(
            true,
          );
          expect(content.amount.eq(roundHalfUp(salePrice(doll.layer, doll.note).mul(scale)))).toBe(
            true,
          );
        }
      };
      for (let seed = 1; seed <= 60; seed++) walk(drawGrande(seed, n));
    }
    // Un tirage connu : on retrouve les montants normaux en défaisant l'échelle (tirage identique, montants × K).
    const scale = grandeScale(1);
    let coins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = drawGrande(seed, 1);
      if (g.content.kind === 'coins') {
        coins++;
        expect(g.content.amount.gte(scaleAmount(num(4), scale))).toBe(true);
        expect(g.content.amount.lte(scaleAmount(num(8), scale))).toBe(true);
      }
    }
    expect(coins).toBeGreaterThan(20);
  });

  it('vendre la Grande à la couche 1 rapporte exactement le prix payé (Decimal, jamais de dette)', () => {
    const game = rich();
    buyGrande(game);
    expect(game.money.toNumber()).toBe(0);
    runUntil(game, 'choice');
    const slot = readableSlot(game)!;
    expect(slot.index).toBe(-1);
    expect(slotPrice(slot).toNumber()).toBe(GRANDE.firstPrice);
    act(game, 'sell');
    run(game, 20);
    expect(game.money.toNumber()).toBe(GRANDE.firstPrice);
    expect(game.money.gte(0)).toBe(true);
  });

  it('jamais « Livrer » : une commande qui irait à la poupée ne la prend pas', () => {
    const game = rich();
    buyGrande(game);
    const slot = game.belt[0]!.slot;
    const doll = slot.doll;
    game.orders.active = {
      order: {
        id: 'x',
        layer: doll.layer,
        minNote: 1,
        mult: 2,
        delay: 10,
        painted: false,
      },
      remaining: 10,
    };
    expect(matchingOrder(game, slot)).toBeNull();
    // Même couche et note : une poupée normale la remplirait.
    expect(matchingOrder(game, { index: 5, doll })).not.toBeNull();
  });

  it('la poupée intérieure garde l’échelle : prix × K, jamais le prix payé ; « renoncé » = prix payé', () => {
    const game = rich();
    buyGrande(game);
    const scale = grandeScale(1);
    // Chaîne forcée : couche 1 -> couche 2 (Superbe) -> pièces.
    const inner: Doll = {
      layer: 2,
      note: 5,
      content: { kind: 'coins', amount: scaleAmount(num(10), scale) },
    };
    const outer: Doll = { layer: 1, note: 3, content: { kind: 'doll', doll: inner } };
    game.belt[0] = { ...game.belt[0]!, slot: { ...game.belt[0]!.slot, doll: outer } };
    runUntil(game, 'choice');
    act(game, 'open');
    for (let guard = 0; guard < 500; guard++) {
      step(game);
      const readable = readableSlot(game);
      if (kind(game) === 'choice' && readable!.doll.layer === 2) break;
    }
    const slot = readableSlot(game)!;
    expect(slot.doll.layer).toBe(2);
    expect(isGrande(slot)).toBe(true);
    expect(slot.outerPrice).toBeUndefined();
    expect(slotPrice(slot).toNumber()).toBe(roundHalfUp(salePrice(2, 5).mul(scale)).toNumber());
    // Ouvrir : 962 pièces < 7 692 : « renoncé » = le prix de la couche 2 de la Grande.
    act(game, 'open');
    for (let guard = 0; guard < 200 && kind(game) !== 'opening'; guard++) step(game);
    expect(forgone(game.phase)!.toNumber()).toBe(slotPrice(slot).toNumber());
  });

  it('ouvrir la Grande et finir sous le prix payé : « renoncé » = prix payé', () => {
    const game = rich();
    buyGrande(game);
    game.belt[0] = {
      ...game.belt[0]!,
      slot: { ...game.belt[0]!.slot, doll: { layer: 1, note: 3, content: { kind: 'empty' } } },
    };
    runUntil(game, 'choice');
    act(game, 'open');
    for (let guard = 0; guard < 200 && kind(game) !== 'opening'; guard++) step(game);
    expect(forgone(game.phase)!.toNumber()).toBe(GRANDE.firstPrice);
  });

  it('la Grande posée compte pour dollsPlaced', () => {
    const game = rich();
    const before = game.dollsPlaced;
    buyGrande(game);
    runUntil(game, 'choice');
    expect(game.dollsPlaced).toBe(before + 1);
    expect(game.belt.every((b) => b.slot.index >= 0)).toBe(true);
  });
});
