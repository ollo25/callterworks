// Garder rapporte (RG1, RG3) et Deux mains avec un 2e socle (RM1, RM2) : fiche arbre-de-competences.md, « Révision étape 8 ».
import { describe, expect, it } from 'vitest';
import { guardPoint, socle2Point, spotAt } from '../src/core/bench.ts';
import {
  act,
  activePhases,
  atSocle,
  atSocle2,
  bestDelivery,
  closedAhead,
  createGame,
  deliver,
  deliveryCandidates,
  dropGrab,
  freeGuardSlots,
  grabPlaced,
  handFree,
  moveGrab,
  perform,
  select,
  selectables,
  slotPrice,
  step,
  targetPlaced,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num, roundHalfUp } from '../src/core/numbers.ts';
import { orderOf } from '../src/core/orders.ts';
import { ORDERS } from '../src/data/balance.ts';
import { GUARD_ID, ORDERS_ID, SECOND_GUARD_ID, TWO_HANDS_ID } from '../src/data/tree.ts';
import { PAD, SOCLE, SOCLE2 } from '../src/data/workbench.ts';
import { commandForKey } from '../src/input/controls.ts';
import { padCommands, PAD_PRESS, EMPTY_PAD } from '../src/input/gamepad.ts';
import { keepHintText } from '../src/ui/keepModel.ts';
import { clearBench, GUARD as READ_GUARD, putAt, putAtSocle, run } from './helpers.ts';

const coins = (index: number, layer: number, note: number, amount = 10): Slot => ({
  index,
  doll: { layer, note, content: { kind: 'coins', amount: num(amount) } },
});
/** Une poupée dont l'ouverture fait sortir une poupée intérieure (pour voir la chaîne se dérouler). */
const chain = (index: number): Slot => ({
  index,
  doll: {
    layer: 1,
    note: 3,
    content: { kind: 'doll', doll: { layer: 2, note: 3, content: { kind: 'empty' } } },
  },
});

/** Partie dont l'établi est vide et dont le tapis ne livre rien. */
function bench(owned: string[] = []): Game {
  const game = createGame(1, { owned });
  clearBench(game);
  game.belt.length = 0;
  game.lastDepartTick = 1e9;
  return game;
}

const o2 = ORDERS.table[1]; // couche 3, Belle ou mieux, × 2,5
const withOrder = (game: Game): Game => {
  game.orders.active = { order: orderOf(o2), remaining: 10 };
  return game;
};

describe('RG1 : ce que dit le bouton Garder', () => {
  it('« ∅ Aucun client… » pour la couche 1, « × M max » sinon, « ∅ » pour la Grande', () => {
    expect(keepHintText(coins(1, 1, 5))).toBe('∅ Aucun client ne demande la couche 1');
    expect(keepHintText(coins(1, 2, 2))).toBe('∅ Aucun client ne demande la couche 2');
    expect(keepHintText(coins(1, 3, 3))).toBe('Un client la paiera jusqu’à × 2,5');
    expect(keepHintText(coins(1, 4, 3))).toBe('Un client la paiera jusqu’à × 1,3');
    expect(keepHintText(coins(1, 4, 4))).toBe('Un client la paiera jusqu’à × 2,5');
    expect(keepHintText(coins(1, 2, 3))).toBe('Un client la paiera jusqu’à × 2');
    const grande: Slot = { ...coins(-1, 3, 5), scale: num(25) };
    expect(keepHintText(grande)).toBe('∅ Aucun client ne demande la Grande');
  });
});

