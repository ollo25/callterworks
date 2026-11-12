// Règles de l'arbre de compétences (fiche arbre-de-competences.md §3) : état d'un nœud, achat possible, visibilité.
// Pur : lit seulement l'argent, les nœuds possédés et les compteurs d'événements (le `Game` en est une vue).
import { TREE, type ObjectiveEvent, type TreeNode } from '../data/tree.ts';
import type { Num } from './numbers.ts';

/** Ce que l'arbre lit d'une partie. */
export interface TreeView {
  readonly money: Num;
  readonly purchased: readonly string[];
  /** Nombre de fois que chaque événement d'objectif a eu lieu depuis le début de la partie. */
  readonly events: Readonly<Record<ObjectiveEvent, number>>;
}

/**
 * État d'un nœud, dans cet ordre de priorité :
 * `owned` acheté · `excluded` l'autre branche d'un carrefour est achetée · `locked` un parent manque · `objective`
 * l'objectif n'est pas rempli · `poor` achetable mais trop cher · `available` achetable maintenant.
 */
export type NodeState = 'owned' | 'excluded' | 'locked' | 'objective' | 'poor' | 'available';

export function ownsNode(view: TreeView, id: string): boolean {
  return view.purchased.includes(id);
}

/** Tous les parents du nœud sont possédés (un nœud sans parent est un fils de la racine). */
export function parentsOwned(view: TreeView, node: TreeNode): boolean {
  return node.parents.every((id) => ownsNode(view, id));
}

/** Avancement de l'objectif : fait / à faire (plafonné), ou null si le nœud n'a pas d'objectif. */
export function objectiveProgress(
  view: TreeView,
  node: TreeNode,
): { done: number; total: number } | null {
  const objective = node.objective;
  if (objective === undefined) return null;
  return { done: Math.min(view.events[objective.event], objective.count), total: objective.count };
}

export function objectiveDone(view: TreeView, node: TreeNode): boolean {
  const progress = objectiveProgress(view, node);
  return progress === null || progress.done >= progress.total;
}

export function nodeState(view: TreeView, node: TreeNode): NodeState {
  if (ownsNode(view, node.id)) return 'owned';
  if (node.exclusiveWith !== undefined && ownsNode(view, node.exclusiveWith)) return 'excluded';
  if (!parentsOwned(view, node)) return 'locked';
  if (!objectiveDone(view, node)) return 'objective';
  return view.money.gte(node.price) ? 'available' : 'poor';
}

/** Vrai si le nœud peut s'acheter maintenant (parents, objectif, carrefour, argent). */
export function canBuyNode(view: TreeView, node: TreeNode): boolean {
  return nodeState(view, node) === 'available';
}

/**
 * Vrai si seuls les pièces manquent peut-être : tous les parents sont possédés et le carrefour est libre (le nœud est
 * « achetable » au sens de la fiche, même si l'objectif n'est pas fini ou si l'on est trop pauvre).
 */
export function isOffered(view: TreeView, node: TreeNode): boolean {
  const state = nodeState(view, node);
  return state === 'objective' || state === 'poor' || state === 'available';
}

/** Les nœuds proposés (voir `isOffered`), dans l'ordre de l'arbre. */
export function offeredNodes(view: TreeView, tree: readonly TreeNode[] = TREE): TreeNode[] {
  return tree.filter((node) => isOffered(view, node));
}

/** Comment l'interface montre un nœud : en entier, en silhouette « ? » avec l'icône de sa nature, ou pas du tout. */
export type NodeVisibility = 'full' | 'silhouette' | 'hidden';

/**
 * Visibilité (fiche §3) : les enfants de tout nœud acheté ou achetable sont montrés en entier (nom, effet, prix, objectif) ;
 * leurs enfants en silhouette ; les objectifs lointains (`farGoal`) sont toujours montrés en entier.
 */
export function nodeVisibility(
  view: TreeView,
  node: TreeNode,
  tree: readonly TreeNode[] = TREE,
): NodeVisibility {
  if (node.farGoal === true || ownsNode(view, node.id) || node.parents.length === 0) return 'full';
  const byId = (id: string): TreeNode | undefined => tree.find((n) => n.id === id);
  const shown = (parent: TreeNode): boolean => ownsNode(view, parent.id) || isOffered(view, parent);
  const parents = node.parents.map(byId).filter((n): n is TreeNode => n !== undefined);
  if (parents.some(shown)) return 'full';
  const fullParent = (parent: TreeNode): boolean =>
    parent.parents.length === 0 ||
    parent.farGoal === true ||
    parent.parents.some((id) => {
      const grand = byId(id);
      return grand !== undefined && shown(grand);
    });
  return parents.some(fullParent) ? 'silhouette' : 'hidden';
}
