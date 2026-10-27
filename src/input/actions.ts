// Actions unifiées : la souris et le clavier (plus tard la manette) produisent des actions ;
// le jeu ne lit jamais directement les événements.

export type Action =
  /** Clic principal : ouvre l'étage visé (vue 3D) ou pose la pièce choisie (vue d'édition). */
  | { type: 'select' }
  | { type: 'rotate' }
  | { type: 'remove' }
  | { type: 'exitEdit' }
  /** Lâche une bille bonus (Espace, ou clic sur le distributeur en vue 3D). */
  | { type: 'drop' }
  | { type: 'toggleMute' }
  /** Limite d'images suivante : 30, 60, illimité (touche F, ou bouton du HUD). */
  | { type: 'cycleFrameLimit' }
  /** Debug seulement (touche B) : ajoute DEBUG_LOAD_BALLS billes au jeu en cours ; ignorée sinon. */
  | { type: 'debugAddBalls' }
  /** Choix de la pièce à poser (0 = première de la palette). */
  | { type: 'selectPiece'; slot: number }
  /** Achat du HUD (boutons seulement dans le prototype ; manette plus tard). Agrandissement : étage
   * en cours d'édition, sinon le dernier. */
  | { type: 'buy'; item: ShopItem };

export type ShopItem = 'ball' | 'lift' | 'floor' | 'grid' | 'ring';

export interface InputHandlers {
  onAction(action: Action): void;
  /** Position du pointeur en coordonnées normalisées (−1 à 1), ou null s'il quitte le canvas. */
  onPointer(ndc: { x: number; y: number } | null): void;
}

/** Au-delà de ce déplacement (px) entre appui et relâchement, c'est un glisser (caméra), pas un clic. */
const CLICK_MAX_MOVE_PX = 5;

const KEYS: Record<string, Action> = {
  KeyR: { type: 'rotate' },
  Delete: { type: 'remove' },
  Backspace: { type: 'remove' },
  Escape: { type: 'exitEdit' },
  Space: { type: 'drop' },
  KeyM: { type: 'toggleMute' },
  KeyF: { type: 'cycleFrameLimit' },
  KeyB: { type: 'debugAddBalls' },
  Digit1: { type: 'selectPiece', slot: 0 },
  Digit2: { type: 'selectPiece', slot: 1 },
  Digit3: { type: 'selectPiece', slot: 2 },
  Digit4: { type: 'selectPiece', slot: 3 },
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
