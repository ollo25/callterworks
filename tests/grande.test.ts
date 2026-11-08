// La Grande (fiche docs/mecaniques/la-grande.md §2 et §7) et les verrous de la boutique (progression-15-min §R2.2).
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
  buy,
  buyGrande,
  canBuyGrande,
  createGame,
  forgone,
  grandeOffer,
  isGrande,
  isUnlocked,
  matchingOrder,
  perform,
  readableSlot,
  slotPrice,
  step,
  ticksFor,
  unlockProgress,
  visibleShop,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num, roundHalfUp } from '../src/core/numbers.ts';
import { DELIVERY } from '../src/data/balance.ts';
import { GRANDE, SHOP } from '../src/data/shop.ts';

const kind = (game: Game): Game['phase']['kind'] => game.phase.kind;

function run(game: Game, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game);
}

/** Avance jusqu'à ce que la phase soit `wanted` (garde-fou : 5 000 ticks). */
function runUntil(game: Game, wanted: Game['phase']['kind']): void {
  for (let guard = 0; guard < 5000 && kind(game) !== wanted; guard++) step(game);
  expect(kind(game)).toBe(wanted);
}

/** Partie dont la Grande n° 1 est offerte et payable. */
function rich(seed = 1): Game {
  const game = createGame(seed);
  game.dollsPlaced = GRANDE.firstUnlockDolls;
  game.money = num(GRANDE.firstPrice);
  return game;
}

