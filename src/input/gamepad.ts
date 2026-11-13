// Manette (API Gamepad, correspondance « standard » : indices vérifiés dans la spécification W3C) -> commandes du jeu.
// `padCommands` est pure (testable sans manette) ; `bindGamepad` lit `navigator.getGamepads()` à chaque image.
import type { Command } from '../core/game.ts';
import { PAD } from '../data/workbench.ts';
import { PAD_TREE_BUTTONS, treePadCommands, type UiCommand } from './tree.ts';

/** L'état utile d'une manette à un instant : boutons appuyés (par indice) et inclinaison du stick gauche (−1 à 1). */
export interface PadFrame {
  readonly pressed: readonly boolean[];
  readonly stickX: number;
  readonly stickY: number;
}

export const EMPTY_PAD: PadFrame = { pressed: [], stickX: 0, stickY: 0 };

/** Table des actions : bouton -> commande envoyée à l'appui. */
export const PAD_PRESS: ReadonlyMap<number, Command> = new Map<number, Command>([
  [PAD.buttons.open, 'open'],
  [PAD.buttons.sell, 'sell'],
  [PAD.buttons.cancel, 'cancel'],
  [PAD.buttons.selectPrev, 'selectPrev'],
  [PAD.buttons.selectNext, 'selectNext'],
  [PAD.buttons.peek, 'peek'],
  [PAD.buttons.paint, 'paint'],
  [PAD.buttons.keep, 'keep'],
  [PAD.buttons.deliver, 'deliver'],
  [PAD.buttons.shake, 'shake'],
  [PAD.buttons.grande, 'buyGrande'],
]);

/** Applique la zone morte : en dessous, 0 ; au-delà, l'inclinaison est remise à l'échelle de 0 à 1. */
export function deadZone(value: number): number {
  const a = Math.abs(value);
  if (a < PAD.deadZone) return 0;
  return Math.sign(value) * Math.min(1, (a - PAD.deadZone) / (1 - PAD.deadZone));
}

/**
 * Commandes produites en passant de l'image `prev` à l'image `next` : un appui sur un bouton de la table envoie sa
 * commande ; la gâchette droite saisit la poupée sélectionnée tant qu'elle est tenue (relâcher la pose) ; le stick
 * gauche la déplace pendant ce temps. Panneau de l'arbre ouvert (`treeOpen`), les boutons que le panneau utilise (croix, A,
 * B) ne vont plus au jeu : ils sont lus par `treePadCommands`.
 */
export function padCommands(prev: PadFrame, next: PadFrame, treeOpen = false): Command[] {
  const out: Command[] = [];
  const was = (i: number): boolean => prev.pressed[i] === true;
  const now = (i: number): boolean => next.pressed[i] === true;
  for (const [index, command] of PAD_PRESS) {
    if (treeOpen && PAD_TREE_BUTTONS.includes(index)) continue;
    if (now(index) && !was(index)) out.push(command);
  }
  const grab = PAD.buttons.grab;
  if (now(grab) && !was(grab)) out.push('grabSelected');
  if (!now(grab) && was(grab)) out.push('drop');
  if (now(grab)) {
    const x = deadZone(next.stickX);
    const z = deadZone(next.stickY);
    if (!was(grab) || x !== deadZone(prev.stickX) || z !== deadZone(prev.stickY)) {
      out.push({ kind: 'push', x, z });
    }
  }
  return out;
}

/** Lit la première manette « standard » connectée. */
export function readPad(pads: readonly (Gamepad | null)[]): PadFrame | null {
  for (const pad of pads) {
    if (pad === null || !pad.connected || pad.mapping !== 'standard') continue;
    const pressed = pad.buttons.map((b) => b.pressed || b.value > PAD.pressedAbove);
    return {
      pressed,
      stickX: pad.axes[PAD.axes.stickX] ?? 0,
      stickY: pad.axes[PAD.axes.stickY] ?? 0,
    };
  }
  return null;
}

/** Le panneau de l'arbre vu de l'entrée : ouvert ou non, et où envoyer ses commandes. */
export interface TreeInput {
  isOpen(): boolean;
  dispatch(command: UiCommand): void;
}

/** Renvoie la fonction à appeler à chaque image : elle envoie les commandes de la manette (au jeu, ou au panneau de l'arbre). */
export function createPadPoller(
  dispatch: (command: Command) => void,
  tree?: TreeInput,
): () => void {
  let prev: PadFrame = EMPTY_PAD;
  return () => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const next = readPad(navigator.getGamepads()) ?? EMPTY_PAD;
    const open = tree?.isOpen() ?? false;
    if (tree !== undefined) {
      for (const command of treePadCommands(prev, next, open)) tree.dispatch(command);
    }
    for (const command of padCommands(prev, next, open)) dispatch(command);
    prev = next;
  };
}
