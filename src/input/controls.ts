// Clavier -> commandes du jeu. Toute commande passe par une Command (règle d'or 8).
import type { Command } from '../core/game.ts';
import { KEYS } from '../data/controls.ts';
import type { TreeInput } from './gamepad.ts';
import { uiCommandForKey } from './tree.ts';

const ACTION_BY_CODE = new Map<string, Command>();
for (const code of KEYS.sell) ACTION_BY_CODE.set(code, 'sell');
for (const code of KEYS.open) ACTION_BY_CODE.set(code, 'open');
for (const code of KEYS.left) ACTION_BY_CODE.set(code, 'left');
for (const code of KEYS.right) ACTION_BY_CODE.set(code, 'right');
for (const code of KEYS.up) ACTION_BY_CODE.set(code, 'up');
for (const code of KEYS.down) ACTION_BY_CODE.set(code, 'down');
for (const code of KEYS.select) ACTION_BY_CODE.set(code, 'selectNext');
for (const code of KEYS.grab) ACTION_BY_CODE.set(code, 'grabToggle');
for (const code of KEYS.cancel) ACTION_BY_CODE.set(code, 'cancel');
for (const code of KEYS.peek) ACTION_BY_CODE.set(code, 'peek');
for (const code of KEYS.paint) ACTION_BY_CODE.set(code, 'paint');
for (const code of KEYS.keep) ACTION_BY_CODE.set(code, 'keep');
for (const code of KEYS.deliver) ACTION_BY_CODE.set(code, 'deliver');
for (const code of KEYS.shake) ACTION_BY_CODE.set(code, 'shake');
for (const code of KEYS.showcase) ACTION_BY_CODE.set(code, 'store');
for (const code of KEYS.collector) ACTION_BY_CODE.set(code, 'cede');
for (const code of KEYS.grande) ACTION_BY_CODE.set(code, 'buyGrande');
KEYS.buy.forEach((code, i) => ACTION_BY_CODE.set(code, `buy${i + 1}` as Command));

/** La commande d'une touche (Maj + Tab = poupée précédente), ou null si la touche ne fait rien. */
export function commandForKey(code: string, shift: boolean): Command | null {
  const command = ACTION_BY_CODE.get(code) ?? null;
  return command === 'selectNext' && shift ? 'selectPrev' : command;
}

/**
 * Écoute le clavier de `target` et appelle `dispatch` pour chaque commande. Avec `tree`, les touches du panneau de l'arbre
 * (T ; ouvert : flèches, Entrée, Échap) vont au panneau au lieu du jeu. Renvoie la fonction qui retire l'écoute.
 */
export function bindControls(
  target: Window,
  dispatch: (action: Command) => void,
  tree?: TreeInput,
): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const ui = tree === undefined ? null : uiCommandForKey(event.code, tree.isOpen());
    if (ui !== null && tree !== undefined) {
      event.preventDefault();
      // Maintenir une flèche fait avancer le curseur ; ouvrir, acheter et fermer n'ont pas de répétition.
      const moves = ui === 'treeUp' || ui === 'treeDown' || ui === 'treeLeft' || ui === 'treeRight';
      if (!event.repeat || moves) tree.dispatch(ui);
      return;
    }
    const action = commandForKey(event.code, event.shiftKey);
    if (action === null) return;
    event.preventDefault(); // Espace, Tab et flèches ne font pas défiler la page ni changer le focus
    if (event.repeat) return; // une touche maintenue ne déclenche pas d'ouverture à l'aveugle
    dispatch(action);
  };
  target.addEventListener('keydown', onKeyDown);
  return () => target.removeEventListener('keydown', onKeyDown);
}
