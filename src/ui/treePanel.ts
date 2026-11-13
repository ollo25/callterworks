// Panneau de l'arbre (fiche arbre-de-competences.md §3) : un bouton « Arbre » en bas à droite, et un panneau à droite qui
// montre tous les nœuds visibles. Le jeu continue pendant qu'il est ouvert. Dessine `treeModel.ts` ; ne modifie jamais la
// partie : un achat part comme commande (`buy`). Les cartes sont créées une fois et mises à jour sur place (un clic ne se perd
// pas quand l'argent change entre l'appui et le relâchement).
// Quatre états lisibles SANS la couleur : acheté (coche + « Acheté », contour moyen), achetable (contour plein et épais,
// « Acheter »), trop cher (contour fin, « encore N »), objectif ou parent manquant (contour pointillé, texte, barre) ;
// enfants cachés = silhouette « ? » avec la lettre de leur nature en cadre.
import { canBuyNode } from '../core/tree.ts';
import { copeaux, listedNodes, type Command, type Game } from '../core/game.ts';
import { TEXTS } from '../data/texts.ts';
import { nodeById } from '../data/tree.ts';
import type { UiCommand } from '../input/tree.ts';
import { needsConfirm, pressBuy, pressCancel, stillArmed } from './confirmModel.ts';
import {
  buildTreeModel,
  countAvailable,
  focusColumns,
  moveCursor,
  type CardModel,
  type Direction,
  type TreeModel,
} from './treeModel.ts';

interface CardView {
  readonly root: HTMLElement;
  readonly mark: HTMLElement;
  readonly shortcut: HTMLElement;
  readonly nature: HTMLElement;
  readonly name: HTMLElement;
  readonly price: HTMLElement;
  readonly effect: HTMLElement;
  readonly status: HTMLElement;
  readonly bar: HTMLElement;
  readonly fill: HTMLElement;
  readonly path: HTMLElement;
  readonly fork: HTMLElement;
  /** Dernier modèle écrit (on ne touche au DOM que si ça change). */
  shown: string;
}

