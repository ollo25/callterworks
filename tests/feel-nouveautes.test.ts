// Sensation des nouveautés de l'étape 4 : piège (disques, compteur, boing), loupe, commande livrée, achat, peinture.
// Fonctions pures du rendu et événements de sensation : aucun Three.js, aucun DOM.
import { describe, expect, it } from 'vitest';
import type { Content, Doll } from '../src/core/doll.ts';
import {
  buy,
  createGame,
  openingTimeline,
  peek,
  step,
  ticksFor,
  type Game,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { putAtSocle } from './helpers.ts';
import { DOLL_CUT, DOLL_PROFILE } from '../src/data/board.ts';
import { DELIVERY_FX, PAINT_FX, PEEK_FX, PURCHASE_FX, TRAP_FX } from '../src/data/feel.ts';
import { createFeelEvents, type FeelEvent } from '../src/render/feelEvents.ts';
import {
  deliveryGrade,
  deliveryPose,
  heldBackLoss,
  lensPose,
  paintLook,
  peekOpacity,
  profileRadius,
  rollingPrice,
  trapBoing,
} from '../src/render/openingFx.ts';

const coins = (amount: number): Content => ({ kind: 'coins', amount: num(amount) });
const trap: Content = { kind: 'trap', amount: num(15) };
const empty: Content = { kind: 'empty' };

function opening(content: Content, layer: number, painted = false): Game {
  const game = createGame(1);
  const doll: Doll = { layer, note: 3, content };
  game.phase = {
    kind: 'opening',
    slot: { index: 0, doll },
    x: 0,
    z: 0,
    elapsed: 0,
    duration: openingTimeline(content.kind).total,
    rushed: false,
    painted,
  };
  return game;
}

function selling(phase: Game['phase']): Game {
  const game = createGame(1);
  game.phase = phase;
  return game;
}

function play(game: Game, ticks: number): { tick: number; event: FeelEvent }[] {
  const detector = createFeelEvents();
  const seen: { tick: number; event: FeelEvent }[] = [];
  for (let i = 0; i <= ticks; i++) {
    for (const event of detector.update(game, 0)) seen.push({ tick: game.tick, event });
    step(game);
  }
  return seen;
}

describe('piège : disques, compteur, boing', () => {
  it('un événement trapDisc par disque, à son instant de départ, le dernier marqué « last »', () => {
    const tl = openingTimeline('trap');
    const seen = play(opening(trap, 3), tl.total).filter((s) => s.event.type === 'trapDisc');
    expect(seen).toHaveLength(TRAP_FX.discs);
    expect(seen.filter((s) => s.event.type === 'trapDisc' && s.event.last)).toHaveLength(1);
    expect(seen[0]!.tick).toBe(tl.shake + tl.split);
    for (let i = 1; i < seen.length; i++) {
      expect(seen[i]!.tick).toBeGreaterThanOrEqual(seen[i - 1]!.tick);
    }
  });

  it('une image qui saute toute la phase annonce quand même tous les disques', () => {
    const game = opening(trap, 3);
    const detector = createFeelEvents();
    detector.update(game, 0);
    for (let i = 0; i < openingTimeline('trap').total + 2; i++) step(game);
    const types = detector.update(game, 0).map((e) => e.type);
    expect(types.filter((t) => t === 'trapDisc')).toHaveLength(TRAP_FX.discs);
  });

  it('la part d’amende encore affichée au compteur descend disque par disque jusqu’à zéro', () => {
    const loss = num(15);
    let previous = Infinity;
    for (let departed = 0; departed <= TRAP_FX.discs; departed++) {
      const held = heldBackLoss(loss, departed, TRAP_FX.discs).toNumber();
      expect(held).toBeLessThanOrEqual(previous);
      previous = held;
    }
    expect(heldBackLoss(loss, 0, TRAP_FX.discs).toNumber()).toBe(15);
    expect(heldBackLoss(loss, TRAP_FX.discs, TRAP_FX.discs).toNumber()).toBe(0);
    expect(heldBackLoss(num(0), 2, TRAP_FX.discs).toNumber()).toBe(0);
  });

  it('le ressort jaillit vite, dépasse sa longueur puis revient à elle', () => {
    const tl = openingTimeline('trap');
    expect(trapBoing(0, tl)).toEqual({ grow: 0, wobble: 0 });
    const riseEnd = Math.ceil(tl.reveal * TRAP_FX.riseShare);
    expect(trapBoing(riseEnd, tl).grow).toBeCloseTo(1, 5);
    let peak = 0;
    for (let t = riseEnd; t < riseEnd + 40; t++) peak = Math.max(peak, trapBoing(t, tl).wobble);
    expect(peak).toBeGreaterThan(0.1);
    expect(Math.abs(trapBoing(riseEnd + 400, tl).wobble)).toBeLessThan(0.001);
  });
});

describe('loupe : événement, translucidité, lentille', () => {
  it('peek est annoncé une fois, avec le contenu regardé, et pas avant l’appui', () => {
    const game = createGame(1);
    game.purchased.push('loupe');
    putAtSocle(game, { index: 0, doll: { layer: 3, note: 2, content: coins(24) } });
    const detector = createFeelEvents();
    expect(detector.update(game, 0)).toEqual([]);
    expect(peek(game)).toBe(true);
    const events = detector.update(game, 0);
    expect(events).toHaveLength(1);
    const event = events[0]!;
    expect(event.type === 'peek' && event.layer).toBe(3);
    expect(event.type === 'peek' && event.content.kind).toBe('coins');
    expect(detector.update(game, 0)).toEqual([]);
  });

  it('la moitié haute devient translucide en fondu, la lentille arrive, dépasse, puis disparaît', () => {
    expect(peekOpacity(0)).toBe(1);
    expect(peekOpacity(PEEK_FX.ghostSeconds)).toBeCloseTo(PEEK_FX.ghostOpacity, 10);
    expect(peekOpacity(10)).toBeCloseTo(PEEK_FX.ghostOpacity, 10);
    expect(lensPose(-0.1).visible).toBe(false);
    expect(lensPose(PEEK_FX.lensSeconds + 0.01).visible).toBe(false);
    expect(lensPose(PEEK_FX.lensIn * 0.5).scale).toBeLessThan(PEEK_FX.lensOvershoot);
    expect(lensPose(PEEK_FX.lensIn).scale).toBeCloseTo(PEEK_FX.lensOvershoot, 5);
    expect(lensPose(PEEK_FX.lensSeconds * 0.99).opacity).toBeLessThan(0.1);
  });
});

describe('commande livrée, achat, peinture', () => {
  const phaseOf = (delivered: boolean): Game['phase'] => ({
    kind: 'selling',
    slot: { index: 0, doll: { layer: 3, note: 3, content: coins(10) } },
    gain: num(66),
    x: 0,
    z: 0,
    elapsed: 0,
    duration: ticksFor(0.4),
    rushed: false,
    painted: false,
    delivery: delivered
      ? { id: 'o2', layer: 3, minNote: 2, mult: 2, painted: false, delay: 12 }
      : null,
  });

  it('orderStamp : une fois, à la fin de la vente, avec le multiplicateur et la dorure', () => {
    const seen = play(selling(phaseOf(true)), ticksFor(0.4) + 2);
    const stamps = seen.filter((s) => s.event.type === 'orderStamp');
    expect(stamps).toHaveLength(1);
    const stamp = stamps[0]!.event;
    expect(stamp.type === 'orderStamp' && stamp.mult).toBe(2);
    expect(stamp.type === 'orderStamp' && stamp.golden).toBe(false);
    expect(stamps[0]!.tick).toBeGreaterThanOrEqual(ticksFor(0.4) - 1);
    expect(seen.filter((s) => s.event.type === 'orderDelivered')).toHaveLength(1);
  });

  it('une vente sans commande n’annonce pas de tampon', () => {
    const seen = play(selling(phaseOf(false)), ticksFor(0.4) + 2);
    expect(seen.some((s) => s.event.type === 'orderStamp')).toBe(false);
  });

  it('la poupée livrée part du socle, arrive à la carte et rétrécit ; la graduation suit le multiplicateur', () => {
    expect(deliveryPose(0)).toEqual({ travel: 0, arc: 0, spin: 0, scale: 1 });
    const end = deliveryPose(1);
    expect(end.travel).toBe(1);
    expect(end.scale).toBeCloseTo(DELIVERY_FX.endScale, 10);
    expect(deliveryPose(0.5).arc).toBe(1);
    expect(deliveryGrade(1)).toBe(0);
    expect(deliveryGrade(DELIVERY_FX.multMax)).toBe(1);
    expect(deliveryGrade(2)).toBeGreaterThan(deliveryGrade(1.5));
  });

  it('purchase : annoncé une fois avec le prix de l’article, sans annoncer le passé', () => {
    const game = createGame(1);
    game.money = num(1000);
    const detector = createFeelEvents();
    expect(detector.update(game, 0)).toEqual([]);
    buy(game, 0);
    const events = detector.update(game, 0);
    expect(events).toHaveLength(1);
    const event = events[0]!;
    expect(event.type === 'purchase' && event.price.toNumber()).toBeGreaterThan(0);
    expect(detector.update(game, 0)).toEqual([]);
  });

  it('le compteur roule jusqu’au vrai montant après un achat', () => {
    const price = num(100);
    expect(rollingPrice(price, 0).toNumber()).toBe(100);
    let previous = Infinity;
    for (let age = 0; age <= PURCHASE_FX.rollSeconds; age += 0.02) {
      const value = rollingPrice(price, age).toNumber();
      expect(value).toBeLessThanOrEqual(previous);
      previous = value;
    }
    expect(rollingPrice(price, PURCHASE_FX.rollSeconds).toNumber()).toBe(0);
  });

  it('le pinceau d’or dore la moitié haute d’abord, la moitié basse quand l’anneau passe la coupe', () => {
    const start = paintLook(0);
    expect(start.upper).toBe(false);
    expect(start.lower).toBe(false);
    const upperOnly = paintLook(PAINT_FX.sweepSeconds * PAINT_FX.upperAt * 1.5);
    expect(upperOnly.upper).toBe(true);
    expect(upperOnly.lower).toBe(false);
    const done = paintLook(PAINT_FX.sweepSeconds);
    expect(done.upper && done.lower && !done.sweeping).toBe(true);
    expect(done.ring).toBeCloseTo(PAINT_FX.sweepSpan, 10);
    for (let age = 0; age < PAINT_FX.sweepSeconds; age += 0.01) {
      const look = paintLook(age);
      expect(look.lower).toBe(1 - look.ring <= DOLL_CUT);
    }
    expect(paintLook(1e6).glint).toBe(0);
    expect(paintLook(PAINT_FX.sweepSeconds * 0.5).glint).toBeCloseTo(PAINT_FX.glintStrength, 5);
  });

  it('le rayon de la silhouette suit le profil de la poupée', () => {
    expect(profileRadius(DOLL_PROFILE, 0.3)).toBeCloseTo(0.38, 10);
    expect(profileRadius(DOLL_PROFILE, 1)).toBe(0);
    const mid = profileRadius(DOLL_PROFILE, 0.4);
    expect(mid).toBeLessThan(0.38);
    expect(mid).toBeGreaterThan(0.33);
  });

  it('vide d’une chaîne peinte : l’événement emptyLand le dit, sinon non', () => {
    const find = (painted: boolean) =>
      play(opening(empty, 3, painted), openingTimeline('empty').total).find(
        (s) => s.event.type === 'emptyLand',
      )?.event;
    const painted = find(true);
    const plain = find(false);
    expect(painted?.type === 'emptyLand' && painted.painted).toBe(true);
    expect(plain?.type === 'emptyLand' && plain.painted).toBe(false);
  });
});
