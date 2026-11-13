// Modèle du panneau de l'arbre (fiche arbre-de-competences.md §3), pur : ce que chaque carte doit dire pour l'état de la partie,
// et comment un curseur (clavier, manette) se déplace de carte en carte. Aucun DOM ici : `treePanel.ts` le dessine.
// Règle d'or 8 : chaque état s'écrit en mots (`status`), jamais la couleur seule.
import { listedNodes, type Game } from '../core/game.ts';
import { formatNum, num } from '../core/numbers.ts';
import { nodeState, nodeVisibility, objectiveProgress, type NodeState } from '../core/tree.ts';
import { KEYS } from '../data/controls.ts';
import { TEXTS } from '../data/texts.ts';
import { copeauxLines } from './showcaseModel.ts';
import {
  FAR_GOALS,
  GRANDE_ID,
  nodeById,
  PLANNED_NAMES,
  POUPEE_DU_MONDE_ID,
  TREE,
  TREE_COLUMNS,
  type FarGoal,
  type Nature,
  type TreeNode,
  type TreeSection,
} from '../data/tree.ts';

/** Ce que la carte montre : un nœud en entier, une silhouette « ? », ou un objectif lointain pas encore dans le jeu. */
export type CardKind = 'node' | 'silhouette' | 'soon';

/** Les 4 apparences de la fiche §3 : acheté, achetable, trop cher (objectif et parent manquant en font partie), caché. */
export type CardState = NodeState | 'soon';

export interface CardModel {
  readonly id: string;
  readonly kind: CardKind;
  readonly state: CardState;
  /** Nom du nœud (« ? » pour une silhouette). */
  readonly name: string;
  readonly nature: Nature;
  readonly natureName: string;
  readonly effect: string;
  /** Prix en pièces écrit (« 70 »), vide pour un nœud acheté, une silhouette ou un objectif pas encore dans le jeu. */
  readonly price: string;
  /** L'état en toutes lettres : « ✓ Acheté », « Acheter », « encore 30 », « Objectif : … (1/3) », « Après : Loupe »… */
  readonly status: string;
  /** Avancement de l'objectif en pourcents (0 à 100), ou null s'il n'y a pas d'objectif à remplir. */
  readonly progress: number | null;
  /** Raccourci clavier « 1 » à « 3 » (les trois premiers nœuds proposés), ou null. */
  readonly shortcut: string | null;
  /** Le nœud a pour parent un autre nœud de la même section : la carte est décalée. */
  readonly nested: boolean;
  /** Chemin d'un objectif lointain (« Chemin : Peinture dorée ··· La Grande »), sinon null. */
  readonly path: string | null;
  /** Carrefour pas encore choisi : « ⇄ Carrefour : un seul des deux… » ; sinon null. */
  readonly fork: string | null;
  /** Carrefour en attente de confirmation (1er appui fait) : la carte dit ce que le 2e appui fait. */
  readonly armed: boolean;
}

export interface SectionModel {
  readonly id: TreeSection;
  readonly title: string;
  readonly cards: readonly CardModel[];
}

export interface TreeModel {
  /** Deux colonnes (data/tree.ts `TREE_COLUMNS`), chacune une pile de sections. */
  readonly columns: readonly (readonly SectionModel[])[];
  /** Nombre de nœuds achetables maintenant (le bouton « Arbre » l'écrit). */
  readonly availableCount: number;
  /** Texte qui change dès qu'une carte change : le panneau ne se redessine que si elle change. */
  readonly signature: string;
}

function shortcutOf(game: Game): Map<string, string> {
  const out = new Map<string, string>();
  listedNodes(game)
    .slice(0, KEYS.buy.length)
    .forEach((node, i) => out.set(node.id, String(i + 1)));
  return out;
}

/** Le nom d'un nœud de `tree` (ou d'un nœud annoncé qui n'existe pas encore). */
function nameIn(tree: readonly TreeNode[], id: string): string {
  return tree.find((n) => n.id === id)?.name ?? PLANNED_NAMES[id] ?? id;
}

function missingParents(game: Game, node: TreeNode, tree: readonly TreeNode[]): string[] {
  return node.parents.filter((id) => !game.purchased.includes(id)).map((id) => nameIn(tree, id));
}

