// 2e main (« Deux mains ») dans la sensation, et plongée de la caméra (étape 8b).
import { describe, expect, it } from 'vitest';
import {
  createGame,
  openingTimeline,
  step,
  type Game,
  type Phase,
  type Slot,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { CAMERA_DIVE } from '../src/data/graphics.ts';
import { GUARD, SOCLE } from '../src/data/workbench.ts';
import { createFeelEvents, type FeelEvent } from '../src/render/feelEvents.ts';
import { diveScale } from '../src/render/cameraDive.ts';

const coinsSlot = (index: number): Slot => ({
  index,
  doll: { layer: 1, note: 3, content: { kind: 'coins', amount: num(10) } },
});

const opening = (slot: Slot): Phase => ({
  kind: 'opening',
  slot,
  x: 1,
  z: 1,
  elapsed: 0,
  duration: openingTimeline('coins').total,
  rushed: false,
  painted: false,
});

function play(game: Game, hand: 1 | 2, ticks: number): FeelEvent[] {
  const detector = createFeelEvents({ hand });
  const seen: FeelEvent[] = [];
  for (let i = 0; i <= ticks; i++) {
    seen.push(...detector.update(game, 0));
    step(game);
  }
  return seen;
}

describe('la 2e main dans la sensation', () => {
  const twoHands = (): Game => {
    const game = createGame(1, { owned: ['M1', 'M3'] });
    game.phase = opening(coinsSlot(1));
    game.phase2 = opening(coinsSlot(2));
    return game;
  };

  it('la main 2 annonce l ouverture de sa propre phase (début, impact, révélation, pièces)', () => {
    const seen = play(twoHands(), 2, openingTimeline('coins').total + 2);
    const types = new Set(seen.map((e) => e.type));
    for (const type of ['openStart', 'impact', 'reveal', 'coinHit', 'coinsArrived'] as const) {
      expect(types.has(type)).toBe(true);
    }
  });

  it('chaque main annonce son ouverture une fois, et une seule main ne voit pas l autre', () => {
    const game = twoHands();
    const first = play(game, 1, 4);
    expect(first.filter((e) => e.type === 'openStart')).toHaveLength(1);
    const alone = createGame(1, { owned: ['M3'] });
    alone.phase = { kind: 'idle' };
    alone.phase2 = opening(coinsSlot(3));
    expect(play(alone, 1, 4).filter((e) => e.type === 'openStart')).toHaveLength(0);
    const second = createGame(1, { owned: ['M3'] });
    second.phase2 = opening(coinsSlot(3));
    expect(play(second, 2, 4).filter((e) => e.type === 'openStart')).toHaveLength(1);
  });

  it('les événements de la partie (achats) ne sont annoncés que par la main 1', () => {
    const buy = (hand: 1 | 2): FeelEvent[] => {
      const game = createGame(1);
      const detector = createFeelEvents({ hand });
      detector.update(game, 0); // 1re image : le passé n'est pas annoncé
      game.purchased.push('R1');
      return [...detector.update(game, 0)];
    };
    expect(buy(1).map((e) => e.type)).toContain('purchase');
    expect(buy(2).map((e) => e.type)).not.toContain('purchase');
  });

  it('les pièces de la main 2 avancent avec leur propre calendrier', () => {
    const game = twoHands();
    const detector = createFeelEvents({ hand: 2 });
    let arrived = 0;
    for (let i = 0; i < openingTimeline('coins').total + 2; i++) {
      detector.update(game, 0);
      arrived = Math.max(arrived, detector.progress().arrived);
      step(game);
    }
    expect(arrived).toBeGreaterThan(0);
  });
});

describe('plongée de la caméra', () => {
  it('à la couche 1 la caméra ne bouge pas, quelle que soit la place', () => {
    expect(diveScale(1, SOCLE.x, SOCLE.z)).toBe(1);
    expect(diveScale(1, 2, 2)).toBe(1);
  });

  it('au socle, la plongée est celle de toujours : perLayer par couche', () => {
    for (let layer = 1; layer <= 5; layer++) {
      expect(diveScale(layer, SOCLE.x, SOCLE.z)).toBeCloseTo(
        CAMERA_DIVE.perLayer ** (layer - 1),
        10,
      );
    }
  });

  it('avec la vitrine (V1) la plongée est plus douce, et passe en douceur d un réglage à l autre', () => {
    const soft = CAMERA_DIVE.withVitrine.perLayer;
    expect(soft).toBeGreaterThan(CAMERA_DIVE.perLayer);
    expect(diveScale(1, SOCLE.x, SOCLE.z, 1)).toBe(1);
    for (let layer = 2; layer <= 5; layer++) {
      expect(diveScale(layer, SOCLE.x, SOCLE.z, 1)).toBeCloseTo(soft ** (layer - 1), 10);
      const without = diveScale(layer, SOCLE.x, SOCLE.z, 0);
      const half = diveScale(layer, SOCLE.x, SOCLE.z, 0.5);
      const full = diveScale(layer, SOCLE.x, SOCLE.z, 1);
      expect(half).toBeGreaterThan(without);
      expect(half).toBeLessThan(full);
    }
  });

  it('plus la poupée est loin du socle, moins la caméra plonge ; jamais plus qu au socle', () => {
    for (let layer = 2; layer <= 5; layer++) {
      const centre = diveScale(layer, SOCLE.x, SOCLE.z);
      const middle = diveScale(layer, SOCLE.x + 1, SOCLE.z);
      const far = diveScale(layer, SOCLE.x + CAMERA_DIVE.offCenterRadius, SOCLE.z);
      const beyond = diveScale(layer, SOCLE.x + 3 * CAMERA_DIVE.offCenterRadius, SOCLE.z);
      expect(middle).toBeGreaterThanOrEqual(centre);
      expect(far).toBeGreaterThanOrEqual(middle);
      expect(beyond).toBeCloseTo(far, 10); // au-delà du rayon, la réduction ne grandit plus
      expect(far).toBeLessThan(1); // on plonge toujours un peu
    }
  });

  it('la plongée avance avec la couche (jamais un recul), à toute place', () => {
    for (const [x, z] of [
      [SOCLE.x, SOCLE.z],
      [GUARD.slots[0].x, GUARD.slots[0].z],
      [GUARD.slots[1].x, GUARD.slots[1].z],
    ] as const) {
      let previous = 1;
      for (let layer = 1; layer <= 5; layer += 0.25) {
        const k = diveScale(layer, x, z);
        expect(k).toBeLessThanOrEqual(previous + 1e-12);
        previous = k;
      }
    }
  });
});
