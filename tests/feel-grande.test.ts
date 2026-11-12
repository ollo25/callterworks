import { describe, expect, it } from 'vitest';
import { type Content, type Doll } from '../src/core/doll.ts';
import { createGame, openingTimeline, step, type Game, type Slot } from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { COINS_IMPACT, GRANDE_FEEL, TREASURE_IMPACT, TRAP_IMPACT } from '../src/data/feel.ts';
import { UI_SIZES } from '../src/data/ui.ts';
import { createFeelEvents, type FeelEvent } from '../src/render/feelEvents.ts';
import { amountFontPx, grandeGrade, grandeRevealPreset, impactFor } from '../src/render/grade.ts';
import {
  buyHop,
  grandeArrivePose,
  grandeLandSquash,
  hitstopTicks,
  openingPose,
  trophyPose,
} from '../src/render/openingFx.ts';

const K = 96;
const coins = (amount: number): Content => ({ kind: 'coins', amount: num(amount) });
const treasure: Content = { kind: 'treasure', amount: num(12000) };
const doll = (note: number): Content => ({
  kind: 'doll',
  doll: { layer: 2, note, content: { kind: 'empty' } },
});

/** Partie dont le socle ouvre une Grande (échelle 96) avec ce contenu. */
function openingGrande(content: Content): Game {
  const game = createGame(1);
  const outer: Doll = { layer: 1, note: 3, content };
  const slot: Slot = { index: -1, doll: outer, scale: num(K), outerPrice: num(2500) };
  game.grande.bought = 1;
  game.phase = {
    kind: 'opening',
    slot,
    x: 0,
    z: 0,
    elapsed: 0,
    duration: openingTimeline(content.kind).total,
    rushed: false,
    painted: false,
  };
  return game;
}

function play(game: Game, ticks: number): FeelEvent[] {
  const detector = createFeelEvents();
  const seen: FeelEvent[] = [];
  for (let i = 0; i <= ticks; i++) {
    for (const event of detector.update(game, 0)) seen.push(event);
    step(game);
  }
  return seen;
}

describe('la Grande : graduation', () => {
  it('l’impact de la Grande dépasse les pièces ordinaires mais reste sous le trésor', () => {
    expect(GRANDE_FEEL.impact.shake).toBeGreaterThan(COINS_IMPACT.high.shake);
    expect(GRANDE_FEEL.impact.shake).toBeLessThan(TREASURE_IMPACT.shake);
    expect(GRANDE_FEEL.impact.flash).toBeLessThan(TREASURE_IMPACT.flash);
    expect(GRANDE_FEEL.reveal.high.shake).toBeLessThan(TREASURE_IMPACT.shake);
    expect(GRANDE_FEEL.reveal.high.flash).toBeLessThan(TREASURE_IMPACT.flash);
    expect(GRANDE_FEEL.reveal.high.particles).toBeLessThan(TREASURE_IMPACT.particles);
  });

  it('seul le trésor de la Grande dépasse le trésor ordinaire', () => {
    const preset = grandeRevealPreset(treasure, K);
    expect(preset.shake).toBeGreaterThan(TREASURE_IMPACT.shake);
    expect(preset.numberScale).toBeGreaterThan(TREASURE_IMPACT.numberScale);
    expect(preset.counterKick).toBeGreaterThan(TREASURE_IMPACT.counterKick);
  });

  it('la révélation croît avec la valeur : pièces petites < pièces grosses < trésor', () => {
    const small = grandeRevealPreset(coins(4 * K), K);
    const big = grandeRevealPreset(coins(200 * K), K);
    const top = grandeRevealPreset(treasure, K);
    expect(small.shake).toBeLessThan(big.shake);
    expect(big.shake).toBeLessThan(top.shake);
    expect(small.numberScale).toBeLessThan(big.numberScale);
    expect(big.numberScale).toBeLessThan(top.numberScale);
  });

  it('une poupée révélée est graduée par sa note, et le piège et le vide gardent leur réglage', () => {
    expect(grandeGrade(doll(1), K)).toBeLessThan(grandeGrade(doll(5), K));
    expect(grandeRevealPreset(doll(5), K).shake).toBeGreaterThan(impactFor(doll(5)).shake);
    const trap: Content = { kind: 'trap', amount: num(100) };
    expect(grandeRevealPreset(trap, K)).toBe(TRAP_IMPACT);
  });

  it('le « +N » de la Grande est plus gros que celui d’une poupée normale de même rang, sous le trésor ordinaire', () => {
    const normalLow = amountFontPx(coins(4));
    const grandeLow = amountFontPx(coins(4 * K), K);
    expect(grandeLow).toBeGreaterThan(normalLow);
    const grandeHigh = amountFontPx(coins(200 * K), K);
    expect(grandeHigh).toBeLessThan(amountFontPx(treasure));
    expect(amountFontPx(treasure, K)).toBeGreaterThan(amountFontPx(treasure));
    expect(amountFontPx(treasure, K)).toBe(
      Math.round(UI_SIZES.floatFont * GRANDE_FEEL.treasure.numberScale),
    );
  });
});

