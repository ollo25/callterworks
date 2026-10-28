import { describe, expect, it } from 'vitest';
import type { Floor } from '../src/core/state.ts';
import { tripSegments } from '../src/core/motion.ts';
import {
  buildTowerPath,
  cellPoint,
  samplePath,
  worldToCell,
  type Vec3,
} from '../src/render/path.ts';

const railColumn: Floor = {
  size: 3,
  pieces: [
    { pieceId: 'rail', x: 1, y: 2, rotation: 0 },
    { pieceId: 'rail', x: 1, y: 1, rotation: 0 },
    { pieceId: 'rail', x: 1, y: 0, rotation: 0 },
  ],
};

// (1,2) S→E, (2,2) W→N, (2,1) S→N, (2,0) S→W, (1,0) E→N : 5 cases.
const detour: Floor = {
  size: 3,
  pieces: [
    { pieceId: 'virage', x: 1, y: 2, rotation: 0 },
    { pieceId: 'virage', x: 2, y: 2, rotation: 2 },
    { pieceId: 'rail', x: 2, y: 1, rotation: 0 },
    { pieceId: 'virage', x: 2, y: 0, rotation: 1 },
    { pieceId: 'virage', x: 1, y: 0, rotation: 3 },
  ],
};

function at(floors: Floor[], d: number): Vec3 {
  return samplePath(buildTowerPath(floors), d, { x: 0, y: 0, z: 0 });
}

function expectNear(p: Vec3, q: Vec3): void {
  expect(p.x).toBeCloseTo(q.x, 6);
  expect(p.y).toBeCloseTo(q.y, 6);
  expect(p.z).toBeCloseTo(q.z, 6);
}

describe('buildTowerPath', () => {
  it('longueur = segments de motion.ts (chutes, cases, cassure et goulotte)', () => {
    expect(buildTowerPath([railColumn]).length).toBe(5);
    expect(buildTowerPath([detour]).length).toBe(7);
    // Étage vide : chute, cassure, 3 cases de goulotte, chute.
    expect(buildTowerPath([{ size: 3, pieces: [] }]).length).toBe(6);
    const floors = [railColumn, detour, { size: 4, pieces: [] }];
    expect(buildTowerPath(floors).length).toBe(17);
    expect(buildTowerPath(floors).length).toBe(tripSegments(floors).length);
  });

  it('colonne de rails : distributeur, entrée, centre, sortie, collecteur', () => {
    const path = buildTowerPath([railColumn]);
    expectNear(path.dispenser, { x: 0, y: 1, z: 1.5 });
    expectNear(at([railColumn], 0), path.dispenser);
    expectNear(at([railColumn], 1), { x: 0, y: 0, z: 1.5 });
    expectNear(at([railColumn], 2.5), { x: 0, y: 0, z: 0 });
    expectNear(at([railColumn], 4), { x: 0, y: 0, z: -1.5 });
    expectNear(path.collector, { x: 0, y: -1, z: -1.5 });
    expectNear(at([railColumn], 5), path.collector);
  });

  it('chute : verticale, hauteur parcourue ∝ fraction² (gravité)', () => {
    // Distributeur → entrée : DROP_HEIGHT = 1.
    expectNear(at([railColumn], 0.5), { x: 0, y: 1 - 0.25, z: 1.5 });
    // Sortie de floors[0] → entrée de floors[1] : FLOOR_HEIGHT = 2.
    const floors = [railColumn, railColumn];
    expectNear(at(floors, 4.5), { x: 0, y: -2 * 0.25, z: -1.5 });
    expectNear(at(floors, 4.9), { x: 0, y: -2 * 0.81, z: -1.5 });
  });

  it('suit les virages : passe par les bords communs des cases', () => {
    expectNear(at([detour], 2), { x: 0.5, y: 0, z: 1 }); // (1,2) | (2,2)
    expectNear(at([detour], 3), { x: 1, y: 0, z: 0.5 }); // (2,2) | (2,1)
    expectNear(at([detour], 5), { x: 0.5, y: 0, z: -1 }); // (2,0) | (1,0)
  });

  it("étage impair tourné de 180° : son entrée est sous la sortie de l'étage du dessus", () => {
    const floors = [railColumn, railColumn];
    expectNear(at(floors, 6.5), { x: 0, y: -2, z: 0 });
    expectNear(buildTowerPath(floors).collector, { x: 0, y: -3, z: 1.5 });
  });

  it('continu aux changements de segment et d’étage', () => {
    const floors = [detour, railColumn, { size: 3, pieces: [] }, detour];
    const { length } = buildTowerPath(floors);
    for (let d = 1; d < length; d++) {
      const a = at(floors, d - 1e-9);
      const b = at(floors, d + 1e-9);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-6);
    }
  });
});

describe('alignement des étages', () => {
  it("la sortie d'un étage est à la verticale de l'entrée du suivant, grille paire ou impaire", () => {
    for (const size of [3, 4, 5]) {
      for (const f of [0, 1, 2]) {
        const mid = Math.floor(size / 2);
        const exit = cellPoint(f, size, mid, 0);
        const next = cellPoint(f + 1, size, mid, size - 1);
        expect(next.x).toBeCloseTo(exit.x, 9);
        expect(next.x).toBeCloseTo(0, 9);
      }
    }
  });
});

describe('worldToCell', () => {
  it('inverse de cellPoint, étage pair et impair (tourné de 180°), grilles 3 et 4', () => {
    for (const f of [0, 1, 2, 3]) {
      for (const size of [3, 4]) {
        for (let x = 0; x < size; x++) {
          for (let y = 0; y < size; y++) {
            const p = cellPoint(f, size, x, y, { dx: 0.3, dz: -0.4 });
            expect(worldToCell(f, size, p.x, p.z)).toEqual({ x, y });
          }
        }
      }
    }
  });

  it('étage impair : la case (0, 0) est du côté opposé', () => {
    expect(cellPoint(1, 3, 0, 0).x).toBeGreaterThan(0);
    expect(worldToCell(1, 3, 1, 1)).toEqual({ x: 0, y: 0 });
    expect(worldToCell(0, 3, 1, 1)).toEqual({ x: 2, y: 2 });
  });

  it('hors grille : null', () => {
    expect(worldToCell(0, 3, 1.6, 0)).toBeNull();
    expect(worldToCell(1, 3, 0, -1.6)).toBeNull();
  });
});

describe('liens entre étages (tubes)', () => {
  it('un lien par chute : distributeur, entre étages, collecteur ; extrémités = points du trajet', () => {
    const floors: Floor[] = [railColumn, { size: 3, pieces: [] }, { size: 4, pieces: [] }];
    const path = buildTowerPath(floors);
    expect(path.links.map((l) => l.toFloor)).toEqual([0, 1, 2, 3]);
    const first = path.links[0];
    const last = path.links[3];
    expectNear(first?.from as Vec3, path.dispenser);
    expectNear(last?.to as Vec3, path.collector);
    // Le tube de l'étage 1 part de la sortie de l'étage 0 et arrive à l'entrée de l'étage 1.
    const link = path.links[1] as { from: Vec3; to: Vec3 };
    expectNear(link.from, cellPoint(0, 3, 1, 0, { dx: 0, dz: -0.5 }));
    expectNear(link.to, cellPoint(1, 3, 1, 2, { dx: 0, dz: 0.5 }));
  });
});