/** Phrase d'état d'un nœud (voir `CardModel.status`). */
function statusOf(game: Game, node: TreeNode, state: NodeState, tree: readonly TreeNode[]): string {
  switch (state) {
    case 'owned':
      // Un carrefour dit « Choisi » (l'autre est fermé), pas « Acheté ».
      return node.exclusiveWith === undefined ? TEXTS.nodeOwned : TEXTS.forkChosen;
    case 'available':
      return TEXTS.shopBuy;
    case 'poor':
      return `${TEXTS.shopMissing} ${formatNum(num(node.price).sub(game.money))}`;
    case 'objective': {
      const goal = objectiveProgress(game, node);
      const text = node.objective?.text ?? '';
      return goal === null ? text : `${TEXTS.nodeGoal} ${text} (${goal.done}/${goal.total})`;
    }
    case 'locked':
      return `${TEXTS.nodeAfter} ${missingParents(game, node, tree).join(', ')}`;
    case 'excluded': {
      const other = node.exclusiveWith === undefined ? '' : nameIn(tree, node.exclusiveWith);
      return `${TEXTS.nodeExcluded} ${other} ${TEXTS.forkClosedSuffix}`.trim();
    }
  }
}

function nodeCard(
  game: Game,
  node: TreeNode,
  shortcut: string | null,
  nested: boolean,
  path: string | null,
  tree: readonly TreeNode[],
  armed = false,
): CardModel {
  const state = nodeState(game, node);
  const goal = objectiveProgress(game, node);
  const open = state !== 'owned' && state !== 'excluded';
  const confirming = armed && state === 'available' && node.exclusiveWith !== undefined;
  return {
    id: node.id,
    kind: 'node',
    state,
    name: node.name,
    nature: node.nature,
    natureName: TEXTS.natures[node.nature],
    effect: node.effect,
    price: state === 'owned' ? '' : formatNum(num(node.price)),
    status: confirming
      ? `${TEXTS.forkConfirm} · ${TEXTS.forkConfirmKeys}`
      : statusOf(game, node, state, tree),
    progress:
      state === 'objective' && goal !== null ? Math.floor((goal.done / goal.total) * 100) : null,
    shortcut,
    nested,
    path,
    fork: open && !confirming && node.exclusiveWith !== undefined ? TEXTS.forkHint : null,
    armed: confirming,
  };
}

function silhouetteCard(node: TreeNode, nested: boolean): CardModel {
  return {
    id: node.id,
    kind: 'silhouette',
    state: 'locked',
    name: TEXTS.nodeUnknown,
    nature: node.nature,
    natureName: TEXTS.natures[node.nature],
    effect: '',
    price: '',
    status: TEXTS.nodeUnknownHint,
    progress: null,
    shortcut: null,
    nested,
    path: null,
    fork: null,
    armed: false,
  };
}

/**
 * Condition de la carte verrouillée de la Grande du HUD : « Après : Peinture dorée » pour la 1re (les parents de A3 pas encore
 * possédés), « Après : la Grande en cours » pour les suivantes (offertes à la fin de la précédente).
 */
export function grandeLockText(game: Game): string {
  const node = nodeById(GRANDE_ID);
  const missing =
    game.grande.bought === 0 && node !== undefined
      ? node.parents
          .filter((id) => !game.purchased.includes(id))
          .map((id) => nodeById(id)?.name ?? id)
      : [];
  const names = missing.length > 0 ? missing.join(', ') : TEXTS.grandeAfterCurrent;
  return `${TEXTS.nodeAfter} ${names}`;
}

/** Le chemin vers un objectif lointain : les nœuds à avoir avant lui, séparés par des points (le contour de la carte est pointillé aussi). */
function farPath(goal: FarGoal): string {
  const names = goal.parents.map(
    (id) =>
      nodeById(id)?.name ?? PLANNED_NAMES[id] ?? FAR_GOALS.find((g) => g.id === id)?.name ?? id,
  );
  return `${TEXTS.farPath} ${names.join(TEXTS.farPathSep)}`;
}

function farCard(
  game: Game,
  goal: FarGoal,
  shortcuts: Map<string, string>,
  armed: string | null,
): CardModel {
  const node = goal.node === undefined ? undefined : nodeById(goal.node);
  if (node !== undefined) {
    // Le chemin dit déjà ce qui manque : pas de « Après : … » en plus tant que le nœud est verrouillé.
    const card = nodeCard(
      game,
      node,
      shortcuts.get(node.id) ?? null,
      false,
      farPath(goal),
      TREE,
      armed === node.id,
    );
    return card.state === 'locked'
      ? { ...card, effect: goal.effect, status: '' }
      : { ...card, effect: goal.effect };
  }
  return {
    id: goal.id,
    kind: 'soon',
    state: 'soon',
    name: goal.name,
    nature: goal.nature,
    natureName: TEXTS.natures[goal.nature],
    // Pas encore dans le jeu : « Bientôt » à la place du prix, et son chemin. La Poupée du monde dit les copeaux comptés (aucun bouton).
    effect: goal.id === POUPEE_DU_MONDE_ID ? copeauxLines(game).join('\n') : '',
    price: TEXTS.nodeSoon,
    status: '',
    progress: null,
    shortcut: null,
    nested: false,
    path: farPath(goal),
    fork: null,
    armed: false,
  };
}

