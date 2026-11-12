// Sauvegarde branchée dans le jeu (étape 8b) : quand on lit et écrit, et à quel rythme (règle d'or 7 : aucune écriture par image).
import { describe, expect, it } from 'vitest';
import { NEW_GAME_PARAM, SEED_PARAM } from '../src/data/controls.ts';
import { AUTOSAVE } from '../src/data/save.ts';
import { createGame } from '../src/core/game.ts';
import { readSave, saveDue, saveEnabled, writeSave } from '../src/platform/saveStore.ts';

const params = (...names: string[]) => ({ has: (name: string) => names.includes(name) });

class FakeStorage {
  private readonly items = new Map<string, string>();
  writes = 0;
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.writes++;
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

describe('sauvegarde : quand lire et écrire', () => {
  it('une adresse ordinaire lit et écrit la sauvegarde', () => {
    expect(saveEnabled(params())).toBe(true);
    expect(saveEnabled(params('debug'))).toBe(true);
  });

  it('?neuf et ?seed=N partent d une partie neuve : ni lecture ni écriture', () => {
    expect(saveEnabled(params(NEW_GAME_PARAM))).toBe(false);
    expect(saveEnabled(params(SEED_PARAM))).toBe(false);
    expect(saveEnabled(params('debug', NEW_GAME_PARAM, SEED_PARAM))).toBe(false);
  });

  it('on n écrit que si la partie a avancé ET que l intervalle est écoulé', () => {
    const interval = AUTOSAVE.intervalSeconds * 1000;
    expect(saveDue(1000, 0, interval, 5, 5)).toBe(false); // rien de nouveau
    expect(saveDue(1000, 0, interval, 6, 5)).toBe(false); // trop tôt
    expect(saveDue(interval, 0, interval, 6, 5)).toBe(true);
    expect(saveDue(interval * 3, interval, interval, 6, 5)).toBe(true);
    expect(saveDue(interval * 3, interval * 3 - 1, interval, 6, 5)).toBe(false);
  });

  it('à 60 images par seconde, une minute de jeu donne quelques écritures, pas une par image', () => {
    const interval = AUTOSAVE.intervalSeconds * 1000;
    let last = 0;
    let saved = 0;
    let writes = 0;
    for (let frame = 1; frame <= 60 * 60; frame++) {
      const now = (frame * 1000) / 60;
      const tick = Math.floor(frame / 3); // 20 ticks par seconde
      if (saveDue(now, last, interval, tick, saved)) {
        writes++;
        last = now;
        saved = tick;
      }
    }
    expect(writes).toBe(Math.floor(60 / AUTOSAVE.intervalSeconds));
  });

  it('écrire puis relire rend la partie (écriture sûre) et une partie neuve n écrit rien tant qu on ne l appelle pas', () => {
    const store = new FakeStorage();
    expect(readSave(store)).toBeNull();
    expect(store.writes).toBe(0);
    const game = createGame(42);
    game.tick = 300;
    expect(writeSave(store, game)).toBe(true);
    const loaded = readSave(store)!;
    expect(loaded.seed).toBe(42);
    expect(loaded.tick).toBe(300);
  });
});
