import { describe, expect, it } from 'vitest';
import { BONUS_BALLS_MAX, TICKS_PER_SECOND } from '../src/data/balance.ts';
import { MATERIALS } from '../src/data/materials.ts';
import type { PieceId } from '../src/data/pieces.ts';
import { createInitialState, type Floor, type GameState } from '../src/core/state.ts';
import { tripSegments } from '../src/core/motion.ts';
import {
  bonusInPlay,
  createSim,
  dropBall,
  invalidateRoutes,
  tick,
  type SimBall,
  type SimState,
} from '../src/core/tick.ts';

function floor(pieces: [PieceId, number, number][]): Floor {
  return { size: 3, pieces: pieces.map(([pieceId, x, y]) => ({ pieceId, x, y, rotation: 0 })) };
}

function state(floors: Floor[], balls: number): GameState {
  return { ...createInitialState(), floors, balls, liftLevel: 1 };
}

const railRingRail = (): Floor =>
  floor([
    ['rail', 1, 2],
    ['anneau', 1, 1],
    ['rail', 1, 0],
  ]);

function run(s: GameState, sim: SimState, seconds: number): void {
  for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) tick(s, sim);
}

describe('dropBall (clic = lâcher une bille)', () => {
  it('une bille bonus fait un seul trajet, est encaissée puis retirée sans passer par l’ascenseur', () => {
    const s = state([railRingRail()], 0);
    const sim = createSim(s);
    expect(dropBall(sim)).toBe(true);
    expect(bonusInPlay(sim)).toBe(1);
    run(s, sim, 120);
    expect(sim.events.cashed).toBe(1);
    // Valeur d'une bille de bronze (0,4) multipliée par l'anneau (1,5).
    expect(s.coins.toNumber()).toBe(
      createInitialState().coins.toNumber() + 1.5 * MATERIALS.bronze.value,
    );
    expect(sim.balls.length + sim.liftQueue.length).toBe(0);
  });

  it(`refusé au-delà de ${BONUS_BALLS_MAX} billes bonus en jeu, de nouveau permis après encaissement`, () => {
    const s = state([railRingRail()], 0);
    const sim = createSim(s);
    for (let i = 0; i < BONUS_BALLS_MAX; i++) expect(dropBall(sim)).toBe(true);
    expect(dropBall(sim)).toBe(false);
    run(s, sim, 120);
    expect(bonusInPlay(sim)).toBe(0);
    expect(dropBall(sim)).toBe(true);
  });

  it('ne change pas le nombre de billes owned', () => {
    const s = state([railRingRail()], 3);
    const sim = createSim(s);
    dropBall(sim);
    run(s, sim, 60);
    const owned = [...sim.balls, ...sim.liftQueue].filter((b) => b.owned).length;
    expect(owned).toBe(3);
  });

  it('compteurs : un passage dans l’anneau, un atterrissage, un encaissement par trajet', () => {
    const s = state([railRingRail()], 0);
    const sim = createSim(s);
    dropBall(sim);
    run(s, sim, 120);
    expect(sim.events).toMatchObject({ cashed: 1, hits: 1, landings: 1 });
  });
});

const splitterRing = (): Floor =>
  floor([
    ['diviseur', 1, 2],
    ['anneau', 1, 1],
    ['rail', 1, 0],
  ]);

/** Avance jusqu'à ce que la condition soit vraie (au plus 120 s) ; renvoie vrai si elle l'est. */
function runUntil(s: GameState, sim: SimState, done: () => boolean): boolean {
  for (let i = 0; i < 120 * TICKS_PER_SECOND; i++) {
    tick(s, sim);
    if (done()) return true;
  }
  return false;
}

describe('copies du diviseur et bille bonus', () => {
  it('les copies d’une bille bonus sont bonus : encaissées puis retirées, jamais dans l’ascenseur', () => {
    const s = state([splitterRing()], 0);
    const sim = createSim(s);
    dropBall(sim);
    expect(runUntil(s, sim, () => sim.balls.length >= 2)).toBe(true);
    expect(sim.balls.every((b) => b.bonus)).toBe(true);
    // La bille lâchée n'est pas owned : elle et sa copie le sont pareillement.
    expect(sim.balls.every((b) => !b.owned)).toBe(true);
    run(s, sim, 120);
    expect(sim.events.cashed).toBe(2);
    expect(sim.balls.length + sim.liftQueue.length).toBe(0);
  });

  it('les copies d’une bille normale ne sont pas bonus', () => {
    const s = state([splitterRing()], 1);
    const sim = createSim(s);
    expect(runUntil(s, sim, () => sim.balls.length >= 2)).toBe(true);
    expect(sim.balls.some((b) => b.bonus)).toBe(false);
    expect(sim.balls.filter((b) => !b.owned).length).toBe(1);
  });
});

describe('circuit raccourci (ensureTrip)', () => {
  /** Deux étages puis un seul : une bille au-delà de la fin du nouveau trajet est hors trajet. */
  function shortened(ball: Partial<SimBall>): { s: GameState; sim: SimState } {
    const s = state([railRingRail(), railRingRail()], 0);
    const sim = createSim(s);
    const long = tripSegments(s.floors).length;
    const short = tripSegments([railRingRail()]).length;
    expect(long).toBeGreaterThan(short);
    sim.balls.push({
      distance: short + 1,
      nextCell: short + 1,
      value: createInitialState().coins,
      owned: false,
      bonus: false,
      lane: 0,
      ...ball,
    });
    s.floors = [railRingRail()];
    invalidateRoutes(sim);
    return { s, sim };
  }

  it('une bille bonus hors du nouveau trajet est retirée, pas mise dans la file', () => {
    const { s, sim } = shortened({ bonus: true });
    tick(s, sim);
    expect(sim.balls.length).toBe(0);
    expect(sim.liftQueue.length).toBe(0);
  });

  it('une bille normale hors du nouveau trajet va dans la file de l’ascenseur', () => {
    const { s, sim } = shortened({ bonus: false, owned: true });
    s.balls = 1; // sinon syncOwned retire la bille owned en trop
    tick(s, sim);
    expect(sim.balls.length).toBe(0);
    expect(sim.liftQueue.length).toBe(1);
  });
});

describe('événement landing', () => {
  it('un atterrissage par chute : trois billes bonus sur un étage = 3', () => {
    const s = state([railRingRail()], 0);
    const sim = createSim(s);
    for (let i = 0; i < 3; i++) dropBall(sim);
    run(s, sim, 120);
    expect(sim.events.landings).toBe(3);
  });

  it('deux étages : un atterrissage par étage et par bille', () => {
    const s = state([railRingRail(), railRingRail()], 0);
    const sim = createSim(s);
    dropBall(sim);
    dropBall(sim);
    run(s, sim, 240);
    expect(sim.events.cashed).toBe(2);
    expect(sim.events.landings).toBe(4);
  });

  it('aucune bille lâchée : aucun atterrissage', () => {
    const s = state([railRingRail()], 0);
    const sim = createSim(s);
    run(s, sim, 10);
    expect(sim.events).toMatchObject({ cashed: 0, hits: 0, landings: 0 });
  });

  it('chute vers une pièce à effet : compté comme passage (hit), pas comme atterrissage', () => {
    const s = state([splitterRing()], 0);
    const sim = createSim(s);
    dropBall(sim);
    run(s, sim, 120);
    expect(sim.events.landings).toBe(0);
    expect(sim.events.hits).toBeGreaterThan(0);
  });
});
