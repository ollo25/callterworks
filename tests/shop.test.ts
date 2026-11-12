import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { salePrice, type Doll } from '../src/core/doll.ts';
import {
  act,
  buy,
  canPeek,
  createGame,
  kindOf,
  loupeMax,
  loupeRechargeDolls,
  openingTimeline,
  peek,
  peekedContent,
  perform,
  step,
  ticksFor,
  trapLoss,
  visibleShop,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { clearBench, putAtSocle, run, setReadAge } from './helpers.ts';
import { num } from '../src/core/numbers.ts';
import { DELIVERY, LOUPE, ORDERS, PAINT } from '../src/data/balance.ts';
import { DURATIONS, INPUT } from '../src/data/feel.ts';
import { PAINT_ID, SHOP, SHOP_VISIBLE } from '../src/data/shop.ts';
import { frDecimal, TEXTS } from '../src/data/texts.ts';

/** Prix de la Loupe, premier article de la boutique (data/shop.ts) : les tests en dérivent leurs sommes. */
const LOUPE_PRICE = SHOP[0]!.price;
/** Tapis rapide est le 6e article (fiche progression-15-min §R1.5) : les cinq premiers le précèdent. */
const BEFORE_TAPIS = SHOP.slice(
  0,
  SHOP.findIndex((item) => item.id === 'tapis-rapide'),
).map((item) => item.id);
const TAPIS_PRICE = SHOP.find((item) => item.id === 'tapis-rapide')!.price;
const TAPIS_UNLOCK_DOLLS = SHOP.find((item) => item.id === 'tapis-rapide')!.unlockDolls;

function doll(layer: number, content: Doll['content'], note = 3): Doll {
  return { layer, note, content };
}

/** Partie dont le socle porte `d`, en phase de choix. */
function withChoice(d: Doll, money = 0): Game {
  const game = createGame(1);
  game.money = num(money);
  const slot: Slot = { index: 0, doll: d };
  putAtSocle(game, slot);
  return game;
}

const TRAP2 = doll(2, { kind: 'trap', amount: num(10) });

describe('piège : règle du core', () => {
  it('l’amende est retirée à la révélation (Decimal), pas avant ; seenTrap passe à vrai à la fin', () => {
    const game = withChoice(TRAP2, 100);
    expect(act(game, 'open')).toBe('executed');
    const tl = openingTimeline('trap');
    run(game, tl.shake + tl.split - 1);
    expect(game.money.eq(100)).toBe(true);
    step(game);
    expect(game.money instanceof Decimal).toBe(true);
    expect(game.money.eq(90)).toBe(true);
    expect(game.seenTrap).toBe(false);
    run(game, tl.total - tl.shake - tl.split);
    expect(game.money.eq(90)).toBe(true);
    expect(game.seenTrap).toBe(true);
  });

  it('un achat pendant l’ouverture : le montant affiché (phase.loss) est la perte réelle', () => {
    const fine15 = doll(2, { kind: 'trap', amount: num(15) });
    const lossOf = (game: Game): number | undefined =>
      game.phase.kind === 'opening' ? game.phase.loss?.toNumber() : undefined;
    // Achat avant la révélation : il reste 5 pièces, l'amende de 15 est bornée à 5.
    const before = withChoice(fine15, LOUPE_PRICE + 5);
    act(before, 'open');
    run(before, 3);
    perform(before, 'buy1');
    expect(before.money.toNumber()).toBe(5);
    const tl = openingTimeline('trap');
    run(before, tl.shake + tl.split - 3);
    expect(lossOf(before)).toBe(5);
    expect(before.money.toNumber()).toBe(0);
    // Achat après la révélation : la perte affichée (15) est déjà retirée, l'achat n'y change rien.
    const after = withChoice(fine15, LOUPE_PRICE + 155);
    act(after, 'open');
    run(after, tl.shake + tl.split);
    expect(lossOf(after)).toBe(15);
    expect(after.money.toNumber()).toBe(LOUPE_PRICE + 140);
    perform(after, 'buy1');
    run(after, tl.total);
    expect(after.money.toNumber()).toBe(140);
  });

  it('jamais de dette : on retire au plus l’argent possédé (4 pièces -> 0, 0 pièce -> 0)', () => {
    for (const [start, end] of [
      [4, 0],
      [0, 0],
      [10, 0],
    ] as const) {
      const game = withChoice(TRAP2, start);
      act(game, 'open');
      run(game, openingTimeline('trap').total);
      expect(game.money.toNumber()).toBe(end);
    }
    expect(trapLoss(num(4), num(10)).toNumber()).toBe(4);
    expect(trapLoss(num(40), num(10)).toNumber()).toBe(10);
  });

  it('une ouverture à piège ne dure pas plus qu’une ouverture à pièces', () => {
    expect(openingTimeline('trap').total).toBeLessThanOrEqual(openingTimeline('coins').total);
    expect(openingTimeline('trap').tail).toBe(ticksFor(DURATIONS.trapFlight));
  });

  it('vendre une poupée à piège ne coûte rien : on touche le prix', () => {
    const game = withChoice(TRAP2, 50);
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    expect(game.money.toNumber()).toBe(50 + salePrice(2, 3).toNumber());
    expect(game.seenTrap).toBe(false);
  });
});

describe('boutique', () => {
  it('montre les 3 premiers articles non achetés ; acheter fait remonter la liste', () => {
    const game = createGame(1);
    expect(visibleShop(game).map((i) => i.id)).toEqual(
      SHOP.slice(0, SHOP_VISIBLE).map((i) => i.id),
    );
    game.money = num(100);
    expect(buy(game, 0)).toBe(true);
    expect(game.purchased).toEqual(['loupe']);
    expect(visibleShop(game).map((i) => i.id)).toEqual(
      SHOP.slice(1, 1 + SHOP_VISIBLE).map((i) => i.id),
    );
  });

  it('achat refusé si trop cher : l’argent ne bouge pas ; prix croissants dans la liste', () => {
    const game = createGame(1);
    game.money = num(LOUPE_PRICE - 1);
    expect(buy(game, 0)).toBe(false);
    expect(game.money.toNumber()).toBe(LOUPE_PRICE - 1);
    expect(game.purchased).toEqual([]);
    const prices = SHOP.map((i) => i.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it('achat possible à tout moment, même pendant une animation, sans toucher au socle', () => {
    const game = withChoice(TRAP2, LOUPE_PRICE + 200);
    act(game, 'open');
    run(game, 3);
    const phase = game.phase;
    perform(game, 'buy1');
    expect(game.phase).toBe(phase);
    expect(game.purchased).toEqual(['loupe']);
    expect(game.money.toNumber()).toBe(200);
  });

  it('perform : buy1..3 achètent l’article visible correspondant', () => {
    const game = createGame(1);
    game.money = num(SHOP[0]!.price + SHOP[1]!.price + SHOP[2]!.price);
    game.dollsPlaced = SHOP[2]!.unlockDolls;
    perform(game, 'buy3');
    expect(game.purchased).toEqual([SHOP[2]!.id]);
    expect(game.money.toNumber()).toBe(SHOP[0]!.price + SHOP[1]!.price);
  });

  it('Tapis rapide : A 4,0 s -> 3,3 s, lu par les départs du tapis', () => {
    const game = createGame(1, { owned: BEFORE_TAPIS });
    expect(game.beltInterval).toBe(ticksFor(DELIVERY.intervalSeconds));
    game.money = num(TAPIS_PRICE);
    game.dollsPlaced = TAPIS_UNLOCK_DOLLS;
    buy(game, 0); // Tapis rapide (6e de la liste) est le 1er visible
    expect(game.purchased).toEqual([...BEFORE_TAPIS, 'tapis-rapide']);
    expect(game.beltInterval).toBe(ticksFor(3.3));
    expect(ticksFor(3.3)).toBeLessThan(ticksFor(DELIVERY.intervalSeconds));
    // Une poupée qui part ensuite met A = 3,3 s à venir.
    const g = createGame(2, { owned: BEFORE_TAPIS });
    g.money = num(TAPIS_PRICE);
    g.dollsPlaced = TAPIS_UNLOCK_DOLLS;
    buy(g, 0);
    const next = g.nextIndex;
    for (let i = 0; i < 400 && g.nextIndex === next; i++) step(g);
    expect(g.nextIndex).toBe(next + 1);
    expect(g.belt[g.belt.length - 1]!.duration).toBe(ticksFor(3.3));
  });
});

describe('loupe', () => {
  const DEEP = doll(3, { kind: 'doll', doll: doll(4, { kind: 'coins', amount: num(24) }, 5) }, 2);

  function owned(d: Doll = DEEP): Game {
    const game = withChoice(d, 1000);
    buy(game, 0);
    return game;
  }

  it('sans achat : sans effet, rien n’est mémorisé', () => {
    const game = withChoice(DEEP);
    expect(canPeek(game)).toBe(false);
    expect(peek(game)).toBe(false);
    expect(game.loupe.charges).toBe(LOUPE.startCharges);
    expect(game.peekedKey).toBeNull();
  });

  it('avec charge : une charge en moins, le contenu exposé est le contenu tiré', () => {
    const game = owned();
    expect(game.loupe.charges).toBe(3);
    expect(peek(game)).toBe(true);
    expect(game.loupe.charges).toBe(2);
    expect(peekedContent(game)).toBe(DEEP.content);
  });

  it('une poupée déjà regardée ne coûte pas une 2e charge ; une poupée intérieure est une nouvelle poupée', () => {
    const game = owned();
    peek(game);
    expect(peek(game)).toBe(false);
    expect(game.loupe.charges).toBe(2);
    // On ouvre : la poupée intérieure (couche 4) devient lisible, non regardée.
    act(game, 'open');
    run(game, openingTimeline('doll').shake + openingTimeline('doll').split);
    expect(peekedContent(game)).toBeNull();
    // Dès le délai de lecture, on peut la regarder.
    run(game, ticksFor(INPUT.minReadSeconds));
    expect(canPeek(game)).toBe(true);
    expect(peek(game)).toBe(true);
    expect(game.loupe.charges).toBe(1);
    expect(peekedContent(game)).toEqual({ kind: 'coins', amount: num(24) });
  });

  it('jamais avant 0,25 s de lecture, jamais au cœur, jamais sans charge', () => {
    const early = owned();
    setReadAge(early, 0);
    expect(peek(early)).toBe(false);
    run(early, ticksFor(INPUT.minReadSeconds));
    // le tick d'écart est atteint : la poupée posée reste en phase de choix
    expect(peek(early)).toBe(true);

    const heart = owned(doll(5, { kind: 'treasure', amount: num(200) }));
    expect(canPeek(heart)).toBe(false);
    expect(peek(heart)).toBe(false);
    expect(heart.loupe.charges).toBe(3);

    const empty = owned();
    empty.loupe.charges = 0;
    expect(peek(empty)).toBe(false);
  });

  it('ne touche ni à la phase ni à l’appui retenu', () => {
    const game = owned();
    game.pending = 'sell';
    const phase = game.phase;
    peek(game);
    expect(game.pending).toBe('sell');
    expect(game.phase).toBe(phase);
  });

  it('recharge : +1 charge toutes les 8 poupées posées, arrêtée quand pleine', () => {
    const game = owned();
    game.loupe.charges = 0;
    placeDolls(game, 7);
    expect(game.loupe.charges).toBe(0);
    expect(game.loupe.counter).toBe(7);
    placeDolls(game, 1);
    expect(game.loupe.charges).toBe(1);
    expect(game.loupe.counter).toBe(0);
    game.loupe.charges = loupeMax(game);
    placeDolls(game, 5);
    expect(game.loupe.charges).toBe(3);
    expect(game.loupe.counter).toBe(0);
  });

  it('paliers : recharge toutes les 5 poupées, grande loupe à 4 charges', () => {
    const game = owned();
    game.money = num(5000);
    game.dollsPlaced = 1000;
    expect(loupeRechargeDolls(game)).toBe(8);
    expect(loupeMax(game)).toBe(3);
    for (const id of ['loupe-recharge', 'loupe-grande']) {
      expect(
        buy(
          game,
          visibleShop(game).findIndex((item) => item.id === id),
        ),
      ).toBe(true);
    }
    expect(game.purchased).toEqual(['loupe', 'loupe-recharge', 'loupe-grande']);
    expect(loupeRechargeDolls(game)).toBe(5);
    expect(loupeMax(game)).toBe(4);
    game.loupe.charges = 3;
    placeDolls(game, 5);
    expect(game.loupe.charges).toBe(4);
  });

  it('l’état de la loupe est sérialisable', () => {
    const game = owned();
    peek(game);
    const json = JSON.parse(
      JSON.stringify({ loupe: game.loupe, peekedKey: game.peekedKey, purchased: game.purchased }),
    );
    expect(json).toEqual({
      loupe: { charges: 2, counter: 0 },
      peekedKey: '0:3',
      purchased: ['loupe'],
    });
  });
});

/** Fait poser `n` poupées du tapis sur le socle (en vendant chaque poupée dès qu'elle est lisible). */
function placeDolls(game: Game, n: number): void {
  const start = game.dollsPlaced;
  clearBench(game);
  for (let guard = 0; guard < 100000 && game.dollsPlaced - start < n; guard++) {
    step(game);
    if (game.dollsPlaced - start >= n) break;
    if (kindOf(game) === 'choice') act(game, 'sell');
  }
  expect(game.dollsPlaced - start).toBe(n);
}

describe('textes dérivés des réglages', () => {
  it('le badge et les textes de la peinture écrivent PAINT.factor (« × 3,5 »), jamais un 3 en dur', () => {
    const factor = frDecimal(PAINT.factor);
    expect(TEXTS.paintBadge).toBe(`× ${factor}`);
    const paint = SHOP.find((item) => item.id === PAINT_ID)!;
    expect(paint.effect).toContain(`× ${factor}`);
    expect(paint.tip).toContain(`× ${factor}`);
    expect(factor).toBe(String(PAINT.factor).replace('.', ','));
  });

  it('les commandes dorées écrivent le multiplicateur du tableau', () => {
    const golden = SHOP.find((item) => item.id === 'commandes-dorees')!;
    expect(golden.effect).toContain(frDecimal(ORDERS.golden[0].mult));
    expect(golden.tip).toContain(frDecimal(ORDERS.golden[0].mult));
  });
});
