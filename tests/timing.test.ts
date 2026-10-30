import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../src/data/balance.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';
import { mechanismTicks, ticksToSeconds } from '../src/core/timing.ts';

describe('timing', () => {
  it('lit les durées des données (ticks entiers)', () => {
    for (const m of Object.values(MECHANISMS)) expect(mechanismTicks(m.id)).toBe(m.durationTicks);
  });

  it('convertit les ticks en secondes', () => {
    expect(ticksToSeconds(TICKS_PER_SECOND)).toBe(1);
    expect(ticksToSeconds(10)).toBe(10 / TICKS_PER_SECOND);
  });
});