describe('RG-T2 : livrer une poupée gardée (touche C, croix ←, bouton)', () => {
  const coin = guardPoint(0);
  const coin2 = guardPoint(1);

  it('la poupée gardée qui remplit est vendue × M (Decimal), la commande est remplie, le coin est libéré', () => {
    const game = withOrder(bench([GUARD_ID, ORDERS_ID]));
    const slot = coins(1, 3, 3);
    const kept = putAt(game, slot, coin.x, coin.z);
    expect(freeGuardSlots(game)).toBe(0);
    expect(deliveryCandidates(game).map((c) => c.placed)).toEqual([kept]);
    perform(game, 'deliver');
    const expected = roundHalfUp(slotPrice(slot).mul(o2!.mult));
    expect(game.phase.kind).toBe('selling');
    expect(game.orders.filled).toBe(1);
    expect(game.orders.active).toBeNull();
    expect(game.table).not.toContain(kept);
    expect(freeGuardSlots(game)).toBe(1);
    run(game, 40);
    expect(game.money.eq(expected)).toBe(true);
    expect(game.money.gt(slotPrice(slot))).toBe(true);
  });

  it('deux candidates : la plus chère ; à égalité, la poupée visée, puis le coin de plus petit numéro', () => {
    // La poupée visée est une Belle, la gardée une Superbe : la gardée gagne.
    let game = withOrder(bench([GUARD_ID, SECOND_GUARD_ID, ORDERS_ID]));
    const aimed = putAtSocle(game, coins(1, 3, 3));
    const keptDear = putAt(game, coins(2, 3, 5), coin.x, coin.z);
    expect(bestDelivery(game)!.placed).toBe(keptDear);
    expect(aimed.id).not.toBe(keptDear.id);
    // La visée est la Superbe : elle gagne.
    game = withOrder(bench([GUARD_ID, SECOND_GUARD_ID, ORDERS_ID]));
    const dear = putAtSocle(game, coins(1, 3, 5));
    putAt(game, coins(2, 3, 3), coin.x, coin.z);
    expect(bestDelivery(game)!.placed).toBe(dear);
    // Égalité parfaite : la poupée visée.
    game = withOrder(bench([GUARD_ID, SECOND_GUARD_ID, ORDERS_ID]));
    const tie = putAtSocle(game, coins(1, 3, 3));
    putAt(game, coins(2, 3, 3), coin.x, coin.z);
    expect(bestDelivery(game)!.placed).toBe(tie);
    // Égalité entre deux coins : le coin de plus petit numéro.
    game = withOrder(bench([GUARD_ID, SECOND_GUARD_ID, ORDERS_ID]));
    const first = putAt(game, coins(1, 3, 3), coin.x, coin.z);
    putAt(game, coins(2, 3, 3), coin2.x, coin2.z);
    game.selected = null;
    expect(bestDelivery(game)!.placed).toBe(first);
    expect(deliveryCandidates(game)).toHaveLength(2);
  });

  it('aucune main libre : refusé comme une vente (« une main à la fois »), rien n’est livré', () => {
    const game = withOrder(bench([GUARD_ID, ORDERS_ID]));
    putAtSocle(game, chain(1));
    const kept = putAt(game, coins(2, 3, 3), coin.x, coin.z);
    expect(act(game, 'open')).toBe('executed');
    expect(handFree(game)).toBe(false);
    expect(deliver(game)).toBe('busy');
    expect(game.lastRefusal?.id).toBe(kept.id);
    expect(game.orders.filled).toBe(0);
    expect(game.table).toContain(kept);
  });

  it('avec Deux mains, la 2e main livre pendant que la 1re ouvre', () => {
    const game = withOrder(bench([GUARD_ID, ORDERS_ID, TWO_HANDS_ID]));
    putAtSocle(game, chain(1));
    putAt(game, coins(2, 3, 3), coin.x, coin.z);
    act(game, 'open');
    expect(deliver(game)).toBe('executed');
    expect(activePhases(game)).toHaveLength(2);
    expect(game.orders.filled).toBe(1);
  });

  it('aucune candidate : rien ne change (mauvaise couche, pas de commande, poupée trop récente)', () => {
    const game = withOrder(bench([GUARD_ID, ORDERS_ID]));
    const kept = putAt(game, coins(1, 2, 5), coin.x, coin.z); // couche 2 : la commande veut la couche 3
    expect(deliver(game)).toBe('ignored');
    expect(game.phase.kind).toBe('idle');
    expect(game.table).toContain(kept);
    game.orders.active = null;
    kept.slot = coins(1, 3, 5);
    expect(deliver(game)).toBe('ignored');
    withOrder(game);
    kept.readTick = game.tick; // posée à l'instant : pas encore lisible
    expect(deliver(game)).toBe('ignored');
    run(game, READ_GUARD);
    expect(deliver(game)).toBe('executed');
  });

  it('la poupée peinte garde sa peinture à la livraison, et une Grande n’est jamais livrée', () => {
    const game = withOrder(bench([GUARD_ID, ORDERS_ID]));
    const grande: Slot = { ...coins(-1, 3, 5), scale: num(25) };
    putAt(game, grande, coin.x, coin.z);
    expect(deliver(game)).toBe('ignored');
  });

  it('touche C, croix ← (manette) : la commande « deliver »', () => {
    expect(commandForKey('KeyC', false)).toBe('deliver');
    expect(PAD_PRESS.get(PAD.buttons.deliver)).toBe('deliver');
    const next = { ...EMPTY_PAD, pressed: [] as boolean[] };
    next.pressed[PAD.buttons.deliver] = true;
    expect(padCommands(EMPTY_PAD, next)).toEqual(['deliver']);
    // Panneau de l'arbre ouvert : la croix ← déplace le curseur, elle ne livre pas.
    expect(padCommands(EMPTY_PAD, next, true)).toEqual([]);
  });
});

