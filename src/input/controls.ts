// Clavier -> actions du jeu. Toute commande passe par une Action (vendre / ouvrir).
import type { Action } from '../core/game.ts';
import { KEYS } from '../data/controls.ts';

const ACTION_BY_CODE = new Map<string, Action>();
for (const code of KEYS.sell) ACTION_BY_CODE.set(code, 'sell');
for (const code of KEYS.open) ACTION_BY_CODE.set(code, 'open');

/** Écoute le clavier de `target` et appelle `dispatch` pour chaque action. Renvoie la fonction qui retire l'écoute. */
export function bindControls(target: Window, dispatch: (action: Action) => void): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    const action = ACTION_BY_CODE.get(event.code);
    if (action === undefined || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault(); // Espace et flèches ne font pas défiler la page
    if (event.repeat) return; // une touche maintenue ne déclenche pas d'ouverture à l'aveugle
    dispatch(action);
  };
  target.addEventListener('keydown', onKeyDown);
  return () => target.removeEventListener('keydown', onKeyDown);
}
