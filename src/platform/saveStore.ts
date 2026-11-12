// Stockage de la sauvegarde avec écriture sûre (règle d'or 9). Accepte tout objet de type Storage (localStorage en jeu, un
// faux dans les tests). Protocole : 1) écrire le nouveau texte sous la clé `next` ; 2) le relire et le décoder pour vérifier
// que l'écriture est complète ; 3) copier l'ancienne sauvegarde sous `prev` ; 4) écrire sous la clé principale ; 5) retirer
// `next`. Une coupure à n'importe quel point laisse au moins une sauvegarde complète.
import { decodeSave, encodeSave } from '../core/save.ts';
import type { Game } from '../core/game.ts';
import { SAVE_KEYS } from '../data/save.ts';

/** Ce dont le stockage a besoin (sous-ensemble de Storage). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Écrit la partie de façon sûre ; faux si le stockage refuse (quota, mode privé) ou si la relecture ne correspond pas. */
export function writeSave(store: KeyValueStore, game: Game): boolean {
  try {
    const text = encodeSave(game);
    store.setItem(SAVE_KEYS.next, text);
    if (store.getItem(SAVE_KEYS.next) !== text || decodeSave(text) === null) {
      store.removeItem(SAVE_KEYS.next);
      return false;
    }
    const previous = store.getItem(SAVE_KEYS.main);
    if (previous !== null) store.setItem(SAVE_KEYS.prev, previous);
    store.setItem(SAVE_KEYS.main, text);
    store.removeItem(SAVE_KEYS.next);
    return true;
  } catch {
    return false;
  }
}

/** Relit la meilleure sauvegarde : la principale, sinon l'ancienne, sinon une écriture interrompue. null si aucune n'est lisible. */
export function readSave(store: KeyValueStore): Game | null {
  for (const key of [SAVE_KEYS.main, SAVE_KEYS.prev, SAVE_KEYS.next]) {
    let text: string | null = null;
    try {
      text = store.getItem(key);
    } catch {
      text = null;
    }
    if (text === null) continue;
    const game = decodeSave(text);
    if (game !== null) return game;
  }
  return null;
}
