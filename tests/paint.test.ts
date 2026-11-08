import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { trapFine, type Doll } from '../src/core/doll.ts';
import {
  act,
  buy,
  canPaint,
  createGame,
  openedContent,
  openingTimeline,
  paint,
  paintMax,
  perform,
  readableSlot,
  step,
  ticksFor,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { PAINT } from '../src/data/balance.ts';
import { PAINT_ID, SHOP } from '../src/data/shop.ts';
import { DURATIONS, INPUT } from '../src/data/feel.ts';
import { createFeelEvents } from '../src/render/feelEvents.ts';

const coins = (amount: number): Doll['content'] => ({ kind: 'coins', amount: num(amount) });

function doll(layer: number, content: Doll['content'], note = 3): Doll {
  return { layer, note, content };
}

/** Partie avec la peinture (1 pot), une poupée au choix depuis assez longtemps. */
function withChoice(d: Doll, owned: string[] = ['peinture-doree'], money = 0): Game {
  const game = createGame(1, { owned });
  game.money = num(money);
  const slot: Slot = { index: 0, doll: d };
  game.phase = { kind: 'choice', slot };
  game.readTick = game.tick - 100;
  return game;
}

function run(game: Game, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game);
}

/** Pose une poupée sur le socle vide (comme le tapis). */
function place(game: Game): void {
  game.phase = { kind: 'idle' };
  game.queue = [{ index: 900 + game.tick, doll: doll(1, coins(5)) }];
  step(game);
}

