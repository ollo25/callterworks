// Boutique (fiche docs/mecaniques/progression-15-min.md §2). Données pures : liste ordonnée des articles.
// 4a : seuls les articles dont l'effet existe sont listés ; l'étape 4b ajoute carnet, peinture, pot, commandes dorées,
// clients patients (aux positions de la fiche, prix croissants).

/** Identifiant de l'article « Loupe » (l'outil se débloque à son achat). */
export const LOUPE_ID = 'loupe';

/** Ce qu'un achat change dans la partie (lu par `buy` dans core/game.ts). */
export type ShopEffect =
  | { readonly type: 'tool'; readonly tool: 'loupe' }
  | { readonly type: 'beltInterval'; readonly seconds: number }
  | { readonly type: 'loupeRecharge'; readonly dolls: number }
  | { readonly type: 'loupeMax'; readonly max: number };

export interface ShopItem {
  readonly id: string;
  readonly name: string;
  /** Effet en une ligne (aucun achat à l'aveugle). */
  readonly effect: string;
  /** Prix en pièces (converti en Decimal par le core). */
  readonly price: number;
  /** « façon de jouer » = bulle d'aide à l'achat ; « chiffre » = simple amélioration. */
  readonly kind: 'play' | 'number';
  /** Bulle d'aide unique à l'achat d'une nouveauté « façon de jouer ». */
  readonly tip?: string;
  readonly change: ShopEffect;
}

/** Prix croissants : « le moins cher d'abord » et « l'ordre de la liste » donnent le même parcours. */
export const SHOP: readonly ShopItem[] = [
  {
    id: LOUPE_ID,
    name: 'Loupe',
    effect: 'Regarde dedans avant de choisir (3 charges)',
    price: 100,
    kind: 'play',
    tip: '[L] Loupe : regarde dedans avant de choisir',
    change: { type: 'tool', tool: 'loupe' },
  },
  {
    id: 'tapis-rapide',
    name: 'Tapis rapide',
    effect: 'Livre plus vite (utile si tu joues vite)',
    price: 250,
    kind: 'number',
    change: { type: 'beltInterval', seconds: 3.3 },
  },
  {
    id: 'loupe-recharge',
    name: 'Loupe : recharge',
    effect: '+1 charge toutes les 5 poupées',
    price: 400,
    kind: 'number',
    change: { type: 'loupeRecharge', dolls: 5 },
  },
  {
    id: 'loupe-grande',
    name: 'Loupe : grande',
    effect: '4 charges au maximum',
    price: 600,
    kind: 'number',
    change: { type: 'loupeMax', max: 4 },
  },
];

/** Nombre d'articles non achetés montrés à la fois. */
export const SHOP_VISIBLE = 3;