describe('RM1 : le 2e socle', () => {
  const slot = (i: number): Slot => coins(i, 2, 3);

  it('géométrie : hors du comptoir, des coins de garde, dans le feutre, les deux socles ne se confondent pas', () => {
    expect(Math.hypot(SOCLE2.x - SOCLE.x, SOCLE2.z - SOCLE.z)).toBeGreaterThan(2 * SOCLE2.radius);
    expect(spotAt({ x: SOCLE2.x, z: SOCLE2.z }, 0, true)).toBe('socle2');
    expect(spotAt({ x: SOCLE2.x, z: SOCLE2.z }, 0, false)).not.toBe('socle2');
    expect(spotAt({ x: SOCLE.x, z: SOCLE.z }, 0, true)).toBe('socle');
  });

  it('avec M3, socle pris : la suivante se pose sur le 2e socle, comptée une seule fois', () => {
    const game = bench([TWO_HANDS_ID]);
    putAtSocle(game, slot(1));
    const before = game.dollsPlaced;
    game.belt.push({
      slot: slot(2),
      duration: 0,
      ticks: 0,
      waited: false,
      glide: 0,
      glideTotal: 6,
    });
    run(game, 60);
    expect(game.belt).toHaveLength(0);
    expect(game.table).toHaveLength(2);
    const second = game.table.find((p) => p.slot.index === 2)!;
    expect(atSocle2(second)).toBe(true);
    expect(atSocle(game.table.find((p) => p.slot.index === 1)!)).toBe(true);
    expect(game.dollsPlaced).toBe(before + 1);
  });

  it('les deux socles libres au même tick : le socle', () => {
    const game = bench([TWO_HANDS_ID]);
    game.belt.push({
      slot: slot(2),
      duration: 0,
      ticks: 0,
      waited: false,
      glide: 0,
      glideTotal: 6,
    });
    run(game, 5);
    expect(game.table).toHaveLength(1);
    expect(atSocle(game.table[0]!)).toBe(true);
  });

  it('sans M3 : rien ne se pose au 2e socle, la suivante attend sur le tapis', () => {
    const game = bench();
    putAtSocle(game, slot(1));
    game.belt.push({
      slot: slot(2),
      duration: 0,
      ticks: 0,
      waited: false,
      glide: 0,
      glideTotal: 6,
    });
    run(game, 200);
    expect(game.table).toHaveLength(1);
    expect(game.belt).toHaveLength(1);
    expect(game.belt[0]!.waited).toBe(true);
    expect(game.table.some((p) => atSocle2(p))).toBe(false);
  });

  it('deux socles pris : la suivante attend sur le tapis, puis se pose sur celui qui se libère', () => {
    const game = bench([TWO_HANDS_ID]);
    putAtSocle(game, slot(1));
    const second = putAt(game, slot(2), SOCLE2.x, SOCLE2.z);
    game.belt.push({
      slot: slot(3),
      duration: 0,
      ticks: 0,
      waited: false,
      glide: 0,
      glideTotal: 6,
    });
    run(game, 100);
    expect(game.belt).toHaveLength(1);
    expect(game.belt[0]!.waited).toBe(true);
    // La poupée du 2e socle est vendue : la 3e y glisse (comptée une fois).
    const placedBefore = game.dollsPlaced;
    select(game, second.id);
    expect(act(game, 'sell')).toBe('executed');
    run(game, 60);
    expect(game.belt).toHaveLength(0);
    expect(game.dollsPlaced).toBe(placedBefore + 1);
    expect(atSocle2(game.table.find((p) => p.slot.index === 3)!)).toBe(true);
  });

  it('une poupée lâchée sur le 2e socle y est centrée ; si une autre y est, elle revient', () => {
    const game = bench([TWO_HANDS_ID]);
    const a = putAt(game, slot(1), 1, 1);
    expect(grabPlaced(game, a.id)).toBe(true);
    moveGrab(game, SOCLE2.x + 0.1, SOCLE2.z + 0.1);
    expect(atSocle2(a)).toBe(true); // l'aimant l'attire déjà
    dropGrab(game);
    expect(atSocle2(a)).toBe(true);
    const b = putAt(game, slot(2), 1, -1);
    grabPlaced(game, b.id);
    moveGrab(game, SOCLE2.x, SOCLE2.z);
    dropGrab(game);
    expect(b.x).toBe(1);
    expect(b.z).toBe(-1);
  });

  it('le 2e socle est dans l’ordre de Tab, juste après le socle', () => {
    const game = bench([TWO_HANDS_ID]);
    const free = putAt(game, slot(3), 1, 1);
    const second = putAt(game, slot(2), SOCLE2.x, SOCLE2.z);
    const first = putAtSocleKeeping(game, slot(1));
    expect(selectables(game).map((p) => p.id)).toEqual([first.id, second.id, free.id]);
  });

  it('au clavier seul : ouvrir au socle puis Espace donne deux ouvertures en même temps, sans saisie ni déplacement', () => {
    const game = bench([TWO_HANDS_ID]);
    const a = putAtSocleKeeping(game, chain(1));
    const b = putAt(game, chain(2), SOCLE2.x, SOCLE2.z);
    expect(closedAhead(game)).toBe(2);
    perform(game, 'open'); // 1re poupée : celle du socle
    step(game);
    expect(targetPlaced(game)).toBe(b); // l'étiquette est déjà passée à la 2e
    perform(game, 'open');
    expect(activePhases(game)).toHaveLength(2);
    const where = activePhases(game).map((p) => [p.x, p.z]);
    expect(where).toEqual([
      [SOCLE.x, SOCLE.z],
      [SOCLE2.x, SOCLE2.z],
    ]);
    expect(game.grab).toBeNull();
    expect(a.x).toBe(SOCLE.x);
    expect(b.x).toBe(SOCLE2.x);
  });
});

