import { describe, expect, it } from 'vitest';
import {
  COSTS,
  GRID_MAX_SIZE,
  GRID_START_SIZE,
  RING_CAPACITY_BALLS_PER_SECOND,
  RING_CAPACITY_PER_LEVEL,
} from '../src/data/balance.ts';
import { MATERIALS } from '../src/data/materials.ts';
import { incomePerSecond, throughput } from '../src/core/economy.ts';
import { num } from '../src/core/numbers.ts';
import { compileFloor } from '../src/core/route.ts';
import { buy, canBuy, previewPurchase, purchaseCost, type Purchase } from '../src/core/shop.ts';
import { createInitialState, type Floor, type GameState } from '../src/core/state.ts';
import { createSim, tick } from '../src/core/tick.ts';

const rails = (): Floor => ({
  size: 3,
  pieces: [2, 1, 0].map((y) => ({ pieceId: 'rail' as const, x: 1, y, rotation: 0 as const })),
});

const withRing = (): Floor => ({
  size: 3,
  pieces: [
    { pieceId: 'rail', x: 1, y: 2, rotation: 0 },
    { pieceId: 'anneau', x: 1, y: 1, rotation: 0 },
    { pieceId: 'rail', x: 1, y: 0, rotation: 0 },
  ],
});

function rich(coins: number = 1e9): GameState {
  return { ...createInitialState(), coins: num(coins), floors: [rails()] };
}

/** Valeur d'une bille de bronze, tirée de src/data/. */
const B = MATERIALS.bronze.value;

describe('achats', () => {
  it.each<[Purchase, (s: GameState) => number]>([
    [{ kind: 'ball' }, (s) => s.balls],
    [{ kind: 'lift' }, (s) => s.liftLevel],
    [{ kind: 'ring' }, (s) => s.ringLevel],
    [{ kind: 'floor' }, (s) => s.floors.length],
  ])('%o : coût déduit, +1', (p, count) => {
    const s = rich();
    const before = count(s);
    const cost = purchaseCost(s, p);
    expect(buy(s, p)).toBe('ok');
    expect(count(s)).toBe(before + 1);
    expect(s.coins.eq(num(1e9).sub(cost))).toBe(true);
    expect(purchaseCost(s, p).gt(cost)).toBe(true);
  });

  it('trop cher : refusé, rien ne change ; argent = coût exact : accepté', () => {
    const s = rich(0);
    const cost = purchaseCost(s, { kind: 'ball' });
    s.coins = cost.sub(1e-9);
    expect(buy(s, { kind: 'ball' })).toBe('tooPoor');
    expect(s.balls).toBe(createInitialState().balls);
    s.coins = cost;
    expect(canBuy(s, { kind: 'ball' })).toBe('ok');
    expect(buy(s, { kind: 'ball' })).toBe('ok');
    expect(s.coins.eq(0)).toBe(true);
  });

  it('nouvel étage : vide, taille de départ, ajouté sous la tour ; coût newFloor', () => {
    const s = rich();
    expect(purchaseCost(s, { kind: 'floor' }).eq(COSTS.newFloor.base)).toBe(true);
    buy(s, { kind: 'floor' });
    expect(s.floors[0]).toEqual(rails());
    expect(s.floors[1]).toEqual({ size: GRID_START_SIZE, pieces: [] });
    expect(purchaseCost(s, { kind: 'floor' }).eq(COSTS.newFloor.base * COSTS.newFloor.growth)).toBe(
      true,
    );
  });

  it('agrandir 3 → 4 : pièces décalées vers la colonne du milieu, circuit à reprolonger', () => {
    const s = rich();
    expect(compileFloor(s.floors[0] as Floor).complete).toBe(true);
    expect(buy(s, { kind: 'grid', floor: 0 })).toBe('ok');
    const f = s.floors[0] as Floor;
    expect(f.size).toBe(4);
    expect(f.pieces.map((p) => [p.x, p.y])).toEqual([
      [2, 2],
      [2, 1],
      [2, 0],
    ]);
    expect(compileFloor(f).complete).toBe(false);
    f.pieces.push({ pieceId: 'rail', x: 2, y: 3, rotation: 0 });
    expect(compileFloor(f).complete).toBe(true);
  });

  it('agrandir 4 → 5 : pas de décalage en x', () => {
    const s = rich();
    s.floors = [{ size: 4, pieces: [{ pieceId: 'rail', x: 2, y: 0, rotation: 0 }] }];
    buy(s, { kind: 'grid', floor: 0 });
    expect(s.floors[0]?.pieces[0]).toMatchObject({ x: 2, y: 0 });
  });

  it('agrandir : compteur commun à tous les étages, plafond GRID_MAX_SIZE, étage inconnu', () => {
    const s = rich();
    s.floors.push({ size: GRID_START_SIZE, pieces: [] });
    buy(s, { kind: 'grid', floor: 0 });
    expect(
      purchaseCost(s, { kind: 'grid', floor: 1 }).eq(
        COSTS.gridExpand.base * COSTS.gridExpand.growth,
      ),
    ).toBe(true);
    s.floors[1] = { size: GRID_MAX_SIZE, pieces: [] };
    expect(canBuy(s, { kind: 'grid', floor: 1 })).toBe('maxed');
    expect(buy(s, { kind: 'grid', floor: 1 })).toBe('maxed');
    expect(canBuy(s, { kind: 'grid', floor: 5 })).toBe('noFloor');
  });

  it('capacité de l’anneau : +RING_CAPACITY_PER_LEVEL billes/s, economy et tick d’accord', () => {
    const s = rich();
    s.floors = [withRing()];
    s.balls = 400;
    s.liftLevel = 50;
    const t0 = throughput(s);
    expect(t0.limit).toBe('capacity');
    // Le débit ne change pas (le surplus déborde) ; le revenu gagne le bonus sur RING_CAPACITY_PER_LEVEL
    // billes/s de plus.
    const flow = t0.ballsPerSecond;
    expect(flow).toBeGreaterThan(RING_CAPACITY_BALLS_PER_SECOND + RING_CAPACITY_PER_LEVEL);
    const bonus = 0.5; // anneau ×1,5 : gain par bille qui passe avec bonus
    const income0 = incomePerSecond(s).toNumber();
    expect(income0).toBeCloseTo(B * (flow + bonus * RING_CAPACITY_BALLS_PER_SECOND), 6);
    buy(s, { kind: 'ring' });
    const t1 = throughput(s);
    expect(t1.limit).toBe('capacity');
    expect(t1.ballsPerSecond).toBeCloseTo(flow);
    expect(incomePerSecond(s).toNumber()).toBeCloseTo(
      B * (flow + bonus * (RING_CAPACITY_BALLS_PER_SECOND + RING_CAPACITY_PER_LEVEL)),
      6,
    );

    // tick : revenu mesuré sur 30 s après 30 s de mise en route, à ± 5 % de la formule.
    s.coins = num(0);
    const sim = createSim(s);
    for (let i = 0; i < 600; i++) tick(s, sim);
    const start = s.coins;
    for (let i = 0; i < 600; i++) tick(s, sim);
    const measured = s.coins.sub(start).toNumber() / 30;
    const expected = incomePerSecond(s).toNumber();
    expect(Math.abs(measured - expected) / expected).toBeLessThan(0.05);
  });
});