/** Les cartes d'une branche : nœuds visibles (en entier ou en silhouette), jamais ceux que `nodeVisibility` cache. */
function branchCards(
  game: Game,
  branch: TreeSection,
  shortcuts: Map<string, string>,
  tree: readonly TreeNode[],
  armed: string | null,
): CardModel[] {
  const out: CardModel[] = [];
  for (const node of tree) {
    if (node.branch !== branch || node.farGoal === true) continue;
    const visibility = nodeVisibility(game, node, tree);
    if (visibility === 'hidden') continue;
    const nested = node.parents.some((id) => tree.find((n) => n.id === id)?.branch === branch);
    out.push(
      visibility === 'silhouette'
        ? silhouetteCard(node, nested)
        : nodeCard(
            game,
            node,
            shortcuts.get(node.id) ?? null,
            nested,
            null,
            tree,
            armed === node.id,
          ),
    );
  }
  return out;
}

/** Nombre de nœuds achetables maintenant (le bouton « Arbre » l'écrit, même panneau fermé). */
export function countAvailable(game: Game, tree: readonly TreeNode[] = TREE): number {
  let count = 0;
  for (const node of tree) if (nodeState(game, node) === 'available') count++;
  return count;
}

/** Le modèle du panneau pour l'état de la partie (`tree` : l'arbre à montrer, `TREE` dans le jeu ; les tests en fournissent un autre). */
export function buildTreeModel(
  game: Game,
  tree: readonly TreeNode[] = TREE,
  armed: string | null = null,
): TreeModel {
  const shortcuts = shortcutOf(game);
  const availableCount = countAvailable(game, tree);
  const parts: string[] = [];
  const columns = TREE_COLUMNS.map((column) =>
    column.map((section): SectionModel => {
      const cards =
        section === 'far'
          ? FAR_GOALS.map((goal) => farCard(game, goal, shortcuts, armed))
          : branchCards(game, section, shortcuts, tree, armed);
      const title = section === 'far' ? TEXTS.farGoalsTitle : TEXTS.branches[section];
      for (const c of cards) {
        parts.push(
          `${c.id}:${c.kind}:${c.state}:${c.status}:${c.progress ?? ''}:${c.shortcut ?? ''}:${c.effect}`,
        );
      }
      return { id: section, title, cards };
    }),
  );
  return { columns, availableCount, signature: parts.join('|') };
}

/** Une carte sur laquelle le curseur peut se poser : un nœud en entier (jamais une silhouette ni un objectif pas encore dans le jeu). */
export function focusable(card: CardModel): boolean {
  return card.kind === 'node';
}

/** Les identifiants où le curseur peut aller, par colonne, de haut en bas. */
export function focusColumns(model: TreeModel): string[][] {
  return model.columns.map((column) =>
    column.flatMap((section) => section.cards.filter(focusable).map((card) => card.id)),
  );
}

export type Direction = 'up' | 'down' | 'left' | 'right';

/**
 * Où va le curseur. Haut / bas : la carte voisine de la colonne (il s'arrête aux bouts). Gauche / droite : l'autre colonne,
 * à la même place ou à la dernière carte si elle est plus courte. Sans curseur valide, il se pose sur la première carte.
 */
export function moveCursor(
  model: TreeModel,
  cursor: string | null,
  direction: Direction,
): string | null {
  const columns = focusColumns(model);
  let col = columns.findIndex((ids) => cursor !== null && ids.includes(cursor));
  if (col < 0) {
    const first = columns.findIndex((ids) => ids.length > 0);
    return first < 0 ? null : columns[first]![0]!;
  }
  const row = columns[col]!.indexOf(cursor!);
  if (direction === 'up') return columns[col]![Math.max(0, row - 1)]!;
  if (direction === 'down') return columns[col]![Math.min(columns[col]!.length - 1, row + 1)]!;
  const step = direction === 'left' ? -1 : 1;
  let next = col + step;
  while (next >= 0 && next < columns.length && columns[next]!.length === 0) next += step;
  if (next < 0 || next >= columns.length) return cursor;
  col = next;
  return columns[col]![Math.min(row, columns[col]!.length - 1)]!;
}
