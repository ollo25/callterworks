import { describe, expect, it } from 'vitest';
import { MAX_VOICES, SOUNDS } from '../src/data/audio.ts';
import { MECHANISMS } from '../src/data/mechanisms.ts';

describe('données sonores', () => {
  it('un son par mécanisme (posable ou non), plus la lampe', () => {
    for (const id of Object.keys(MECHANISMS)) expect(SOUNDS).toHaveProperty(id);
    expect(SOUNDS).toHaveProperty('lampe');
  });

  it('gains positifs, intervalles positifs, voix limitées', () => {
    for (const spec of Object.values(SOUNDS)) {
      expect(spec.gain).toBeGreaterThan(0);
      expect(spec.minIntervalMs).toBeGreaterThan(0);
    }
    expect(MAX_VOICES).toBeGreaterThan(0);
  });
});
