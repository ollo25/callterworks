import { describe, expect, it } from 'vitest';
import { TIMING } from '../src/data/balance.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';
import { compileMachine, runPassage } from '../src/core/machine.ts';
import { column3, floor, forkAndFloor } from './helpers.ts';

const D = MECHANISMS.domino.durationTicks;
const run = (floors: ReturnType<typeof floor>[]) => runPassage(compileMachine(floors));

describe('propagation : chaîne simple', () => {
  const r = run([floor(3, column3())]);

  it('atteint la tâche à la durée exacte', () => {
    expect(r.reached).toBe(true);
    expect(r.taskTick).toBe(TIMING.triggerTicks + 3 * D + TIMING.taskFallTicks);
    expect(r.broken).toBeNull();
  });

  it('déclenche chaque mécanisme à début + durée du précédent', () => {
    expect(r.fires.map((f) => f.tick)).toEqual([
      TIMING.triggerTicks,
      TIMING.triggerTicks + D,
      TIMING.triggerTicks + 2 * D,
    ]);
    expect(r.length).toBe(3);
    expect(r.kinds).toBe(1);
    expect(r.comboTicks).toBe(0);
  });

  it('deux étages : ajoute la chute entre étages et la seconde chaîne', () => {
    const two = run([floor(3, column3()), floor(3, column3())]);
    expect(two.taskTick).toBe(
      TIMING.triggerTicks + 3 * D + TIMING.floorFallTicks + 3 * D + TIMING.taskFallTicks,
    );
    expect(two.length).toBe(6);
  });

  it('étages de tailles différentes : entrée et sortie restent alignées sur la colonne centrale', () => {
    const big = floor(5, [
      ['domino', 2, 4],
      ['domino', 2, 3],
      ['domino', 2, 2],
      ['domino', 2, 1],
      ['domino', 2, 0],
    ]);
    const mixed = run([floor(3, column3()), big]);
    expect(mixed.reached).toBe(true);
    expect(mixed.length).toBe(8);
  });
});

describe('propagation : fourche et porte ET', () => {
  const r = run([forkAndFloor()]);
  const T = MECHANISMS;

  it('les deux branches avancent en parallèle et la porte ET attend la plus tardive', () => {
    const forkStart = TIMING.triggerTicks + 2 * D;
    const branchStart = forkStart + T.fourche.durationTicks;
    // Branche ouest : levier, rampe, levier. Branche est : levier miroir, domino, levier miroir (plus longue).
    const west =
      branchStart + T.levier.durationTicks + T.rampe.durationTicks + T.levier.durationTicks;
    const east =
      branchStart + T.levier.durationTicks + T.domino.durationTicks + T.levier.durationTicks;
    expect(east).toBeGreaterThan(west);
    const andStart = Math.max(west, east);
    expect(r.reached).toBe(true);
    expect(r.taskTick).toBe(andStart + T.porteET.durationTicks + TIMING.taskFallTicks);
    const andFire = r.fires.find((f) => f.tick === andStart);
    expect(andFire).toBeDefined();
  });

  it('compte 10 mécanismes, 5 types, et les ticks à déclenchements simultanés', () => {
    expect(r.length).toBe(10);
    expect(r.kinds).toBe(5);
    // Les deux branches démarrent ensemble (levier + levier miroir), puis rampe + domino ensemble.
    expect(r.comboTicks).toBe(2);
  });

  it('porte ET avec une seule entrée : jamais déclenchée, cassure signalée sur son entrée manquante', () => {
    const f = forkAndFloor();
    f.mechanisms = f.mechanisms.filter((m) => !(m.x === 3 && m.y === 1));
    const broken = run([f]);
    expect(broken.reached).toBe(false);
    expect(broken.broken).toEqual({ floor: 0, x: 3, y: 1, side: 'S' });
  });

  it('une fourche dont une branche est sans issue atteint la tâche par l’autre', () => {
    // Fourche sur la case de sortie, tournée d’un quart : entrée à l’ouest, sorties au sud (refusée par
    // le levier miroir voisin) et au nord (la tâche).
    const f = floor(3, [
      ['domino', 1, 2],
      ['levier', 1, 1, 0, true],
      ['levier', 0, 1, 3],
      ['levier', 0, 0],
      ['fourche', 1, 0, 1],
    ]);
    const r = run([f]);
    expect(r.reached).toBe(true);
    expect(r.length).toBe(5);
    expect(r.taskTick).toBe(
      TIMING.triggerTicks +
        D +
        MECHANISMS.levier.durationTicks +
        2 * MECHANISMS.levier.durationTicks +
        MECHANISMS.fourche.durationTicks +
        TIMING.taskFallTicks,
    );
  });
});

