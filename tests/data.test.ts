import { describe, expect, it } from 'vitest';
import { FUSION_BONUS, MATERIALS } from '../src/data/materials.ts';
import { PIECES } from '../src/data/pieces.ts';

describe('data', () => {
  it.each(Object.values(PIECES))('$id : entrée différente de la sortie', (piece) => {
    expect(piece.exit).not.toBe(piece.entry);
  });

  it.each([
    ['argent', 'bronze'],
    ['or', 'argent'],
  ] as const)('%s = 10 × %s × (1 + FUSION_BONUS)', (to, from) => {
    expect(MATERIALS[to].fusionFrom).toBe(from);
    expect(MATERIALS[to].fusionCount).toBe(10);
    expect(MATERIALS[to].value).toBeCloseTo(10 * MATERIALS[from].value * (1 + FUSION_BONUS));
  });
});
