// Chiffres flottants (étape 17) : pool d'éléments DOM réutilisés, plafonné par FLOATERS.poolSize.
// Un chiffre est placé une fois (position écran au moment de l'apparition), monte et s'efface (animation Web).
import { FLOATERS } from '../data/graphics.ts';

export type FloaterKind = 'gain' | 'split' | 'cash';

interface Slot {
  el: HTMLDivElement;
  /** Clé de la source (ex. case) ; un chiffre encore visible de la même clé est relancé, pas doublé. */
  key: string;
  animation: Animation | null;
}

export class Floaters {
  private readonly slots: Slot[] = [];
  private next = 0;

  constructor(parent: HTMLElement = document.body) {
    for (let i = 0; i < FLOATERS.poolSize; i++) {
      const el = document.createElement('div');
      el.className = 'floater';
      el.hidden = true;
      parent.appendChild(el);
      this.slots.push({ el, key: '', animation: null });
    }
  }

  /** Masque tous les chiffres (vue d'édition). */
  clear(): void {
    for (const slot of this.slots) {
      slot.animation?.cancel();
      slot.animation = null;
      slot.key = '';
      slot.el.hidden = true;
    }
  }

  /** Affiche `text` à la position écran (px). Si un chiffre de la même `key` est encore visible, il est
   * relancé (texte et position mis à jour) ; sinon le plus ancien élément est réutilisé. */
  spawn(key: string, x: number, y: number, text: string, kind: FloaterKind): void {
    let slot = this.slots.find((sl) => sl.key === key && !sl.el.hidden);
    if (slot === undefined) {
      slot = this.slots[this.next];
      if (slot === undefined) return;
      this.next = (this.next + 1) % this.slots.length;
    }
    slot.key = key;
    slot.animation?.cancel();
    const { el } = slot;
    el.hidden = false;
    el.className = `floater floater-${kind}`;
    el.textContent = text;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    const rise = FLOATERS.risePx;
    const animation = el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.7)', opacity: 0 },
        {
          transform: `translate(-50%, calc(-50% - ${rise * 0.25}px)) scale(1.15)`,
          opacity: 1,
          offset: 0.15,
        },
        { transform: `translate(-50%, calc(-50% - ${rise}px)) scale(1)`, opacity: 0 },
      ],
      { duration: FLOATERS.durationMs, easing: 'ease-out' },
    );
    animation.onfinish = () => {
      el.hidden = true;
    };
    slot.animation = animation;
  }
}
