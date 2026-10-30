// Panneau de l'édition d'étage (visible seulement en vue d'édition ; pièces et revenu : ui/hud.ts).
// Chaque bouton envoie une action, comme le clavier et la souris.
import { formatSeconds } from '../core/timing.ts';
import type { EditResult } from '../core/edit.ts';
import { mechanismCost } from '../core/economy.ts';
import { MECHANISMS } from '../data/mechanisms.ts';
import type { BreakPoint } from '../core/machine.ts';
import { EDIT_BROKEN, EDIT_BROKEN_OTHER, EDIT_COMPLETE, MECHANISM_NAMES } from '../data/texts.ts';
import { formatCost } from '../core/numbers.ts';
import type { GameState } from '../core/state.ts';
import type { Action } from '../input/actions.ts';
import type { FloorEditor } from '../render/editor.ts';

const MESSAGES: Record<EditResult, string> = {
  ok: '',
  noFloor: 'Étage introuvable.',
  outOfGrid: 'Hors de la grille.',
  occupied: 'Case occupée : supprimez le mécanisme d’abord.',
  empty: 'Aucun mécanisme sur cette case.',
  notPlaceable: 'Ce mécanisme ne se pose pas encore.',
  tooPoor: 'Pas assez de pièces.',
};

const HELP =
  'Clic : poser · Clic droit ou R : tourner · Maj + clic ou Suppr : supprimer · 1 à 6 : mécanisme · T : miroir · Échap : retour';

export class EditPanel {
  private readonly root = document.createElement('div');
  private readonly title = document.createElement('div');
  private readonly buttons: HTMLButtonElement[] = [];
  private readonly info = document.createElement('div');
  private readonly message = document.createElement('div');
  private readonly status = document.createElement('div');
  private last = '';

  constructor(
    private readonly editor: FloorEditor,
    onAction: (a: Action) => void,
    /** Où la chaîne casse (core/machine.ts), null si la lampe est atteinte. */
    private readonly broken: () => BreakPoint | null,
  ) {
    this.root.className = 'edit-panel';
    const pieces = document.createElement('div');
    pieces.className = 'edit-pieces';
    editor.palette.forEach((_, slot) => {
      const b = document.createElement('button');
      b.addEventListener('click', () => onAction({ type: 'selectMechanism', slot }));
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
    this.status.className = 'edit-status';
    this.root.append(this.title, pieces, this.info, this.status, this.message, help, back);
    this.root.hidden = true;
    document.body.appendChild(this.root);
  }

  /** À chaque image ; ne touche au DOM que si le contenu change. */
  update(state: GameState): void {
    const e = this.editor;
    const brokenAt = this.broken();
    const costs = e.palette.map((id) => formatCost(mechanismCost(state, id)));
    const key = [
      e.floor,
      e.slot,
      e.rotation,
      e.mirror,
      e.lastResult,
      e.hovered?.x,
      e.hovered?.y,
      brokenAt?.floor,
      brokenAt?.x,
      brokenAt?.y,
      ...costs,
    ].join('|');
    if (key === this.last) return;
    this.last = key;

    this.root.hidden = e.floor === null;
    if (e.floor === null) return;
    this.title.textContent = `Étage ${e.floor + 1}`;
    e.palette.forEach((id, slot) => {
      const b = this.buttons[slot];
      if (b === undefined) return;
      b.textContent = `${slot + 1} · ${MECHANISM_NAMES[id]} ${formatSeconds(MECHANISMS[id].durationTicks)} s · ${costs[slot] ?? ''}`;
      b.classList.toggle('active', slot === e.slot);
    });
    const cell = e.hovered === null ? '—' : `${e.hovered.x}, ${e.hovered.y}`;
    const selected = e.selected;
    const chosen =
      selected === undefined
        ? ''
        : `${MECHANISM_NAMES[selected]} : ${formatSeconds(MECHANISMS[selected].durationTicks)} s · `;
    this.info.textContent = `${chosen}Rotation : ${e.rotation * 90}°${e.mirror ? ' · miroir' : ''} · Case : ${cell}`;
    const situation =
      brokenAt === null
        ? EDIT_COMPLETE
        : brokenAt.floor === e.floor
          ? EDIT_BROKEN
          : EDIT_BROKEN_OTHER.replace('{n}', String(brokenAt.floor + 1));
    this.message.textContent = e.lastResult === null ? '' : MESSAGES[e.lastResult];
    this.status.textContent = situation;
  }
}
