import { describe, expect, it } from 'vitest';
import { allFiles } from '../src/audio/engine.ts';
import { CUES, FILE_GAIN_DB } from '../src/data/audio.ts';

// Les fichiers présents dans public/audio (Vite liste les chemins sans les lire).
const present = Object.keys(
  import.meta.glob('../public/audio/*.ogg', { query: '?url', eager: true }),
).map((p) => p.slice(p.lastIndexOf('/') + 1));

describe('données sonores', () => {
  it('chaque fichier cité existe dans public/audio et a un gain d’égalisation', () => {
    for (const file of allFiles()) {
      expect(present, file).toContain(file);
      expect(FILE_GAIN_DB[file], file).toBeTypeOf('number');
    }
  });

  it('aucun fichier inutilisé dans public/audio', () => {
    const used = new Set(allFiles());
    expect(present.filter((f) => !used.has(f))).toEqual([]);
  });

  it('les paliers sont rangés par valeur croissante, le premier part de 0', () => {
    for (const [name, def] of Object.entries(CUES)) {
      expect(def.tiers[0]?.minValue, name).toBe(0);
      const mins = def.tiers.map((t) => t.minValue);
      expect(
        [...mins].sort((a, b) => a - b),
        name,
      ).toEqual(mins);
      expect(def.maxVoices, name).toBeGreaterThan(0);
    }
  });

  it('les fichiers du trésor ne servent à aucun autre son (cloche, verre)', () => {
    const treasureOnly = ['impactBell_heavy_000.ogg', 'impactGlass_light_000.ogg'];
    for (const [name, def] of Object.entries(CUES)) {
      if (name.startsWith('treasure')) continue;
      const files = def.tiers.flatMap((t) => t.layers.flatMap((l) => [...l.files]));
      for (const f of treasureOnly) expect(files, `${name} / ${f}`).not.toContain(f);
    }
  });
});
