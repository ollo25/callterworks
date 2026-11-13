// Ce que dit l'interface d'une poupée qu'on pourrait garder (RG1, fiche arbre-de-competences.md, « Révision étape 8 ») :
// un client la paiera-t-il, et jusqu'à combien. Pur, testable sans DOM.
import { isGrande, type Slot } from '../core/game.ts';
import { demandOf, fillsOrder, type Order } from '../core/orders.ts';
import { frDecimal, TEXTS } from '../data/texts.ts';

/**
 * La ligne sous le bouton « Garder » et sous chaque poupée du coin : « Un client la paiera jusqu'à × 2,5 » si une commande de
 * la table normale la remplit, sinon « ∅ Aucun client ne demande la couche 3 ». La Grande et ses poupées intérieures : « ∅ ».
 * Avec « Clients patients » (C3a) la commande suivante est connue (`next`) : si elle veut cette poupée, la ligne le dit
 * (« Le client suivant la paiera × 2,5 »), c'est ce qui fait de la garde un plan.
 */
export function keepHintText(slot: Slot, hurried = false, next: Order | null = null): string {
  if (isGrande(slot)) return TEXTS.keepNoneGrande;
  if (next !== null && fillsOrder(next, slot.doll, false)) {
    return `${TEXTS.keepNextPays} ${frDecimal(next.mult)}`;
  }
  const mult = demandOf(slot.doll, hurried);
  if (mult === null) return `${TEXTS.keepNone} ${slot.doll.layer}`;
  return `${TEXTS.keepDemand} ${TEXTS.orderTimes} ${frDecimal(mult)}`;
}
