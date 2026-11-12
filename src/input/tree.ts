// Commandes du panneau de l'arbre (clavier et manette). Ce ne sont pas des commandes du jeu (`Command`, core) : elles ne
// changent que l'interface, sauf l'achat qui envoie la commande `buy` du nœud visé. Fonctions pures, testables sans DOM.
import { TREE_KEYS } from '../data/controls.ts';
import { PAD } from '../data/workbench.ts';
import type { PadFrame } from './gamepad.ts';

/** Ouvrir / fermer le panneau, déplacer le curseur, acheter le nœud visé. */
export type UiCommand =
  'treeToggle' | 'treeUp' | 'treeDown' | 'treeLeft' | 'treeRight' | 'treeBuy' | 'treeClose';

const OPEN_KEYS: ReadonlyMap<string, UiCommand> = new Map<string, UiCommand>([
  ...TREE_KEYS.up.map((code) => [code, 'treeUp'] as [string, UiCommand]),
  ...TREE_KEYS.down.map((code) => [code, 'treeDown'] as [string, UiCommand]),
  ...TREE_KEYS.left.map((code) => [code, 'treeLeft'] as [string, UiCommand]),
  ...TREE_KEYS.right.map((code) => [code, 'treeRight'] as [string, UiCommand]),
  ...TREE_KEYS.buy.map((code) => [code, 'treeBuy'] as [string, UiCommand]),
  ...TREE_KEYS.close.map((code) => [code, 'treeClose'] as [string, UiCommand]),
]);

/**
 * La commande du panneau pour une touche, ou null. T ouvre et ferme toujours ; panneau ouvert, les flèches, Entrée et Échap
 * lui appartiennent (ils ne vendent, n'ouvrent ni n'annulent plus).
 */
export function uiCommandForKey(code: string, treeOpen: boolean): UiCommand | null {
  if ((TREE_KEYS.toggle as readonly string[]).includes(code)) return 'treeToggle';
  return treeOpen ? (OPEN_KEYS.get(code) ?? null) : null;
}

/** Boutons de la manette qui changent de sens quand le panneau est ouvert (le jeu ne les reçoit plus). */
export const PAD_TREE_BUTTONS: readonly number[] = [
  PAD.buttons.open,
  PAD.buttons.cancel,
  PAD.buttons.peek,
  PAD.buttons.paint,
  PAD.buttons.dpadLeft,
  PAD.buttons.grande,
];

const PAD_OPEN: ReadonlyMap<number, UiCommand> = new Map<number, UiCommand>([
  [PAD.buttons.peek, 'treeUp'],
  [PAD.buttons.paint, 'treeDown'],
  [PAD.buttons.dpadLeft, 'treeLeft'],
  [PAD.buttons.grande, 'treeRight'],
  [PAD.buttons.open, 'treeBuy'],
  [PAD.buttons.cancel, 'treeClose'],
]);

/**
 * Commandes du panneau produites en passant de l'image `prev` à l'image `next` de la manette : Menu l'ouvre et le ferme ;
 * ouvert, la croix déplace le curseur, A achète, B ferme.
 */
export function treePadCommands(prev: PadFrame, next: PadFrame, treeOpen: boolean): UiCommand[] {
  const out: UiCommand[] = [];
  const pressedNow = (i: number): boolean => next.pressed[i] === true && prev.pressed[i] !== true;
  if (pressedNow(PAD.buttons.tree)) out.push('treeToggle');
  if (treeOpen) {
    for (const [button, command] of PAD_OPEN) if (pressedNow(button)) out.push(command);
  }
  return out;
}