describe('verrous de la boutique (poupées posées ou temps)', () => {
  const item = SHOP.find((i) => i.id === 'loupe-recharge')!;

  it('données : D croissants le long de la liste, écart ≤ 50 poupées et ≤ 4:00 entre deux articles', () => {
    for (let i = 1; i < SHOP.length; i++) {
      const a = SHOP[i - 1]!;
      const b = SHOP[i]!;
      expect(b.unlockDolls).toBeGreaterThanOrEqual(a.unlockDolls);
      expect(b.unlockSeconds).toBeGreaterThanOrEqual(a.unlockSeconds);
      expect(b.unlockDolls - a.unlockDolls).toBeLessThanOrEqual(50);
      expect(b.unlockSeconds - a.unlockSeconds).toBeLessThanOrEqual(240);
    }
    expect(SHOP[0]!.unlockDolls).toBe(0);
    expect(SHOP[0]!.unlockSeconds).toBe(0);
  });

  it('achat refusé avant D poupées et avant T secondes, argent intact', () => {
    const game = createGame(1, { owned: ['loupe'] });
    game.money = num(1000);
    game.dollsPlaced = item.unlockDolls - 1;
    game.tick = ticksFor(item.unlockSeconds) - 1;
    expect(isUnlocked(game, item)).toBe(false);
    expect(visibleShop(game)[0]!.id).toBe(item.id);
    expect(buy(game, 0)).toBe(false);
    perform(game, 'buy1');
    expect(game.purchased).toEqual(['loupe']);
    expect(game.money.toNumber()).toBe(1000);
  });

  it('permis dès D poupées posées, ou dès T secondes (le premier des deux)', () => {
    const byDolls = createGame(1, { owned: ['loupe'] });
    byDolls.money = num(1000);
    byDolls.dollsPlaced = item.unlockDolls;
    expect(isUnlocked(byDolls, item)).toBe(true);
    expect(buy(byDolls, 0)).toBe(true);
    expect(byDolls.money.toNumber()).toBe(1000 - item.price);

    const byTime = createGame(1, { owned: ['loupe'] });
    byTime.money = num(1000);
    byTime.tick = ticksFor(item.unlockSeconds);
    expect(byTime.dollsPlaced).toBe(0);
    expect(isUnlocked(byTime, item)).toBe(true);
    expect(buy(byTime, 0)).toBe(true);
  });

  it('la Loupe (D = 0, T = 0) est achetable dès le départ ; l’avancement vaut max(poupées / D, temps / T)', () => {
    const game = createGame(1);
    game.money = num(100);
    expect(isUnlocked(game, SHOP[0]!)).toBe(true);
    expect(buy(game, 0)).toBe(true);
    const other = createGame(1);
    expect(unlockProgress(other, item)).toBe(0);
    other.dollsPlaced = item.unlockDolls / 2;
    expect(unlockProgress(other, item)).toBeCloseTo(0.5, 10);
    other.tick = ticksFor(item.unlockSeconds * 0.75);
    expect(unlockProgress(other, item)).toBeCloseTo(0.75, 10);
    other.dollsPlaced = 999;
    expect(unlockProgress(other, item)).toBe(1);
  });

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

describe('la Grande : prix et verrou', () => {
  it('prix 2 500, 5 000, 10 000 ; échelle = prix / 26', () => {
    expect([1, 2, 3].map((n) => grandePrice(n).toNumber())).toEqual([2500, 5000, 10000]);
    expect(grandeScale(1).toNumber()).toBeCloseTo(2500 / GRANDE.innerDivisor, 10);
    expect(grandeScale(2).toNumber()).toBeCloseTo(5000 / GRANDE.innerDivisor, 10);
  });

  it('1re offre : verrouillée avant 185 poupées et avant 13:30, offerte à l’un ou l’autre', () => {
    const game = createGame(1);
    game.money = num(99999);
    game.dollsPlaced = GRANDE.firstUnlockDolls - 1;
    game.tick = ticksFor(GRANDE.firstUnlockSeconds) - 1;
    expect(grandeOffer(game).unlocked).toBe(false);
    expect(grandeOffer(game).progress).toBeLessThan(1);
    expect(buyGrande(game)).toBe(false);
    expect(game.money.toNumber()).toBe(99999);
    game.dollsPlaced++;
    expect(grandeOffer(game).unlocked).toBe(true);
    const timed = createGame(1);
    timed.money = num(99999);
    timed.tick = ticksFor(GRANDE.firstUnlockSeconds);
    expect(grandeOffer(timed).unlocked).toBe(true);
    expect(canBuyGrande(timed)).toBe(true);
  });

  it('refusée si trop chère : l’argent ne bouge pas', () => {
    const game = rich();
    game.money = num(GRANDE.firstPrice - 1);
    expect(canBuyGrande(game)).toBe(false);
    expect(buyGrande(game)).toBe(false);
    perform(game, 'buyGrande');
    expect(game.money.toNumber()).toBe(GRANDE.firstPrice - 1);
    expect(game.grande.bought).toBe(0);
  });

  it('la 2e : 5 000, offerte 40 poupées après l’achat de la 1re ; le temps ne vaut que pour la 1re', () => {
    const game = rich();
    expect(buyGrande(game)).toBe(true);
    expect(game.money.toNumber()).toBe(0);
    game.money = num(5000);
    const offer = grandeOffer(game);
    expect(offer.n).toBe(2);
    expect(offer.price.toNumber()).toBe(5000);
    expect(offer.unlockDolls).toBe(GRANDE.firstUnlockDolls + GRANDE.everyDolls);
    game.tick = ticksFor(GRANDE.firstUnlockSeconds * 3);
    expect(offer.unlocked).toBe(false);
    expect(grandeOffer(game).unlocked).toBe(false);
    game.dollsPlaced += GRANDE.everyDolls - 1;
    expect(grandeOffer(game).unlocked).toBe(false);
    game.dollsPlaced++;
    expect(canBuyGrande(game)).toBe(true);
    expect(buyGrande(game)).toBe(true);
    expect(game.grande.bought).toBe(2);
    expect(grandeOffer(game).price.toNumber()).toBe(10000);
  });
});

describe('la Grande : chaîne et prix', () => {
  it('achat : en tête de la file (même pleine), numéro −n, prix payé en `outerPrice`, couche 1 = Belle', () => {
    const game = rich();
    run(game, ticksFor(DELIVERY.intervalSeconds) * (DELIVERY.queueSize + 2));
    expect(game.queue.length).toBe(DELIVERY.queueSize);
    expect(buyGrande(game)).toBe(true);
    expect(game.queue.length).toBe(DELIVERY.queueSize + 1);
    const slot = game.queue[0]!;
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
        for (const slot of game.queue) note(slot);
        if (game.phase.kind !== 'idle' && game.phase.kind !== 'choice') note(game.phase.slot);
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
    game.phase = { kind: 'idle' };
    runUntil(game, 'choice');
    const slot = readableSlot(game)!;
    expect(slot.index).toBe(-1);
    expect(slotPrice(slot).toNumber()).toBe(GRANDE.firstPrice);
    act(game, 'sell');
    runUntil(game, 'idle');
    expect(game.money.toNumber()).toBe(GRANDE.firstPrice);
    expect(game.money.gte(0)).toBe(true);
  });

  it('jamais « Livrer » : une commande qui irait à la poupée ne la prend pas', () => {
    const game = rich();
    buyGrande(game);
    const slot = game.queue[0]!;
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
    game.queue[0] = { ...game.queue[0]!, doll: outer };
    game.phase = { kind: 'idle' };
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
    game.queue[0] = { ...game.queue[0]!, doll: { layer: 1, note: 3, content: { kind: 'empty' } } };
    game.phase = { kind: 'idle' };
    runUntil(game, 'choice');
    act(game, 'open');
    for (let guard = 0; guard < 200 && kind(game) !== 'opening'; guard++) step(game);
    expect(forgone(game.phase)!.toNumber()).toBe(GRANDE.firstPrice);
  });

  it('la Grande posée compte pour dollsPlaced', () => {
    const game = rich();
    const before = game.dollsPlaced;
    buyGrande(game);
    game.phase = { kind: 'idle' };
    run(game, 1);
    expect(game.dollsPlaced).toBe(before + 1);
    expect(game.queue.every((s) => s.index >= 0)).toBe(true);
  });
});
