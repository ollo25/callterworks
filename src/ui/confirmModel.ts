// Achat d'un carrefour (C3, A5) en deux temps (fiche etape-09.md §1.3 et §3) : le 1er appui (clic, Entrée, A) annonce que l'autre
// nœud sera fermé jusqu'au recul ; le 2e, sur le même nœud, achète. Échap ou B annule. Pur, testable sans DOM.
import type { TreeNode } from '../data/tree.ts';

/** Un nœud demande confirmation quand il a un jumeau (`exclusiveWith`) : l'acheter ferme l'autre. */
export function needsConfirm(node: TreeNode): boolean {
  return node.exclusiveWith !== undefined;
}

export interface BuyStep {
  /** Le nœud en attente de confirmation après cet appui (null = aucun). */
  readonly armed: string | null;
  /** Le nœud à acheter maintenant (null = rien). */
  readonly buy: string | null;
}

/**
 * Un appui d'achat sur `node` (`canBuy` : achetable maintenant). Un nœud ordinaire s'achète tout de suite. Un carrefour s'arme
 * au 1er appui et s'achète au 2e ; un appui sur un autre nœud déplace ou retire l'attente. Un nœud pas achetable ne fait rien
 * et annule l'attente (le joueur a visé autre chose).
 */
export function pressBuy(armed: string | null, node: TreeNode, canBuy: boolean): BuyStep {
  if (!canBuy) return { armed: null, buy: null };
  if (!needsConfirm(node)) return { armed: null, buy: node.id };
  if (armed === node.id) return { armed: null, buy: node.id };
  return { armed: node.id, buy: null };
}

/** Échap ou B : annule l'attente s'il y en a une (`consumed` = la touche est utilisée, le panneau reste ouvert), sinon ferme le panneau. */
export function pressCancel(armed: string | null): { armed: null; consumed: boolean } {
  return { armed: null, consumed: armed !== null };
}

/** L'attente reste valable tant que le nœud est achetable et que le curseur est dessus. */
export function stillArmed(
  armed: string | null,
  cursor: string | null,
  canBuy: boolean,
): string | null {
  return armed !== null && armed === cursor && canBuy ? armed : null;
}
