import { describe, expect, it } from 'vitest';
import { TASK } from '../src/data/task.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';
import { compileMachine, runPassage } from '../src/core/machine.ts';
import { createSim, tick } from '../src/core/tick.ts';
import { mechanismTicks, rearmTicks } from '../src/core/timing.ts';
import { applyEvents, poseKey, PoseTracker } from '../src/render/animation.ts';
import { modelParts } from '../src/render/models.ts';
import * as THREE from 'three';
import { sixFloor, stateOf } from './helpers.ts';

const timing = {
  rearmTicks: rearmTicks(),
  lampLitTicks: TASK.litTicks,
  lampRampTicks: TASK.rampTicks,
};
const D = MECHANISMS.domino.durationTicks;

describe('PoseTracker : synchronisation exacte', () => {
  it('l’animation commence au tick de départ et finit à départ + durée', () => {
    const t = new PoseTracker(timing);
    t.register('a', D);
    t.fire('a', 30);
    expect(t.pose('a', 29.99)).toBe(0);
    expect(t.pose('a', 30)).toBe(0);
    expect(t.pose('a', 30 + D / 2)).toBeCloseTo(0.5, 10);
    expect(t.pose('a', 30 + D)).toBe(1);
    expect(t.pose('a', 30 + D + 50)).toBe(1);
  });

  it('un mécanisme jamais déclenché reste au repos', () => {
    const t = new PoseTracker(timing);
    t.register('a', D);
    expect(t.pose('a', 100)).toBe(0);
  });

  it('active : seulement entre le départ et départ + durée', () => {
    const t = new PoseTracker(timing);
    t.register('a', D);
    t.fire('a', 10);
    expect(t.active(9.9)).toEqual([]);
    expect(t.active(10)).toEqual(['a']);
    expect(t.active(10 + D - 0.1)).toEqual(['a']);
    expect(t.active(10 + D)).toEqual([]);
  });

  it('réarmement : retour à 0 pendant rearmTicks à partir du tick où la tâche est atteinte', () => {
    const t = new PoseTracker(timing);
    t.register('a', D);
    t.fire('a', 0);
    t.reach(D + 5);
    expect(t.pose('a', D + 5)).toBe(1);
    const mid = t.pose('a', D + 5 + rearmTicks() / 2);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(t.pose('a', D + 5 + rearmTicks())).toBe(0);
    // Le passage suivant redémarre normalement.
    t.fire('a', 100);
    expect(t.pose('a', 100 + D)).toBe(1);
  });

  it('un mécanisme coupé en cours de route revient d’où il est', () => {
    const t = new PoseTracker(timing);
    t.register('a', 20);
    t.fire('a', 0);
    t.reach(10);
    expect(t.pose('a', 10)).toBeCloseTo(0.5, 10);
    expect(t.pose('a', 10 + rearmTicks())).toBe(0);
  });

  it('lampe : monte, reste allumée litTicks, puis s’éteint', () => {
    const t = new PoseTracker(timing);
    expect(t.lamp(5)).toBe(0);
    t.reach(40);
    expect(t.lamp(40)).toBe(0);
    expect(t.lamp(40 + TASK.rampTicks)).toBe(1);
    expect(t.lamp(40 + TASK.litTicks)).toBe(1);
    expect(t.lamp(40 + TASK.litTicks + TASK.rampTicks)).toBe(0);
  });

  it('applyEvents : un déclenchement au tick t compte pour la tâche atteinte au même tick', () => {
    const t = new PoseTracker(timing);
    t.register(poseKey(0, 0, 0), D);
    t.register(poseKey(0, 1, 0), D);
    applyEvents(
      t,
      [
        { floor: 0, x: 0, y: 0, tick: 5 },
        { floor: 0, x: 1, y: 0, tick: 9 },
      ],
      [9],
    );
    expect(t.pose(poseKey(0, 1, 0), 9 + rearmTicks())).toBe(0);
    expect(t.pose(poseKey(0, 0, 0), 9 + rearmTicks())).toBe(0);
  });
});

describe('animations pilotées par la simulation', () => {
  it('chaque mécanisme atteint p = 1 au tick où son suivant démarre (machine des six)', () => {
    const s = stateOf([sixFloor()]);
    const sim = createSim();
    const machine = compileMachine(s.floors);
    const result = runPassage(machine);
    const tracker = new PoseTracker(timing);
    for (const [i, node] of machine.nodes.entries()) {
      tracker.register(poseKey(node.floor, node.x, node.y), mechanismTicks(node.id));
      void i;
    }
    for (let i = 0; i < (result.taskTick as number) + 2; i++) tick(s, sim);
    applyEvents(tracker, sim.events.fired, []);
    // Pour chaque départ, la fin de l'animation tombe exactement sur le départ du suivant (ou la lampe).
    const fires = result.fires;
    for (let i = 0; i + 1 < fires.length; i++) {
      const node = machine.nodes[(fires[i] as { node: number }).node]!;
      const key = poseKey(node.floor, node.x, node.y);
      const end = (fires[i] as { tick: number }).tick + node.duration;
      expect(tracker.pose(key, end)).toBe(1);
      expect(tracker.pose(key, end - 1)).toBeLessThan(1);
    }
  });
});

describe('modèles 3D', () => {
  it('chaque mécanisme posable a des pièces dont la pose est définie pour p = 0, 0,5 et 1', () => {
    const m = new THREE.Matrix4();
    for (const id of Object.keys(MECHANISMS) as (keyof typeof MECHANISMS)[]) {
      for (const mirror of [false, true]) {
        const parts = modelParts(id, mirror);
        expect(parts.length).toBeGreaterThan(0);
        for (const part of parts) {
          for (const p of [0, 0.5, 1]) {
            part.pose(p, m);
            expect(m.elements.every(Number.isFinite)).toBe(true);
          }
        }
      }
    }
  });

  it('le miroir change la pose du levier (bras de sortie de l’autre côté)', () => {
    const a = new THREE.Matrix4();
    const b = new THREE.Matrix4();
    const normal = modelParts('levier', false);
    const mirrored = modelParts('levier', true);
    // Dernier bras (sortie) : poussé vers +x sans miroir, −x en miroir.
    const pointOf = (parts: typeof normal, out: THREE.Matrix4): THREE.Vector3 => {
      parts[parts.length - 2]!.pose(0, out);
      return new THREE.Vector3(0, 0, 0.4).applyMatrix4(out);
    };
    expect(pointOf(normal, a).x).toBeGreaterThan(0.2);
    expect(pointOf(mirrored, b).x).toBeLessThan(-0.2);
  });
});
