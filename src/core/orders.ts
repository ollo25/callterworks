// Commandes de clients (fiche docs/mecaniques/commandes.md) : tirage déterministe et correspondance. Pur.
// Le tirage a son propre flux (graine mêlée à `ORDERS.seedSalt`) : acheter le carnet ne change jamais les poupées.
import { ORDERS, type OrderSpec } from '../data/balance.ts';
import { createRng, deriveSeed } from './rng.ts';

/** Une commande tirée : sa fiche (couche, note minimale, multiplicateur, peinte) et son délai réel (poupées posées). */
export interface Order {
  readonly id: string;
  readonly layer: number;
  readonly minNote: number;
  readonly mult: number;
  /** Vrai : la chaîne doit être peinte pour livrer (commande dorée). */
  readonly painted: boolean;
  /** Délai de départ, en poupées posées (déjà allongé par « Clients patients »). */
  readonly delay: number;
}

/** Une commande en cours : `remaining` = poupées qui peuvent encore la remplir (la poupée posée en ce moment comprise). */
export interface ActiveOrder {
  readonly order: Order;
  remaining: number;
}

/** Carnet de commandes d'une partie (sérialisable). */
export interface OrdersState {
  active: ActiveOrder | null;
  /** Poupées à poser avant la prochaine commande (0 = tirer tout de suite). */
  gap: number;
  /** Nombre de commandes déjà tirées : numéro de la prochaine. */
  count: number;
  filled: number;
  left: number;
  /** Commandes remplies / parties, par identifiant de commande. */
  stats: Record<string, { filled: number; left: number }>;
}

export function createOrdersState(): OrdersState {
  return { active: null, gap: 0, count: 0, filled: 0, left: 0, stats: {} };
}

/** Choix pondéré dans une table (seuils cumulés, comme le tirage des notes). */
function pick(table: readonly OrderSpec[], u: number): OrderSpec {
  let cumulative = 0;
  for (const spec of table) {
    cumulative += spec.weight;
    if (u < cumulative) return spec;
  }
  return table[table.length - 1]!;
}

/** Commande tirée d'une fiche de la table (délai de base, ou allongé par « Clients patients »). */
export function orderOf(spec: OrderSpec, patient = false): Order {
  return {
    id: spec.id,
    layer: spec.layer,
    minNote: spec.minNote,
    mult: spec.mult,
    painted: spec.painted,
    delay: orderDelay(spec, patient),
  };
}

/** Délai d'une commande : celui de la fiche, ou × `patientFactor` arrondi au supérieur avec « Clients patients ». */
export function orderDelay(spec: OrderSpec, patient: boolean): number {
  return patient ? Math.ceil(spec.delay * ORDERS.patientFactor) : spec.delay;
}

/**
 * Commande n° `number` de la partie `seed`. Les deux nombres du flux sont toujours tirés (même quand les commandes
 * dorées ne sont pas débloquées), donc débloquer une option ne décale jamais la suite.
 */
export function drawOrder(
  seed: number,
  number: number,
  options: { golden: boolean; patient: boolean },
): Order {
  const rng = createRng(deriveSeed((seed ^ ORDERS.seedSalt) >>> 0, number));
  const kind = rng.next();
  const which = rng.next();
  const golden = options.golden && kind < ORDERS.goldenShare;
  const spec = pick(golden ? ORDERS.golden : ORDERS.table, which);
  return orderOf(spec, options.patient);
}

/** Une poupée (couche, note) remplit-elle cette commande ? `chainPainted` = la chaîne en cours est peinte. */
export function fillsOrder(
  order: Order,
  doll: { readonly layer: number; readonly note: number },
  chainPainted: boolean,
): boolean {
  return (
    doll.layer === order.layer && doll.note >= order.minNote && (!order.painted || chainPainted)
  );
}