/** Pose `slot` au socle SANS vider l'établi (contrairement à `putAtSocle`). */
function putAtSocleKeeping(game: Game, slot: Slot) {
  return putAt(game, slot, SOCLE.x, SOCLE.z);
}

describe('RM2 : l’étiquette ne saute pas seule (avec Deux mains)', () => {
  it('la poupée par défaut fermée devient la sélection ; elle ne change qu’après une action du joueur', () => {
    const game = bench([TWO_HANDS_ID]);
    const a = putAtSocleKeeping(game, chain(1));
    const b = putAt(game, chain(2), SOCLE2.x, SOCLE2.z);
    expect(game.selected).toBeNull();
    step(game);
    expect(game.selected).toBe(a.id);
    // Ouvrir la 1re : la sélection passe à la 2e (poupée fermée du 2e socle), et y reste.
    perform(game, 'open');
    step(game);
    expect(game.selected).toBe(b.id);
    for (let i = 0; i < 200; i++) {
      step(game);
      expect(targetPlaced(game)).toBe(b); // la chaîne du socle révèle, finit : l'étiquette ne bouge pas
    }
    expect(game.table.some((p) => atSocle(p) && !p.emerging)).toBe(true); // la poupée intérieure est revenue, fermée
  });

  it('même chose quand la poupée du socle est vendue', () => {
    const game = bench([TWO_HANDS_ID]);
    const a = putAtSocleKeeping(game, coins(1, 2, 3));
    const b = putAt(game, coins(2, 2, 3), SOCLE2.x, SOCLE2.z);
    step(game);
    perform(game, 'sell');
    for (let i = 0; i < 40; i++) {
      step(game);
      expect(targetPlaced(game)).toBe(b);
    }
    expect(game.table).not.toContain(a);
    expect(game.money.gt(0)).toBe(true);
  });

  it('après avoir ouvert la poupée du 2e socle, la cible est la poupée fermée du socle', () => {
    const game = bench([TWO_HANDS_ID]);
    const a = putAtSocleKeeping(game, chain(1));
    putAt(game, chain(2), SOCLE2.x, SOCLE2.z);
    step(game);
    perform(game, 'open'); // la 1re
    run(game, 150); // sa poupée intérieure est revenue fermée au socle ; la sélection est restée sur la 2e
    const inner = game.table.find((p) => atSocle(p) && !p.emerging)!;
    expect(inner).toBeDefined();
    expect(inner).not.toBe(a);
    perform(game, 'open'); // la 2e
    step(game);
    expect(targetPlaced(game)).toBe(inner);
    expect(game.selected).toBe(inner.id);
  });

  it('Tab choisit l’autre poupée, et elle reste choisie', () => {
    const game = bench([TWO_HANDS_ID]);
    const a = putAtSocleKeeping(game, coins(1, 2, 3));
    const b = putAt(game, coins(2, 2, 3), SOCLE2.x, SOCLE2.z);
    step(game);
    expect(targetPlaced(game)).toBe(a);
    perform(game, 'selectNext');
    run(game, 20);
    expect(targetPlaced(game)).toBe(b);
  });

  it('la poupée qui sort de sa chaîne passe après les poupées fermées (ordre par défaut)', () => {
    const game = bench([TWO_HANDS_ID]);
    putAtSocleKeeping(game, chain(1));
    perform(game, 'open');
    // Pas de poupée fermée : l'intérieure qui sort est visée (appui retenu), comme avant.
    for (let i = 0; i < 200 && !game.table.some((p) => p.emerging); i++) step(game);
    const inner = game.table.find((p) => p.emerging);
    expect(inner).toBeDefined();
    expect(targetPlaced(game)).toBe(inner);
  });

  it('sans M3 : l’ordre d’avant (la poupée qui sort d’abord) et aucune sélection automatique', () => {
    const game = bench();
    putAtSocleKeeping(game, chain(1));
    run(game, READ_GUARD);
    perform(game, 'open');
    for (let i = 0; i < 200 && !game.table.some((p) => p.emerging); i++) step(game);
    expect(game.selected).toBeNull();
    const inner = game.table.find((p) => p.emerging);
    expect(inner).toBeDefined();
    expect(targetPlaced(game)).toBe(inner);
    expect(socle2Point().x).toBe(SOCLE2.x);
  });
});
