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

/** Une poupée gardée au coin, telle que le tirage la voit (couche, note, peinte). Jamais une Grande. */
export interface KeptDoll {
  readonly layer: number;
  readonly note: number;
  readonly painted: boolean;
}

/** La fiche `spec` est-elle remplie par cette poupée ? (mêmes règles que `fillsOrder`, sans fabriquer de commande) */
function specFilledBy(
  spec: OrderSpec,
  doll: { readonly layer: number; readonly note: number },
  painted: boolean,
): boolean {
  return doll.layer === spec.layer && doll.note >= spec.minNote && (!spec.painted || painted);
}

/**
 * Commande n° `number` de la partie `seed`. Les TROIS nombres du flux (`kind`, `which`, `tailor`) sont toujours tirés
 * (même quand les commandes dorées ne sont pas débloquées ou qu'aucune poupée n'est gardée), donc débloquer une option ne
 * décale jamais la suite. Une commande non dorée est taillée pour une poupée gardée quand `tailor < ORDERS.keptShare` et
 * qu'au moins une entrée de la table est remplie par l'une d'elles : elle est alors choisie parmi ces seules entrées, poids
 * renormalisés (`which` × somme des poids éligibles). Les commandes dorées ne sont jamais taillées.
 */
export function drawOrder(
  seed: number,
  number: number,
  options: { golden: boolean; patient: boolean; kept?: readonly KeptDoll[] },
): Order {
  const rng = createRng(deriveSeed((seed ^ ORDERS.seedSalt) >>> 0, number));
  const kind = rng.next();
  const which = rng.next();
  const tailor = rng.next();
  const golden = options.golden && kind < ORDERS.goldenShare;
  if (golden) return orderOf(pick(ORDERS.golden, which), options.patient);
  if (tailor < ORDERS.keptShare) {
    const wanted = ORDERS.table.filter((spec) =>
      (options.kept ?? []).some((d) => specFilledBy(spec, d, d.painted)),
    );
    if (wanted.length > 0) {
      const total = wanted.reduce((sum, spec) => sum + spec.weight, 0);
      return orderOf(pick(wanted, which * total), options.patient);
    }
  }
  return orderOf(pick(ORDERS.table, which), options.patient);
}

/**
 * Ce qu'un client paierait pour cette poupée (RG1) : le plus grand multiplicateur parmi les commandes de la table normale
 * qu'elle remplit, ou `null` si aucune n'en veut. La peinture ne compte pas ici : seules les commandes dorées l'exigent.
 */
export function demandOf(doll: { readonly layer: number; readonly note: number }): number | null {
  let best: number | null = null;
  for (const spec of ORDERS.table) {
    if (specFilledBy(spec, doll, false)) best = Math.max(best ?? 0, spec.mult);
  }
  return best;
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