export interface TreePanel {
  /** Le panneau (à poser dans l'interface) et le bouton qui l'ouvre. */
  readonly panel: HTMLElement;
  readonly button: HTMLButtonElement;
  update(game: Game): void;
  isOpen(): boolean;
  setOpen(open: boolean): void;
  /** Commande du clavier ou de la manette (voir `input/tree.ts`). */
  command(command: UiCommand): void;
  /**
   * Touche 1, 2 ou 3 (nœud n° `position` de la liste minimale) : un carrefour ne s'achète jamais en un appui (le panneau s'ouvre et
   * demande confirmation) ; renvoie vrai si la touche est traitée ici (le jeu ne doit pas acheter).
   */
  shortcutBuy(position: number): boolean;
  /** Rectangle écran où tamponner « Acheté » : la carte du nœud si le panneau est ouvert, sinon le bouton. */
  anchorFor(id: string): DOMRect;
  dispose(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

function setShown(node: HTMLElement, visible: boolean): void {
  node.style.display = visible ? '' : 'none';
}

export function createTreePanel(onAction: (command: Command) => void): TreePanel {
  const panel = el('div', 'tree-panel');
  const head = el('div', 'tree-head');
  const title = el('h2', 'tree-title', TEXTS.treeTitle);
  const closeButton = el('button', 'tree-close', `${TEXTS.treeClose} [${TEXTS.keyTree}]`);
  closeButton.type = 'button';
  closeButton.tabIndex = -1;
  closeButton.addEventListener('mousedown', (e) => e.preventDefault());
  head.append(title, closeButton);
  const body = el('div', 'tree-body');
  const keys = el('div', 'tree-keys', TEXTS.treeKeys);
  panel.append(head, body, keys);

  const button = el('button', 'tree-button');
  button.type = 'button';
  button.tabIndex = -1;
  button.addEventListener('mousedown', (e) => e.preventDefault());
  const buttonName = el('span', undefined, `[${TEXTS.keyTree}] ${TEXTS.treeButton}`);
  const buttonSub = el('span', 'sub');
  button.append(buttonName, buttonSub);

  let open = false;
  let model: TreeModel | null = null;
  let cursor: string | null = null;
  let layoutKey = '';
  let buildKey = '';
  let lastGame: Game | null = null;
  /** Carrefour dont le 1er appui est fait : il attend le 2e (voir `confirmModel.ts`). */
  let armed: string | null = null;
  const views = new Map<string, CardView>();
  const cardsById = new Map<string, CardModel>();

  function viewOf(id: string): CardView {
    const known = views.get(id);
    if (known !== undefined) return known;
    const root = el('div', 'tree-card');
    root.setAttribute('role', 'button');
    const mark = el('span', 'mark');
    const shortcut = el('span', 'shortcut');
    const nature = el('span', 'nature');
    const name = el('span', 'name');
    const price = el('span', 'price');
    const top = el('div', 'top');
    top.append(mark, shortcut, nature, name, price);
    const effect = el('div', 'effect');
    const path = el('div', 'path');
    const fork = el('div', 'fork');
    const status = el('div', 'status');
    const bar = el('div', 'bar');
    const fill = el('span', 'fill');
    bar.append(fill);
    root.append(top, effect, fork, path, status, bar);
    root.addEventListener('pointerenter', () => {
      cursor = id;
      paintCursor();
      checkArmed();
    });
    root.addEventListener('click', () => {
      cursor = id;
      paintCursor();
      buyCursor();
    });
    const view: CardView = {
      root,
      mark,
      shortcut,
      nature,
      name,
      price,
      effect,
      status,
      bar,
      fill,
      path,
      fork,
      shown: '',
    };
    views.set(id, view);
    return view;
  }

  function paintCard(view: CardView, card: CardModel): void {
    const key = `${card.kind}|${card.state}|${card.name}|${card.price}|${card.status}|${card.progress ?? ''}|${card.shortcut ?? ''}|${card.nested ? 1 : 0}|${card.path ?? ''}|${card.effect}|${card.fork ?? ''}|${card.armed ? 1 : 0}`;
    if (key === view.shown) return;
    view.shown = key;
    const silhouette = card.kind === 'silhouette';
    view.root.className = `tree-card st-${card.state}${silhouette ? ' sil' : ''}${card.nested ? ' nested' : ''}${card.kind === 'soon' ? ' far' : ''}${card.armed ? ' armed' : ''}`;
    view.root.setAttribute('aria-disabled', card.state === 'available' ? 'false' : 'true');
    setText(view.shortcut, card.shortcut === null ? '' : `[${card.shortcut}]`);
    setShown(view.shortcut, card.shortcut !== null);
    setText(view.nature, card.nature);
    view.nature.title = card.natureName;
    // La lettre de la nature n'est écrite que sur les silhouettes (c'est tout ce qu'on en sait) ; en entier, elle est en infobulle.
    setShown(view.nature, silhouette);
    setText(view.name, silhouette ? `${card.name} ${card.natureName}` : card.name);
    setText(view.price, card.price);
    setText(view.effect, card.effect);
    setShown(view.effect, card.effect !== '');
    setText(view.fork, card.fork ?? '');
    setShown(view.fork, card.fork !== null);
    setText(view.path, card.path ?? '');
    setShown(view.path, card.path !== null);
    setText(view.status, card.status);
    setShown(view.status, card.status !== '');
    setShown(view.bar, card.progress !== null);
    if (card.progress !== null) view.fill.style.width = `${card.progress}%`;
  }

  function paintCursor(): void {
    for (const [id, view] of views) {
      const on = open && id === cursor;
      view.root.classList.toggle('cursor', on);
      setText(view.mark, on ? TEXTS.nodeCursor : '');
      setShown(view.mark, on);
    }
  }

  /** Recrée l'empilement des sections quand les cartes montrées changent (les cartes elles-mêmes sont réutilisées). */
  function layout(next: TreeModel): void {
    const key = next.columns
      .map((column) =>
        column
          .map((s) => `${s.id}:${s.cards.map((c) => `${c.id}${c.kind[0]}`).join(',')}`)
          .join(';'),
      )
      .join('/');
    if (key === layoutKey) return;
    layoutKey = key;
    body.replaceChildren(
      ...next.columns.map((column) => {
        const col = el('div', 'tree-col');
        for (const section of column) {
          const box = el('div', 'tree-section');
          box.append(el('h3', undefined, section.title));
          for (const card of section.cards) box.append(viewOf(card.id).root);
          col.append(box);
        }
        return col;
      }),
    );
  }

  function firstUseful(next: TreeModel): string | null {
    const ids = focusColumns(next).flat();
    return ids.find((id) => cardsById.get(id)?.state === 'available') ?? ids[0] ?? null;
  }

  function refresh(game: Game): void {
    const next = buildTreeModel(game, undefined, armed);
    model = next;
    cardsById.clear();
    for (const column of next.columns) {
      for (const section of column) for (const card of section.cards) cardsById.set(card.id, card);
    }
    layout(next);
    for (const [id, card] of cardsById) paintCard(viewOf(id), card);
    if (cursor === null || !cardsById.has(cursor)) cursor = firstUseful(next);
    paintCursor();
  }

  /** Redessine tout de suite (le curseur ou l'attente d'un carrefour vient de changer). */
  function redraw(): void {
    if (open && lastGame !== null) {
      buildKey = '';
      refresh(lastGame);
    }
  }

  /** L'attente n'a de sens que sur la carte visée, tant qu'elle est achetable. */
  function checkArmed(): void {
    const node = cursor === null ? undefined : nodeById(cursor);
    const can = node !== undefined && lastGame !== null && canBuyNode(lastGame, node);
    const kept = stillArmed(armed, cursor, can);
    if (kept !== armed) {
      armed = kept;
      redraw();
    }
  }

  function buyCursor(): void {
    if (cursor === null || lastGame === null) return;
    const node = nodeById(cursor);
    if (node === undefined) return;
    const step = pressBuy(armed, node, canBuyNode(lastGame, node));
    const changed = step.armed !== armed;
    armed = step.armed;
    if (step.buy !== null) onAction({ kind: 'buy', id: step.buy });
    if (changed) redraw();
  }

  function setOpen(next: boolean): void {
    if (next === open) return;
    open = next;
    if (!open) armed = null;
    panel.classList.toggle('open', open);
    button.setAttribute('aria-pressed', open ? 'true' : 'false');
    if (open && lastGame !== null) {
      buildKey = '';
      refresh(lastGame);
      cursor = model === null ? null : firstUseful(model);
    }
    paintCursor();
  }

  closeButton.addEventListener('click', () => {
    armed = null;
    setOpen(false);
  });
  button.addEventListener('click', () => setOpen(!open));

  function scrollToCursor(): void {
    if (cursor === null) return;
    views.get(cursor)?.root.scrollIntoView({ block: 'nearest' });
  }

  return {
    panel,
    button,
    update(game: Game): void {
      lastGame = game;
      // Rien n'est redessiné tant que l'argent, les achats et les objectifs ne changent pas.
      const key = `${game.money.toString()}|${game.purchased.length}|${game.events.peek}|${game.events.deliver}|${game.events.vitrine}|${copeaux(game)}|${armed ?? ''}`;
      if (open) {
        if (key !== buildKey) {
          buildKey = key;
          refresh(game);
        }
      }
      // Le bouton dit combien de nœuds s'achètent maintenant (le modèle complet n'est calculé que panneau ouvert).
      const count = countAvailable(game);
      const sub = count > 0 ? `${count} ${TEXTS.treeToBuy}` : TEXTS.treeNothingToBuy;
      setText(buttonSub, sub);
      button.classList.toggle('affordable', count > 0);
    },
    isOpen: () => open,
    setOpen,
    command(command: UiCommand): void {
      switch (command) {
        case 'treeToggle':
          setOpen(!open);
          return;
        case 'treeClose':
          // Échap / B : d'abord annuler la confirmation d'un carrefour, ensuite seulement fermer le panneau.
          if (pressCancel(armed).consumed) {
            armed = null;
            redraw();
          } else setOpen(false);
          return;
        case 'treeBuy':
          if (open) buyCursor();
          return;
        case 'treeUp':
        case 'treeDown':
        case 'treeLeft':
        case 'treeRight': {
          if (!open || model === null) return;
          const direction: Direction = command.slice(4).toLowerCase() as Direction;
          cursor = moveCursor(model, cursor, direction);
          paintCursor();
          checkArmed();
          scrollToCursor();
        }
      }
    },
    shortcutBuy(position: number): boolean {
      if (lastGame === null) return false;
      const node = listedNodes(lastGame)[position];
      if (node === undefined || !needsConfirm(node) || !canBuyNode(lastGame, node)) return false;
      if (!open) setOpen(true);
      cursor = node.id;
      buyCursor();
      paintCursor();
      scrollToCursor();
      return true;
    },
    anchorFor(id: string): DOMRect {
      const view = views.get(id);
      if (open && view !== undefined && view.root.isConnected)
        return view.root.getBoundingClientRect();
      return button.getBoundingClientRect();
    },
    dispose(): void {
      panel.remove();
      button.remove();
    },
  };
}