describe('chaîne cassée', () => {
  it('mécanisme manquant : 0 passage atteint, cassure sur la case vide', () => {
    const r = run([
      floor(3, [
        ['domino', 1, 2],
        ['domino', 1, 0],
      ]),
    ]);
    expect(r.reached).toBe(false);
    expect(r.taskTick).toBeNull();
    expect(r.broken).toEqual({ floor: 0, x: 1, y: 1, side: 'S' });
    expect(r.length).toBe(1);
  });

  it('mécanisme mal orienté : la cassure est sur sa case, côté refusé', () => {
    const r = run([
      floor(3, [
        ['domino', 1, 2],
        ['domino', 1, 1, 1],
        ['domino', 1, 0],
      ]),
    ]);
    expect(r.reached).toBe(false);
    expect(r.broken).toEqual({ floor: 0, x: 1, y: 1, side: 'S' });
  });

  it('étage vide : traversé directement par le tube, ce n’est pas une cassure', () => {
    const r = run([floor(3, [])]);
    expect(r.reached).toBe(true);
    expect(r.broken).toBeNull();
    expect(r.length).toBe(0);
    expect(r.taskTick).toBe(TIMING.triggerTicks + TIMING.taskFallTicks);
  });

  it('étage vide sous une chaîne : traversé sans temps de plus', () => {
    const r = run([floor(3, column3()), floor(3, [])]);
    expect(r.reached).toBe(true);
    expect(r.taskTick).toBe(TIMING.triggerTicks + 3 * D + TIMING.taskFallTicks);
  });

  it('étage vide entre deux étages construits : traversé', () => {
    const r = run([floor(3, column3()), floor(3, []), floor(3, column3())]);
    expect(r.reached).toBe(true);
    expect(r.length).toBe(6);
    expect(r.taskTick).toBe(
      TIMING.triggerTicks + 3 * D + TIMING.floorFallTicks + 3 * D + TIMING.taskFallTicks,
    );
  });

  it('un étage où la chaîne commence mais s’arrête reste une cassure', () => {
    const r = run([floor(3, column3()), floor(3, [['domino', 1, 2]])]);
    expect(r.reached).toBe(false);
    expect(r.broken).toEqual({ floor: 1, x: 1, y: 1, side: 'S' });
  });

  it('la réaction tombe dans la colonne centrale jusqu’au premier mécanisme', () => {
    const r = run([
      floor(3, [
        ['domino', 1, 1],
        ['domino', 1, 0],
      ]),
    ]);
    expect(r.reached).toBe(true);
    expect(r.length).toBe(2);
  });

  it('un mécanisme hors de la colonne centrale ne reçoit pas l’entrée : cassure sur la case d’entrée', () => {
    const r = run([floor(3, [['domino', 0, 0]])]);
    expect(r.reached).toBe(false);
    expect(r.broken).toEqual({ floor: 0, x: 1, y: 2, side: 'S' });
  });

  it('aucun étage : la réaction va directement à la tâche', () => {
    const r = run([]);
    expect(r.reached).toBe(true);
    expect(r.length).toBe(0);
  });

  it('sortie de la grille ailleurs qu’à la sortie de l’étage : cassure hors grille', () => {
    const r = run([
      floor(3, [
        ['domino', 1, 2],
        ['domino', 1, 1],
        ['levier', 1, 0],
      ]),
    ]);
    expect(r.reached).toBe(false);
    expect(r.broken).toEqual({ floor: 0, x: 2, y: 0, side: 'W' });
  });
});

describe('une seule fois par passage', () => {
  it('un mécanisme atteint par deux chemins ne démarre qu’une fois', () => {
    // Dans forkAndFloor, la porte ET reçoit deux arrivées mais ne démarre qu’une fois.
    const r = run([forkAndFloor()]);
    const ids = r.fires.map((f) => f.node);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
