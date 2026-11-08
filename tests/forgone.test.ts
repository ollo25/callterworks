import { describe, expect, it } from 'vitest';
import { drawDoll, salePrice, type Doll } from '../src/core/doll.ts';
import {
  act,
  createGame,
  forgone,
  openingTimeline,
  paint,
  step,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { NOTES, TRAP } from '../src/data/balance.ts';
import { SHOP } from '../src/data/shop.ts';

// « Renoncé » (boucle-de-base.md §R3.2 C, progression-15-min.md §R1.6 point 11) : à la fin d'une ouverture qui ne donne
// pas de poupée, le prix de vente de la poupée ouverte si ce qui sort vaut strictement moins, sinon null.

const coins = (amount: number): Doll['content'] => ({ kind: 'coins', amount: num(amount) });

function doll(layer: number, note: number, content: Doll['content']): Doll {
  return { layer, note, content };
}

/** Ouvre cette poupée (au choix depuis longtemps) et joue toute l'ouverture ; renvoie la phase `opening` d'origine. */
function openIt(d: Doll, options: { painted?: boolean; money?: number } = {}): Game['phase'] {
  const game = createGame(1, { owned: options.painted === true ? ['peinture-doree'] : [] });
  game.money = num(options.money ?? 1000);
  const slot: Slot = { index: 0, doll: d };
  game.phase = { kind: 'choice', slot };
  game.readTick = game.tick - 100;
  if (options.painted === true) paint(game);
  act(game, 'open');
  const phase = game.phase;
  for (let i = 0; i < openingTimeline(d.content.kind).total; i++) step(game);
  return phase;
}

describe('forgone : ce qu’on a laissé en vente', () => {
  it('pièces plus petites que le prix : renvoie le prix (12 pièces sur une Belle de couche 3 : 33)', () => {
    const phase = openIt(doll(3, 3, coins(12)));
    expect(forgone(phase)?.toNumber()).toBe(33);
  });

  it('pièces plus grandes que le prix : null (20 pièces sur une Abîmée de couche 3 qui vaut 3)', () => {
    expect(forgone(openIt(doll(3, 1, coins(20))))).toBeNull();
  });

  it('égalité : null (strictement plus petit seulement)', () => {
    expect(forgone(openIt(doll(3, 3, coins(33))))).toBeNull();
    expect(forgone(openIt(doll(3, 3, coins(32))))?.toNumber()).toBe(33);
  });

  it('vide : le prix', () => {
    expect(forgone(openIt(doll(4, 5, { kind: 'empty' })))?.toNumber()).toBe(205);
  });

  it('piège : le prix, même sans argent à perdre (l’argent retiré vaut au plus l’amende)', () => {
    const trap = (note: number): Doll['content'] => ({
      kind: 'trap',
      amount: salePrice(3, note).mul(TRAP.priceFactor),
    });
    expect(forgone(openIt(doll(3, 4, trap(4))))?.toNumber()).toBe(56);
    expect(forgone(openIt(doll(3, 4, trap(4)), { money: 0 }))?.toNumber()).toBe(56);
  });

  it('trésor : renoncé si le trésor vaut moins que la Superbe du cœur, sinon null', () => {
    const small: Doll['content'] = { kind: 'treasure', amount: num(92) };
    const big: Doll['content'] = { kind: 'treasure', amount: num(328) };
    expect(forgone(openIt(doll(5, 5, small)))?.toNumber()).toBe(328);
    expect(forgone(openIt(doll(5, 5, big)))).toBeNull();
    expect(forgone(openIt(doll(5, 3, small)))).toBeNull(); // Belle du cœur : 85
  });

  it('chaîne peinte : le montant × 3 compte (trésor peint plus grand que le prix : null)', () => {
    const small: Doll['content'] = { kind: 'treasure', amount: num(120) };
    // 120 × 3 = 360 > 328 : on n'a rien laissé. Sans peinture, 120 < 328 : renoncé.
    expect(forgone(openIt(doll(5, 5, small), { painted: true }))).toBeNull();
    expect(forgone(openIt(doll(5, 5, small)))?.toNumber()).toBe(328);
    // Pièces peintes : 12 × 3 = 36 > 33 (null) ; 7 × 3 = 21 < 33 (renoncé).
    expect(forgone(openIt(doll(3, 3, coins(12)), { painted: true }))).toBeNull();
    expect(forgone(openIt(doll(3, 3, coins(7)), { painted: true }))?.toNumber()).toBe(33);
  });

  it('null hors d’une ouverture et pour une poupée intérieure (jamais après une vente ni sur une révélation)', () => {
    const game = createGame(1);
    expect(forgone({ kind: 'idle' })).toBeNull();
    const slot: Slot = { index: 0, doll: doll(1, 3, coins(5)) };
    expect(forgone({ kind: 'choice', slot })).toBeNull();
    expect(
      forgone({
        kind: 'selling',
        slot,
        gain: num(10),
        elapsed: 0,
        duration: 8,
        rushed: false,
        painted: false,
        delivery: null,
      }),
    ).toBeNull();
    expect(forgone(game.phase)).toBeNull(); // arrivée
    const inner = openIt(doll(1, 3, { kind: 'doll', doll: doll(2, 5, coins(1)) }));
    expect(forgone(inner)).toBeNull();
  });

  it('pure : ne modifie ni la phase ni l’argent, et renvoie un Decimal sans toucher à l’état', () => {
    const phase = openIt(doll(3, 3, coins(12)));
    const copy = JSON.stringify(phase, (_key, value: unknown) => String(value));
    forgone(phase);
    forgone(phase);
    expect(JSON.stringify(phase, (_key, value: unknown) => String(value))).toBe(copy);
  });
});

describe('boutique de la révision 1 (progression-15-min.md §R1.5)', () => {
  it('ordre et prix : Loupe 70, recharge 220, carnet 290, grande 350, peinture 390, Tapis rapide 400 (6e), …', () => {
    expect(SHOP.map((item) => [item.id, item.price])).toEqual([
      ['loupe', 70],
      ['loupe-recharge', 220],
      ['carnet', 290],
      ['loupe-grande', 350],
      ['peinture-doree', 390],
      ['tapis-rapide', 400],
      ['second-pot', 440],
      ['commandes-dorees', 460],
      ['clients-patients', 490],
      ['troisieme-pot', 520],
      ['loupe-geante', 580],
    ]);
  });

  it('les prix restent croissants (le moins cher d’abord = l’ordre de la liste)', () => {
    for (let i = 1; i < SHOP.length; i++)
      expect(SHOP[i]!.price).toBeGreaterThan(SHOP[i - 1]!.price);
  });
});

describe('notes de la révision 1 (boucle-de-base.md §R3.2)', () => {
  it('facteurs 0,1 / 0,2 / 1,3 / 2,2 / 5 et poids 25 / 22 / 25 / 20 / 8 %', () => {
    expect(NOTES.map((n) => n.factor)).toEqual([0.1, 0.2, 1.3, 2.2, 5]);
    expect(NOTES.map((n) => n.weight)).toEqual([0.25, 0.22, 0.25, 0.2, 0.08]);
  });

  it('la chaîne d’une graine reste tirée de la même façon (déterminisme)', () => {
    expect(drawDoll(12, 3)).toEqual(drawDoll(12, 3));
  });
});