describe('peinture dorée : règle du core (fiche peinture-doree.md §2)', () => {
  it('acheter la peinture donne un pot ; sans achat, rien ne se passe', () => {
    const none = withChoice(doll(5, coins(10)), []);
    expect(canPaint(none)).toBe(false);
    expect(paint(none)).toBe(false);
    expect(none.painted).toBe(false);
    const game = withChoice(doll(5, coins(10)));
    expect(game.paint.pots).toBe(PAINT.startPots);
    expect(canPaint(game)).toBe(true);
  });

  it('l’achat en boutique donne le pot et retire le prix', () => {
    const game = createGame(1, {
      owned: ['loupe', 'tapis-rapide', 'loupe-recharge', 'carnet', 'loupe-grande'],
    });
    const price = SHOP.find((i) => i.id === PAINT_ID)!.price;
    game.money = num(price + 50);
    game.dollsPlaced = SHOP.find((i) => i.id === PAINT_ID)!.unlockDolls;
    expect(buy(game, 0)).toBe(true);
    expect(game.purchased).toContain('peinture-doree');
    expect(game.paint.pots).toBe(1);
    expect(game.money.toNumber()).toBe(50);
  });

  it('peindre : un pot en moins, la chaîne est peinte, la phase et l’appui retenu ne changent pas', () => {
    const game = withChoice(doll(5, coins(10)));
    game.pending = 'open';
    const phase = game.phase;
    expect(paint(game)).toBe(true);
    expect(game.paint.pots).toBe(0);
    expect(game.painted).toBe(true);
    expect(game.phase).toBe(phase);
    expect(game.pending).toBe('open');
  });

  it('pas de double peinture ; sans pot, sans effet', () => {
    const game = withChoice(doll(5, coins(10)), ['peinture-doree', 'second-pot']);
    game.paint.pots = 2;
    expect(paint(game)).toBe(true);
    expect(paint(game)).toBe(false); // déjà peinte, même avec un pot en réserve
    expect(game.paint.pots).toBe(1);
    const empty = withChoice(doll(5, coins(10)));
    empty.paint.pots = 0;
    expect(canPaint(empty)).toBe(false);
    expect(paint(empty)).toBe(false);
  });

  it('avant 0,25 s de lecture ou sans poupée lisible : sans effet', () => {
    const game = withChoice(doll(5, coins(10)));
    game.readTick = game.tick - ticksFor(INPUT.minReadSeconds) + 1;
    expect(paint(game)).toBe(false);
    game.readTick = game.tick - ticksFor(INPUT.minReadSeconds);
    expect(paint(game)).toBe(true);
    const idle = createGame(1, { owned: ['peinture-doree'] });
    idle.phase = { kind: 'idle' };
    expect(readableSlot(idle)).toBeNull();
    expect(paint(idle)).toBe(false);
  });

  it('peut peindre à toute couche, de 1 à 5', () => {
    for (let layer = 1; layer <= 5; layer++) {
      expect(canPaint(withChoice(doll(layer, coins(10))))).toBe(true);
    }
  });

  it('pièces × PAINT.factor en Decimal, créditées à la fin ; le prix de vente et le contenu brut ne changent pas', () => {
    const game = withChoice(doll(4, coins(25)));
    paint(game);
    act(game, 'open');
    const phase = game.phase as Extract<Game['phase'], { kind: 'opening' }>;
    expect(phase.painted).toBe(true);
    const opened = openedContent(phase);
    expect(opened.kind).toBe('coins');
    expect(opened.kind === 'coins' && opened.amount instanceof Decimal).toBe(true);
    expect(opened.kind === 'coins' && opened.amount.toNumber()).toBe(Math.round(25 * PAINT.factor));
    expect(phase.slot.doll.content).toEqual(coins(25));
    run(game, openingTimeline('coins').total);
    expect(game.money.toNumber()).toBe(Math.round(25 * PAINT.factor));
    expect(game.painted).toBe(false);
  });

  it('trésor × PAINT.factor jusqu’au bout de la chaîne ; la poupée intérieure sort peinte', () => {
    const heart = doll(5, { kind: 'treasure', amount: num(200) }, 1);
    const outer = doll(4, { kind: 'doll', doll: heart }, 1);
    const game = withChoice(outer);
    paint(game);
    act(game, 'open');
    const tl = openingTimeline('doll');
    run(game, tl.shake + tl.split);
    expect(readableSlot(game)!.doll.layer).toBe(5);
    expect(game.painted).toBe(true); // la peinture suit la chaîne
    run(game, tl.total - tl.shake - tl.split);
    expect(game.phase.kind).toBe('choice');
    expect(game.painted).toBe(true);
    game.readTick = game.tick - 100;
    act(game, 'open');
    const phase = game.phase as Extract<Game['phase'], { kind: 'opening' }>;
    expect(phase.painted).toBe(true);
    run(game, openingTimeline('treasure').total);
    expect(game.money.toNumber()).toBe(Math.round(200 * PAINT.factor));
    expect(game.painted).toBe(false);
  });

  it('peindre la poupée intérieure pendant la révélation est permis', () => {
    const inner = doll(2, coins(10));
    const game = withChoice(doll(1, { kind: 'doll', doll: inner }));
    act(game, 'open');
    const tl = openingTimeline('doll');
    run(game, tl.shake + tl.split + ticksFor(INPUT.minReadSeconds));
    expect(readableSlot(game)).not.toBeNull();
    expect(paint(game)).toBe(true);
    expect(game.painted).toBe(true);
  });

  it('prix de vente inchangé : vendre une poupée peinte rapporte son prix, la peinture est perdue', () => {
    const game = withChoice(doll(3, coins(100)));
    paint(game);
    act(game, 'sell');
    const phase = game.phase as Extract<Game['phase'], { kind: 'selling' }>;
    expect(phase.painted).toBe(true);
    expect(phase.gain.toNumber()).toBe(33); // couche 3, Belle : 10 × 1,6² × 1,3 = 33,3 arrondi
    run(game, ticksFor(DURATIONS.sell));
    expect(game.money.toNumber()).toBe(33);
    expect(game.painted).toBe(false);
  });

  it('amende du piège inchangée (la peinture ne la réveille pas)', () => {
    const fine = trapFine(2, 3);
    const game = withChoice(doll(2, { kind: 'trap', amount: fine }), ['peinture-doree'], 100);
    paint(game);
    act(game, 'open');
    run(game, openingTimeline('trap').total);
    expect(game.money.toNumber()).toBe(100 - fine.toNumber());
    expect(game.painted).toBe(false);
  });

  it('vide : le pot est perdu, la peinture disparaît', () => {
    const game = withChoice(doll(5, { kind: 'empty' }));
    paint(game);
    act(game, 'open');
    run(game, openingTimeline('empty').total);
    expect(game.money.toNumber()).toBe(0);
    expect(game.painted).toBe(false);
    expect(game.paint.pots).toBe(0);
  });

  it('recharge : +1 pot toutes les 15 poupées posées, arrêtée quand c’est plein', () => {
    const game = withChoice(doll(5, coins(1)));
    paint(game);
    expect(game.paint.pots).toBe(0);
    for (let k = 1; k < PAINT.rechargeDolls; k++) place(game);
    expect(game.paint.pots).toBe(0);
    place(game);
    expect(game.paint.pots).toBe(1);
    // Plein (max 1) : le compteur ne bouge plus, aucun pot de plus.
    for (let k = 0; k < 40; k++) place(game);
    expect(game.paint.pots).toBe(1);
    expect(game.paint.counter).toBe(0);
  });

  it('Second pot : 2 pots au maximum', () => {
    const game = createGame(1, { owned: ['peinture-doree', 'second-pot'] });
    expect(paintMax(game)).toBe(2);
    expect(game.paint.pots).toBe(1);
    for (let k = 0; k < PAINT.rechargeDolls; k++) place(game);
    expect(game.paint.pots).toBe(2);
    for (let k = 0; k < 30; k++) place(game);
    expect(game.paint.pots).toBe(2);
  });

  it('la commande paint passe par perform', () => {
    const game = withChoice(doll(5, coins(10)));
    perform(game, 'paint');
    expect(game.painted).toBe(true);
  });

  it('état sérialisable', () => {
    const game = withChoice(doll(5, coins(10)));
    paint(game);
    const copy = JSON.parse(JSON.stringify({ paint: game.paint, painted: game.painted })) as {
      paint: Game['paint'];
      painted: boolean;
    };
    expect(copy.paint).toEqual(game.paint);
    expect(copy.painted).toBe(true);
  });
});

describe('événement de sensation de la peinture', () => {
  it('paint est annoncé une fois, avec la couche ; le contenu annoncé est déjà × PAINT.factor', () => {
    const game = withChoice(doll(4, coins(20)));
    const detector = createFeelEvents();
    expect(detector.update(game, 0)).toEqual([]);
    paint(game);
    const events = detector.update(game, 0);
    expect(events.map((e) => e.type)).toEqual(['paint']);
    expect(events[0]).toEqual({ type: 'paint', layer: 4, grande: false });
    expect(detector.update(game, 0)).toEqual([]);
    act(game, 'open');
    const seen = [...detector.update(game, 0)];
    for (let i = 0; i < openingTimeline('coins').total; i++) {
      step(game);
      seen.push(...detector.update(game, 0));
    }
    const reveal = seen.find((e) => e.type === 'reveal');
    expect(reveal?.type === 'reveal' && reveal.content.kind === 'coins').toBe(true);
    expect(
      reveal?.type === 'reveal' &&
        reveal.content.kind === 'coins' &&
        reveal.content.amount.toNumber(),
    ).toBe(Math.round(20 * PAINT.factor));
  });
});
