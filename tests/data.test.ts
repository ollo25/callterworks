import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, TIMING } from '../src/data/balance.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';

describe('données des mécanismes', () => {
  it.each(Object.values(MECHANISMS))(
    '$id : durée entière ≥ 1, au moins une entrée et une sortie',
    (m) => {
      expect(Number.isInteger(m.durationTicks)).toBe(true);
      expect(m.durationTicks).toBeGreaterThanOrEqual(1);
      expect(m.inputs.length).toBeGreaterThanOrEqual(1);
      expect(m.outputs.length).toBeGreaterThanOrEqual(1);
      expect(m.baseCost).toBeGreaterThan(0);
    },
  );

  it('entrées et sorties d’un même mécanisme sur des côtés distincts', () => {
    for (const m of Object.values(MECHANISMS)) {
      const sides = [...m.inputs, ...m.outputs];
      expect(new Set(sides).size).toBe(sides.length);
    }
  });

  it('délais de la tour : entiers (ticks exacts)', () => {
    expect(Number.isInteger(TICKS_PER_SECOND)).toBe(true);
    for (const t of Object.values(TIMING)) expect(Number.isInteger(t)).toBe(true);
    expect(TIMING.rearmTicks).toBeGreaterThanOrEqual(1);
  });

  it('la fourche a deux sorties et la porte ET deux entrées ; aucune n’est posable pour l’instant', () => {
    expect(MECHANISMS.fourche.outputs).toHaveLength(2);
    expect(MECHANISMS.porteET.inputs).toHaveLength(2);
    expect(MECHANISMS.fourche.available).toBe(false);
    expect(MECHANISMS.porteET.available).toBe(false);
  });
});