describe('la Grande : anticipation et pause d’impact', () => {
  const tl = openingTimeline('coins');

  it('l’anticipation est plus ample et plus lourde, sans changer la durée', () => {
    const t = tl.shake - 1;
    const normal = openingPose(coins(10), 1, t, tl, false);
    const heavy = openingPose(coins(10), 1, t, tl, true);
    expect(1 - heavy.scaleY).toBeGreaterThan(1 - normal.scaleY);
    // Le roulis est le même jusqu'au tick du relâchement : la durée de la chronologie n'a pas bougé.
    expect(openingTimeline('coins')).toEqual(tl);
  });

  it('la pause d’impact de la Grande est la même pour tous les contenus et laisse un tick à la séparation', () => {
    const kinds: Content[] = [coins(500), treasure, doll(3), { kind: 'empty' }];
    const holds = kinds.map((c) => hitstopTicks(c, openingTimeline(c.kind), true));
    expect(new Set(holds).size).toBe(1);
    expect(holds[0]).toBeGreaterThan(hitstopTicks(treasure, openingTimeline('treasure'), false));
    for (const kind of kinds) {
      expect(hitstopTicks(kind, openingTimeline(kind.kind), true)).toBeLessThanOrEqual(
        openingTimeline(kind.kind).split - 1,
      );
    }
  });
});

describe('la Grande : événements', () => {
  it('l’ouverture annonce `grande` et l’échelle k à la révélation et à l’arrivée des pièces', () => {
    const game = openingGrande(coins(600));
    const seen = play(game, openingTimeline('coins').total + 2);
    const start = seen.find((e) => e.type === 'openStart');
    const impact = seen.find((e) => e.type === 'impact');
    const reveal = seen.find((e) => e.type === 'reveal');
    const arrived = seen.find((e) => e.type === 'coinsArrived');
    expect(start && start.type === 'openStart' && start.grande).toBe(true);
    expect(impact && impact.type === 'impact' && impact.grande).toBe(true);
    expect(reveal && reveal.type === 'reveal' && reveal.k).toBe(K);
    expect(arrived && arrived.type === 'coinsArrived' && arrived.k).toBe(K);
    // L'intensité envoyée au son reste celle de l'échelle ordinaire (écrêtée) : le son n'est pas touché.
    expect(reveal && reveal.type === 'reveal' && reveal.intensity).toBe(1);
  });

  it('une poupée normale a k = 1', () => {
    const game = createGame(1);
    const content = coins(6);
    game.phase = {
      kind: 'opening',
      slot: { index: 0, doll: { layer: 1, note: 3, content } },
      x: 0,
      z: 0,
      elapsed: 0,
      duration: openingTimeline('coins').total,
      rushed: false,
      painted: false,
    };
    const reveal = play(game, 30).find((e) => e.type === 'reveal');
    expect(reveal && reveal.type === 'reveal' && reveal.k).toBe(1);
  });

  it('`grandeTrophy` est annoncé une fois, à la fin de la chaîne de la Grande, avec le numéro du trophée', () => {
    const game = openingGrande(coins(600));
    const seen = play(game, openingTimeline('coins').total + 10);
    const trophies = seen.filter((e) => e.type === 'grandeTrophy');
    expect(trophies).toHaveLength(1);
    expect(trophies[0]).toEqual({ type: 'grandeTrophy', index: 0 });
  });

  it('`grandeLand` est annoncé une fois, à la fin du glissement de la Grande', () => {
    const game = createGame(1);
    const outer: Doll = { layer: 1, note: 3, content: coins(600) };
    const slot: Slot = { index: -1, doll: outer, scale: num(K), outerPrice: num(2500) };
    game.grande.bought = 1;
    game.belt.unshift({ slot, duration: 0, ticks: 0, waited: true, glide: 12, glideTotal: 12 });
    const detector = createFeelEvents();
    const lands: number[] = [];
    for (let i = 0; i < 20; i++) {
      for (const event of detector.update(game, 0)) if (event.type === 'grandeLand') lands.push(i);
      step(game);
    }
    expect(lands).toHaveLength(1);
    expect(lands[0]).toBeGreaterThanOrEqual(11);
  });
});

describe('la Grande : poses pures', () => {
  it('le glissement va du socle de la Grande au socle de jeu, lentement au départ', () => {
    expect(grandeArrivePose(0).travel).toBe(0);
    expect(grandeArrivePose(1).travel).toBe(1);
    expect(grandeArrivePose(0.25).travel).toBeLessThan(0.25);
    expect(grandeArrivePose(0).arc).toBe(0);
    expect(grandeArrivePose(1).arc).toBe(0);
  });

  it('le saut d’achat et le tassement sont nuls hors de leur fenêtre, sans valeur invalide', () => {
    expect(buyHop(-1)).toBe(0);
    expect(buyHop(GRANDE_FEEL.buy.hopSeconds + 1)).toBe(0);
    expect(buyHop(GRANDE_FEEL.buy.hopSeconds / 2)).toBeCloseTo(GRANDE_FEEL.buy.hop, 6);
    expect(grandeLandSquash(Infinity)).toBe(0);
    expect(grandeLandSquash(-Infinity)).toBe(0);
    expect(grandeLandSquash(0)).toBeCloseTo(GRANDE_FEEL.arrive.landSquash, 6);
  });

  it('le trophée vole puis se tasse ; une ancienne date ne donne ni NaN ni tassement', () => {
    expect(trophyPose(0).flight).toBe(0);
    expect(trophyPose(GRANDE_FEEL.trophy.seconds).flight).toBe(1);
    const old = trophyPose(Infinity);
    expect(old.flight).toBe(1);
    expect(old.squash).toBe(0);
    expect(Number.isNaN(old.scale)).toBe(false);
    expect(trophyPose(GRANDE_FEEL.trophy.seconds + 0.01).squash).toBeGreaterThan(0);
  });
});