describe('aperçu d’achat', () => {
  it('ne modifie pas l’état', () => {
    const s = rich();
    const copy = JSON.stringify({ ...s, coins: s.coins.toString() });
    for (const p of [
      { kind: 'ball' },
      { kind: 'lift' },
      { kind: 'floor' },
      { kind: 'grid', floor: 0 },
      { kind: 'ring' },
    ] as Purchase[]) {
      previewPurchase(s, p);
    }
    expect(JSON.stringify({ ...s, coins: s.coins.toString() })).toBe(copy);
  });

  it('bille : revenu en hausse ; nouvel étage vide : revenu en baisse', () => {
    const s = rich();
    const ball = previewPurchase(s, { kind: 'ball' });
    expect(ball.incomeAfter.gt(ball.incomeBefore)).toBe(true);
    const floor = previewPurchase(s, { kind: 'floor' });
    expect(floor.result).toBe('ok');
    expect(floor.incomeAfter.lt(floor.incomeBefore)).toBe(true);
    expect(floor.incomeBefore.eq(incomePerSecond(s))).toBe(true);
  });

  it('trop cher : effet quand même calculé ; plafond : revenu inchangé', () => {
    const s = rich(0);
    const ball = previewPurchase(s, { kind: 'ball' });
    expect(ball.result).toBe('tooPoor');
    expect(ball.incomeAfter.gt(ball.incomeBefore)).toBe(true);
    s.floors[0] = { ...rails(), size: GRID_MAX_SIZE };
    const grid = previewPurchase(s, { kind: 'grid', floor: 0 });
    expect(grid.result).toBe('maxed');
    expect(grid.incomeAfter.eq(grid.incomeBefore)).toBe(true);
  });
});
