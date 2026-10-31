// Actions unifiées : la souris et le clavier (plus tard la manette) produisent des actions ;
// le jeu ne lit jamais directement les événements.

export type Action =
  /** Clic principal : ouvre l'étage visé (vue 3D) ou pose le mécanisme choisi (vue d'édition). */
  | { type: 'select' }
  | { type: 'rotate' }
  /** Miroir est ↔ ouest (touche T). */
  | { type: 'mirror' }
  | { type: 'remove' }
  | { type: 'exitEdit' }
  | { type: 'toggleMute' }
  /** Caméra qui suit la réaction, ou caméra libre (touche C, ou bouton du HUD). */
  | { type: 'toggleFollow' }
  /** Limite d'images suivante : 30, 60, illimité (touche F, ou bouton du HUD). */
  | { type: 'cycleFrameLimit' }
  /** Choix du mécanisme à poser (0 = premier de la palette). */
  | { type: 'selectMechanism'; slot: number }
  /** Achat du HUD (boutons seulement dans le prototype ; manette plus tard). Agrandissement : étage
   * en cours d'édition, sinon le dernier. */
  | { type: 'buy'; item: ShopItem };

export type ShopItem = 'unlock' | 'rearm' | 'floor' | 'grid';

export interface InputHandlers {
  onAction(action: Action): void;
  /** Position du pointeur en coordonnées normalisées (−1 à 1), ou null s'il quitte le canvas. */
  onPointer(ndc: { x: number; y: number } | null): void;
}

/** Au-delà de ce déplacement (px) entre appui et relâchement, c'est un glisser (caméra), pas un clic. */
const CLICK_MAX_MOVE_PX = 5;

const KEYS: Record<string, Action> = {
  KeyR: { type: 'rotate' },
  KeyT: { type: 'mirror' },
  Delete: { type: 'remove' },
  Backspace: { type: 'remove' },
  Escape: { type: 'exitEdit' },
  KeyM: { type: 'toggleMute' },
  KeyC: { type: 'toggleFollow' },
  KeyF: { type: 'cycleFrameLimit' },
  Digit1: { type: 'selectMechanism', slot: 0 },
  Digit2: { type: 'selectMechanism', slot: 1 },
  Digit3: { type: 'selectMechanism', slot: 2 },
  Digit4: { type: 'selectMechanism', slot: 3 },
  Digit5: { type: 'selectMechanism', slot: 4 },
  Digit6: { type: 'selectMechanism', slot: 5 },
};

/** Souris : clic gauche = select, Maj + clic gauche = remove, clic droit = rotate. */
export function bindMouseKeyboard(canvas: HTMLElement, h: InputHandlers): void {
  let down: { x: number; y: number } | null = null;

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    h.onPointer({
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: -((e.clientY - r.top) / r.height) * 2 + 1,
    });
  });
  canvas.addEventListener('pointerleave', () => h.onPointer(null));
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 0) down = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.button !== 0 || down === null) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > CLICK_MAX_MOVE_PX) return;
    h.onAction(e.shiftKey ? { type: 'remove' } : { type: 'select' });
  });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    h.onAction({ type: 'rotate' });
  });
  window.addEventListener('keydown', (e) => {
    const action = KEYS[e.code];
    if (action === undefined || e.repeat) return;
    if (e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    h.onAction(action);
  });
}
