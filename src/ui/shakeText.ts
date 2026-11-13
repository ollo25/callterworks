// Ce que dit l'interface d'une poupée secouée (nœuds R3 et R4). Pur, testable sans DOM.
import type { ShakeResult } from '../core/game.ts';
import { TEXTS } from '../data/texts.ts';

/** Le résultat en bref (sous-titre du bouton Secouer) : le son ET le mot, jamais le son seul. */
export function shakeBrief(result: ShakeResult): string {
  switch (result) {
    case 'sound':
      return TEXTS.shakeSound;
    case 'coins':
      return TEXTS.shakeCoins;
    case 'doll':
      return TEXTS.shakeDoll;
    case 'trap':
      return TEXTS.shakeTrap;
    case 'silence':
      return TEXTS.shakeSilence;
  }
}

/** Le résultat en phrase (étiquette de la poupée). */
export function shakeLabel(result: ShakeResult): string {
  switch (result) {
    case 'sound':
      return TEXTS.shakeLabelSound;
    case 'coins':
      return TEXTS.shakeLabelCoins;
    case 'doll':
      return TEXTS.shakeLabelDoll;
    case 'trap':
      return TEXTS.shakeLabelTrap;
    case 'silence':
      return TEXTS.shakeLabelSilence;
  }
}
