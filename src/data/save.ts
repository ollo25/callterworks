// Sauvegarde (règle d'or 9) : version courante, clés de stockage et table de migration depuis la boutique. Données pures.

/** Version courante du format de sauvegarde. 1 = la boutique (étapes 1 à 7), 2 = l'arbre (étape 8), 3 = la vitrine, les malus, le collectionneur, les copeaux (étape 9). */
export const SAVE_VERSION = 3;

/** Clés du stockage (écriture sûre : on écrit d'abord `next`, on vérifie, on garde l'ancienne sauvegarde dans `prev`). */
export const SAVE_KEYS = {
  main: 'matriochka.save',
  prev: 'matriochka.save.prev',
  next: 'matriochka.save.next',
} as const;

/**
 * Migration de la version 1 (boutique) vers la version 2 (arbre). Choix noté dans docs/decisions.md : on CONVERTIT chaque
 * article qui a un équivalent exact dans l'arbre (le joueur ne perd rien) et on RENBOURSE au prix payé ceux qui n'en ont
 * pas (Tapis rapide, troisième pot, les loupes plus grandes que R2, Clients patients qui reviendra au carrefour C3).
 * `node` : le nœud de l'arbre qui remplace l'article ; `price` : le prix payé dans la boutique de la version 1.
 */
export const LEGACY_SHOP: Readonly<
  Record<string, { readonly node?: string; readonly price: number }>
> = {
  loupe: { node: 'R1', price: 70 },
  'loupe-recharge': { node: 'R2', price: 220 },
  carnet: { node: 'C1', price: 290 },
  // Sa charge maximale est réunie avec la recharge dans R2 : sans « recharge », elle est remboursée (voir core/save.ts).
  'loupe-grande': { price: 350 },
  'peinture-doree': { node: 'A1', price: 390 },
  'tapis-rapide': { price: 400 },
  'second-pot': { node: 'A2', price: 440 },
  'commandes-dorees': { node: 'C2', price: 460 },
  'clients-patients': { price: 490 },
  'troisieme-pot': { price: 520 },
  'loupe-geante': { price: 580 },
};

/** La Grande de la version 1 devient le nœud A3 si au moins une a été achetée. */
export const LEGACY_GRANDE_NODE = 'A3';

/**
 * Écriture régulière de la sauvegarde (règle d'or 7 : jamais à chaque image) : au plus une écriture toutes les
 * `intervalSeconds` secondes de temps réel, et seulement si la partie a avancé. S'y ajoutent une écriture quand
 * l'onglet est caché ou fermé (`visibilitychange`, `pagehide`).
 */
export const AUTOSAVE = { intervalSeconds: 10 } as const;
