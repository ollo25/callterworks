import { describe, expect, it } from 'vitest';
import { BELL_BONUS, SCORE, TIMING } from '../src/data/balance.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';
import { compileMachine, runPassage } from '../src/core/machine.ts';
import { lengthFactor, passageOf, passageScore } from '../src/core/economy.ts';
import { createSim, tick } from '../src/core/tick.ts';
import { column3, floor, sixFloor, stateOf } from './helpers.ts';

const M = MECHANISMS;

describe('machine des six mécanismes', () => {
  it('se propage du déclencheur à la lampe, à la durée exacte', () => {
    const r = runPassage(compileMachine([sixFloor()]));
    expect(r.reached).toBe(true);
    expect(r.length).toBe(9);
    expect(r.kinds).toBe(6);
    const sum =
      M.domino.durationTicks +
      4 * M.levier.durationTicks +
      M.seau.durationTicks +
      M.ballon.durationTicks +
      M.cloche.durationTicks +
      M.rampe.durationTicks;
    expect(r.taskTick).toBe(TIMING.triggerTicks + sum + TIMING.taskFallTicks);
    expect(r.scoreFactors).toEqual([1 + BELL_BONUS]);
  });

  it('tick : au moins 3 passages comptés, chacun payé, avec réarmement automatique', () => {
    const s = stateOf([sixFloor()]);
    const sim = createSim();
    const result = passageOf(s);
    const cycle = result.taskTick! + TIMING.rearmTicks;
    for (let i = 0; i < 3 * cycle; i++) tick(s, sim);
    expect(sim.events.completed).toBe(3);
    expect(s.coins.toNumber()).toBeCloseTo(3 * passageScore(s, result).toNumber());
    // Chaque passage redéclenche les 9 mécanismes.
    expect(sim.events.fired.length).toBe(27);
  });
});

describe('cloche (amplificateur)', () => {
  it('chaque cloche déclenchée multiplie le score par (1 + BELL_BONUS)', () => {
    const plain = stateOf([floor(3, column3())]);
    const one = stateOf([
      floor(3, [
        ['domino', 1, 2],
        ['domino', 1, 1],
        ['cloche', 1, 0],
      ]),
    ]);
    const two = stateOf([
      floor(3, [
        ['domino', 1, 2],
        ['cloche', 1, 1],
        ['cloche', 1, 0],
      ]),
    ]);
    // Longueur 3 dans les trois cas ; la variété ajoute varietyBonus quand un 2e type apparaît.
    const base = SCORE.baseScore * lengthFactor(3).toNumber();
    const score = (s: typeof plain) => passageScore(s, passageOf(s)).toNumber();
    expect(score(plain)).toBeCloseTo(base);
    expect(score(one)).toBeCloseTo(base * (1 + SCORE.varietyBonus) * (1 + BELL_BONUS));
    expect(score(two)).toBeCloseTo(base * (1 + SCORE.varietyBonus) * (1 + BELL_BONUS) ** 2);
  });

  it('seule la cloche a un scoreMultiplier ; le champ est dans les données', () => {
    for (const m of Object.values(M)) {
      expect(m.scoreMultiplier).toBe(m.id === 'cloche' ? 1 + BELL_BONUS : 1);
    }
  });

  it('une cloche non atteinte ne compte pas', () => {
    const s = stateOf([
      floor(3, [
        ['domino', 1, 2],
        ['cloche', 0, 0],
      ]),
    ]);
    expect(passageOf(s).scoreFactors).toEqual([]);
  });
});

describe('levier en miroir', () => {
  it('sans miroir il tourne à l’est, en miroir à l’ouest', () => {
    const fires = (mirror: boolean) => {
      const f = floor(3, [
        ['domino', 1, 2],
        ['levier', 1, 1, 0, mirror],
        ['domino', 2, 1, 1],
        ['domino', 0, 1, 3],
      ]);
      return runPassage(compileMachine([f])).fires.map((x) => x.node);
    };
    // nœuds : 0 domino (1,2), 1 levier, 2 domino (2,1) à l’est, 3 domino (0,1) à l’ouest.
    expect(fires(false)).toEqual([0, 1, 2]);
    expect(fires(true)).toEqual([0, 1, 3]);
  });
});

describe('coûts provisoires', () => {
  it('croissants : domino < rampe < levier < ballon < seau < cloche', () => {
    const c = [M.domino, M.rampe, M.levier, M.ballon, M.seau, M.cloche].map((m) => m.baseCost);
    expect(c).toEqual([...c].sort((a, b) => a - b));
    expect(new Set(c).size).toBe(c.length);
  });

  it('les six sont posables ; fourche et porte ET non', () => {
    const available = Object.values(M)
      .filter((m) => m.available)
      .map((m) => m.id);
    expect(available).toEqual(['domino', 'rampe', 'levier', 'seau', 'ballon', 'cloche']);
  });
});
