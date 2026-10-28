// Étape 17 : données que le rendu affiche (revenu par étage, valeur encaissée, passages par case, voie des copies).
import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../src/data/balance.ts';
import type { PieceId } from '../src/data/pieces.ts';
import { incomeByFloor, incomePerSecond } from '../src/core/economy.ts';
import { createInitialState, type Floor, type GameState } from '../src/core/state.ts';
import { createSim, dropBall, invalidateRoutes, tick } from '../src/core/tick.ts';

function floor(pieces: [PieceId, number, number][]): Floor {
  return { size: 3, pieces: pieces.map(([pieceId, x, y]) => ({ pieceId, x, y, rotation: 0 })) };
}
function state(floors: Floor[], balls: number, liftLevel: number): GameState {
  return { ...createInitialState(), floors, balls, liftLevel };
}
const railRingRail = (): Floor =>
  floor([
    ['rail', 1, 2],
    ['anneau', 1, 1],
    ['rail', 1, 0],
  ]);
const splitterRing = (): Floor =>
  floor([
    ['diviseur', 1, 2],
    ['anneau', 1, 1],
    ['rail', 1, 0],
  ]);
const threeRails = (): Floor =>
  floor([
    ['rail', 1, 2],
    ['rail', 1, 1],
    ['rail', 1, 0],
  ]);

describe('revenu par étage', () => {
  const cases: [string, GameState][] = [
    ['un anneau', state([railRingRail()], 10, 5)],
    ['diviseur puis anneau, 2 étages', state([splitterRing(), railRingRail()], 20, 5)],
    ['anneau saturé', state([railRingRail()], 200, 5)],
    [
      'étage cassé au milieu',
      state([railRingRail(), floor([['anneau', 1, 2]]), threeRails()], 10, 3),
    ],
    ['état initial', createInitialState()],
  ];
  for (const [name, s] of cases) {
    it(`somme des étages + base = revenu total (${name})`, () => {
      const { floors, base } = incomeByFloor(s);
      expect(floors.length).toBe(s.floors.length);
      const sum = floors.reduce((a, b) => a.add(b), base);
      const total = incomePerSecond(s);
      expect(Math.abs(sum.sub(total).toNumber())).toBeLessThan(
        1e-9 * Math.max(1, total.toNumber()),
      );
    });
  }

  it("l'étage avec l'anneau gagne, les étages sans effet et l'étage cassé valent 0", () => {
    const s = state([threeRails(), railRingRail(), floor([['anneau', 1, 2]])], 10, 5);
    const { floors } = incomeByFloor(s);
    expect(floors[0]?.toNumber()).toBe(0);
    expect(floors[1]?.gt(0)).toBe(true);
    expect(floors[2]?.toNumber()).toBe(0);
  });

  it('le diviseur seul apporte +20 % de la base (2 billes × 0,6)', () => {
    const s = state(
      [
        floor([
          ['diviseur', 1, 2],
          ['rail', 1, 1],
          ['rail', 1, 0],
        ]),
      ],
      10,
      5,
    );
    const { floors, base } = incomeByFloor(s);
    expect(Math.abs((floors[0]?.div(base).toNumber() ?? 0) - 0.2)).toBeLessThan(1e-9);
  });
});

describe('événements pour le rendu', () => {
  function run(s: GameState, sim: ReturnType<typeof createSim>, seconds: number): void {
    for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) tick(s, sim);
  }

  it("cashedValue suit exactement l'argent encaissé", () => {
    const s = state([splitterRing()], 5, 5);
    const sim = createSim(s);
    run(s, sim, 20);
    expect(sim.events.cashed).toBeGreaterThan(0);
    expect(s.coins.sub(createInitialState().coins).eq(sim.events.cashedValue)).toBe(true);
  });

  it('cellHits compte les passages par case et somme à events.hits', () => {
    const s = state([splitterRing()], 5, 5);
    const sim = createSim(s);
    run(s, sim, 20);
    const sum = sim.events.cellHits.reduce((a, b) => a + b, 0);
    expect(sum).toBe(sim.events.hits);
    expect(sim.events.cellHits.length).toBe(sim.trip?.cells.length);
    expect(sim.events.cellHits.filter((n) => n > 0).length).toBe(2);
  });

  it('cellHits repart de zéro quand le trajet est recompilé', () => {
    const s = state([splitterRing()], 5, 5);
    const sim = createSim(s);
    run(s, sim, 20);
    const sumBefore = sim.events.cellHits.reduce((a, b) => a + b, 0);
    expect(sumBefore).toBeGreaterThan(0);
    const hitsBefore = sim.events.hits;
    invalidateRoutes(sim);
    tick(s, sim);
    const sum = sim.events.cellHits.reduce((a, b) => a + b, 0);
    expect(sum).toBe(sim.events.hits - hitsBefore);
    expect(sum).toBeLessThan(sumBefore);
  });

  it("après un diviseur, l'origine a la voie -1 et la copie +1", () => {
    const s = state([splitterRing()], 1, 5);
    const sim = createSim(s);
    run(s, sim, 3);
    const lanes = sim.balls.map((b) => b.lane).sort();
    expect(lanes).toContain(-1);
    expect(lanes).toContain(1);
  });

  it('une bille séparée par un diviseur retrouve la voie 0 en repartant du distributeur', () => {
    const s = state([splitterRing()], 1, 5);
    const sim = createSim(s);
    run(s, sim, 3);
    const origin = sim.balls.find((b) => b.owned && b.lane === -1);
    expect(origin).toBeDefined();
    if (origin === undefined) return;
    let reset = false;
    for (let i = 0; i < 60 * TICKS_PER_SECOND && !reset; i++) {
      const before = origin.distance;
      tick(s, sim);
      if (origin.distance < before) {
        reset = true;
        expect(origin.lane).toBe(0);
      }
    }
    expect(reset).toBe(true);
  });

  it('une bille lâchée sans diviseur garde la voie 0', () => {
    const s = state([threeRails()], 1, 5);
    const sim = createSim(s);
    expect(dropBall(sim)).toBe(true);
    run(s, sim, 1);
    expect(sim.balls.every((b) => b.lane === 0)).toBe(true);
  });
});
