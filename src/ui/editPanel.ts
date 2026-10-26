// Panneau provisoire de l'édition d'étage (le vrai HUD arrive à l'étape 10).
// Chaque bouton envoie une action, comme le clavier et la souris.
import type { EditResult } from '../core/edit.ts';
import { pieceCost, type BuyablePieceId } from '../core/economy.ts';
import { formatNum } from '../core/numbers.ts';
import type { GameState } from '../core/state.ts';
import type { Action } from '../input/actions.ts';
import type { FloorEditor } from '../render/editor.ts';

const LABELS: Record<BuyablePieceId, string> = {
  rail: 'Rail',
  virage: 'Virage',
  anneau: 'Anneau doré',
  diviseur: 'Diviseur',
};

const MESSAGES: Record<EditResult, string> = {
  ok: '',
  noFloor: 'Étage introuvable.',
  outOfGrid: 'Hors de la grille.',
  occupied: 'Case occupée : supprimez la pièce d’abord.',
  empty: 'Aucune pièce sur cette case.',
  notPlaceable: 'Cette pièce ne se pose pas.',
  tooPoor: 'Pas assez de pièces.',
};

const HELP =
  'Clic : poser · Clic droit ou R : tourner · Maj + clic ou Suppr : supprimer · 1 à 4 : pièce · Échap : retour';

export class EditPanel {
  private readonly root = document.createElement('div');
  private readonly coins = document.createElement('div');
  private readonly edit = document.createElement('div');
  private readonly title = document.createElement('div');
  private readonly buttons: HTMLButtonElement[] = [];
  private readonly info = document.createElement('div');
  private readonly message = document.createElement('div');
  private last = '';

  constructor(
    private readonly editor: FloorEditor,
    onAction: (a: Action) => void,
  ) {
    this.root.className = 'edit-panel';
    const pieces = document.createElement('div');
    pieces.className = 'edit-pieces';
    editor.palette.forEach((_, slot) => {
      const b = document.createElement('button');
      b.addEventListener('click', () => onAction({ type: 'selectPiece', slot }));
      this.buttons.push(b);
      pieces.appendChild(b);
    });
    const back = document.createElement('button');
    back.textContent = 'Retour à la vue 3D (Échap)';
    back.addEventListener('click', () => onAction({ type: 'exitEdit' }));
    const help = document.createElement('div');
    help.className = 'edit-help';
    help.textContent = HELP;
    this.message.className = 'edit-message';
    this.edit.append(this.title, pieces, this.info, this.message, help, back);
    this.root.append(this.coins, this.edit);
    document.body.appendChild(this.root);
  }

  /** À chaque image ; ne touche au DOM que si le contenu change. */
  update(state: GameState): void {
    const e = this.editor;
    const costs = e.palette.map((id) => formatNum(pieceCost(state, id)));
    const key = [
      formatNum(state.coins),
      e.floor,
      e.slot,
      e.rotation,
      e.lastResult,
      e.hovered?.x,
      e.hovered?.y,
      ...costs,
    ].join('|');
    if (key === this.last) return;
    this.last = key;

    this.coins.textContent = `Pièces : ${formatNum(state.coins)}`;
    if (e.floor === null) {
      this.coins.textContent += ' · Cliquez sur un étage pour le modifier';
      this.edit.hidden = true;
      return;
    }
    this.edit.hidden = false;
    this.title.textContent = `Étage ${e.floor + 1}`;
    e.palette.forEach((id, slot) => {
      const b = this.buttons[slot];
      if (b === undefined) return;
      b.textContent = `${slot + 1} · ${LABELS[id]} (${costs[slot] ?? ''})`;
      b.classList.toggle('active', slot === e.slot);
    });
    const cell = e.hovered === null ? '—' : `${e.hovered.x}, ${e.hovered.y}`;
    this.info.textContent = `Rotation : ${e.rotation * 90}° · Case : ${cell}`;
    this.message.textContent = e.lastResult === null ? '' : MESSAGES[e.lastResult];
  }
}
