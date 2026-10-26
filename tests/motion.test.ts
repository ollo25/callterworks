import { describe, expect, it } from 'vitest';
import { BALL_SPEED_CELLS_PER_SECOND } from '../src/data/balance.ts';
import {
  CHUTE_DEPTH,
  DROP_HEIGHT,
  FLOOR_HEIGHT,
  GRAVITY_CELLS_PER_SECOND_SQUARED,
} from '../src/data/geometry.ts';
import {
  DEFAULT_KINEMATICS,
  dropDuration,
  segmentDuration,
  tripDuration,
  tripSegments,
} from '../src/core/motion.ts';
import type { Floor } from '../src/core/state.ts';

const railColumn: Floor = {
  size: 3,
  pieces: [
    { pieceId: 'rail', x: 1, y: 2, rotation: 0 },
    { pieceId: 'rail', x: 1, y: 1, rotation: 0 },
    { pieceId: 'rail', x: 1, y: 0, rotation: 0 },
  ],
};
const empty4: Floor = { size: 4, pieces: [] };

describe('motion', () => {
  it('dropDuration = √(2h/g)', () => {
    expect(dropDuration(2, 9.81)).toBeCloseTo(Math.sqrt(4 / 9.81), 12);
    expect(dropDuration(FLOOR_HEIGHT, 196)).toBeCloseTo(0.1429, 4);
  });

  it('défauts tirés de src/data/', () => {
    expect(DEFAULT_KINEMATICS).toEqual({
      rollSpeed: BALL_SPEED_CELLS_PER_SECOND,
      gravity: GRAVITY_CELLS_PER_SECOND_SQUARED,
    });
  });

  it('segments : chute, cases, chute entre étages, étage cassé (cassure, goulotte), chute réduite', () => {
    const kinds = tripSegments([railColumn, empty4]).map((s) =>
      s.kind === 'drop' || s.kind === 'fall' ? `${s.kind}${s.height}` : `${s.kind}${s.floor}`,
    );
    expect(kinds).toEqual([
      `drop${DROP_HEIGHT}`,
      'roll0',
      'roll0',
      'roll0',
      `drop${FLOOR_HEIGHT}`,
      `fall${CHUTE_DEPTH}`,
      'chute1',
      'chute1',
      'chute1',
      'chute1',
      `drop${DROP_HEIGHT - CHUTE_DEPTH}`,
    ]);
  });

  it('aucun étage : trajet vide, durée 0', () => {
    expect(tripSegments([])).toEqual([]);
    expect(tripDuration([])).toBe(0);
  });

  it('durées : case = 1 / vitesse, chute = √(2h/g) ; total = somme', () => {
    const k = { rollSpeed: 2, gravity: 8 };
    const segments = tripSegments([railColumn]);
    expect(segments.map((s) => segmentDuration(s, k))).toEqual([0.5, 0.5, 0.5, 0.5, 0.5]);
    expect(tripDuration([railColumn], k)).toBeCloseTo(2.5, 12);
  });
});
