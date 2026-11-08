// Boutique (fiche docs/mecaniques/progression-15-min.md §2). Données pures : liste ordonnée des articles.
// 4b : la liste de la fiche, sauf l'article 10 (Tapis express, conditionnel à P5 à 3,0 s, hors des 15 minutes).

/** Identifiant de l'article « Loupe » (l'outil se débloque à son achat). */
export const LOUPE_ID = 'loupe';

/** Identifiants des articles qui débloquent un outil ou changent une règle (lus par core/game.ts). */
export const ORDERS_ID = 'carnet';
export const PAINT_ID = 'peinture-doree';
export const SECOND_POT_ID = 'second-pot';
export const GOLDEN_ORDERS_ID = 'commandes-dorees';
export const PATIENT_ORDERS_ID = 'clients-patients';

/** Ce qu'un achat change dans la partie (lu par `buy` dans core/game.ts). */
export type ShopEffect =
  | { readonly type: 'tool'; readonly tool: 'loupe' | 'carnet' | 'peinture' }
  | { readonly type: 'beltInterval'; readonly seconds: number }
  | { readonly type: 'loupeRecharge'; readonly dolls: number }
  | { readonly type: 'loupeMax'; readonly max: number }
  | { readonly type: 'paintMax'; readonly max: number }
  | { readonly type: 'goldenOrders' }
  | { readonly type: 'patientOrders' };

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

/**
 * Prix croissants : « le moins cher d'abord » et « l'ordre de la liste » donnent le même parcours. Prix × 1,45 par rapport
 * à l'étape 4 (arrondis à 10) pour suivre le revenu du lecteur (fiche progression-15-min §R1.5) ; Tapis rapide est 6e :
 * il ne sert qu'aux joueurs plus rapides que le tapis, jamais au réfléchi.
 */
export const SHOP: readonly ShopItem[] = [
  {
    id: LOUPE_ID,
    name: 'Loupe',
    effect: 'Regarde dedans avant de choisir (3 charges)',
    price: 70,
    kind: 'play',
    tip: '[L] Loupe : regarde dedans avant de choisir',
    change: { type: 'tool', tool: 'loupe' },
  },
  {
    id: 'loupe-recharge',
    name: 'Loupe : recharge',
    effect: '+1 charge toutes les 5 poupées',
    price: 220,
    kind: 'number',
    change: { type: 'loupeRecharge', dolls: 5 },
  },
  {
    id: ORDERS_ID,
    name: 'Carnet de commandes',
    effect: 'Un client veut une poupée précise, paie plus',
    price: 290,
    kind: 'play',
    tip: 'Carnet : livre la poupée demandée (Vendre devient Livrer)',
    change: { type: 'tool', tool: 'carnet' },
  },
  {
    id: 'loupe-grande',
    name: 'Loupe : grande',
    effect: '4 charges au maximum',
    price: 350,
    kind: 'number',
    change: { type: 'loupeMax', max: 4 },
  },
  {
    id: PAINT_ID,
    name: 'Peinture dorée',
    effect: 'Peins une poupée : tout ce qu’elle contient vaut × 3',
    price: 390,
    kind: 'play',
    tip: '[P] Peindre : pièces et trésor × 3 jusqu’au bout. Si c’est vide, le pot est perdu',
    change: { type: 'tool', tool: 'peinture' },
  },
  {
    id: 'tapis-rapide',
    name: 'Tapis rapide',
    effect: 'Livre plus vite (utile si tu joues vite)',
    price: 400,
    kind: 'number',
    change: { type: 'beltInterval', seconds: 3.3 },
  },
  {
    id: SECOND_POT_ID,
    name: 'Second pot',
    effect: '2 pots de peinture au maximum',
    price: 440,
    kind: 'number',
    change: { type: 'paintMax', max: 2 },
  },
  {
    id: GOLDEN_ORDERS_ID,
    name: 'Commandes dorées',
    effect: '1 commande sur 3 veut une poupée peinte, × 4,5',
    price: 460,
    kind: 'play',
    tip: 'Commandes dorées : le client veut une poupée peinte, il paie × 4,5',
    change: { type: 'goldenOrders' },
  },
  {
    id: PATIENT_ORDERS_ID,
    name: 'Clients patients',
    effect: 'Les clients attendent 1,5 fois plus longtemps',
    price: 490,
    kind: 'number',
    change: { type: 'patientOrders' },
  },
  {
    id: 'troisieme-pot',
    name: 'Troisième pot',
    effect: '3 pots de peinture au maximum',
    price: 520,
    kind: 'number',
    change: { type: 'paintMax', max: 3 },
  },
  {
    id: 'loupe-geante',
    name: 'Loupe : géante',
    effect: '6 charges au maximum',
    price: 580,
    kind: 'number',
    change: { type: 'loupeMax', max: 6 },
  },
];

/** Nombre d'articles non achetés montrés à la fois. */
export const SHOP_VISIBLE = 3;
