// Clavier -> commandes du jeu. Toute commande passe par une Command (vendre, ouvrir, loupe, peinture, achat 1 à 3, Grande).
import type { Command } from '../core/game.ts';
import { KEYS } from '../data/controls.ts';

const ACTION_BY_CODE = new Map<string, Command>();
for (const code of KEYS.sell) ACTION_BY_CODE.set(code, 'sell');
for (const code of KEYS.open) ACTION_BY_CODE.set(code, 'open');
for (const code of KEYS.peek) ACTION_BY_CODE.set(code, 'peek');
for (const code of KEYS.paint) ACTION_BY_CODE.set(code, 'paint');
for (const code of KEYS.grande) ACTION_BY_CODE.set(code, 'buyGrande');
KEYS.buy.forEach((code, i) => ACTION_BY_CODE.set(code, `buy${i + 1}` as Command));

/** Écoute le clavier de `target` et appelle `dispatch` pour chaque commande. Renvoie la fonction qui retire l'écoute. */
export function bindControls(target: Window, dispatch: (action: Command) => void): () => void {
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
