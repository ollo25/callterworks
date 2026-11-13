// L'arbre de l'atelier, monde 1 (fiche docs/mecaniques/arbre-de-competences.md §3 et §4). Données pures : la liste des
// nœuds (parents, branche, nature, prix, objectif, carrefour, effet) et les réglages de la Grande. Il remplace la boutique.
// Étape 8a : les 11 nœuds R1, R2, R3, M1, M2, M3, C1, C2, A1, A2, A3. Les autres (V1, T1…, carrefours C3 et A5) viennent plus tard.
//
// Règle (test tests/tree.test.ts) : aucun nœud n'a de condition de temps ni de poupées posées. Une condition est toujours des
// pièces, plus parfois un objectif qui demande un choix (regarder, livrer), jamais un compteur qui monte tout seul.
import { COLLECTOR, CURSE, ORDERS, PAINT, PAINT_VARIANTS } from './balance.ts';
import { frDecimal } from './texts.ts';

/** Identifiants des nœuds que le core lit pour changer une règle. */
export const LOUPE_ID = 'R1';
export const LOUPE_SACK_ID = 'R2';
export const SHAKE_ID = 'R3';
export const GUARD_ID = 'M1';
export const SECOND_GUARD_ID = 'M2';
export const TWO_HANDS_ID = 'M3';
export const ORDERS_ID = 'C1';
export const GOLDEN_ORDERS_ID = 'C2';
/** Carrefour C3 des clients (étape 9) : « Clients patients » (C3a) ou « Clients pressés » (C3b). */
export const PATIENT_ORDERS_ID = 'C3a';
export const HURRIED_ORDERS_ID = 'C3b';
/** Oreille fine (R4) : secouer distingue cliquetis, toc, tic-tac et silence. */
export const EAR_ID = 'R4';
/** Vitrine des Superbes (V1), poupées maudites (A4), carrefour A5 de la peinture, le collectionneur (C4). */
export const VITRINE_ID = 'V1';
export const CURSE_ID = 'A4';
export const VARNISH_ID = 'A5a';
export const FINE_GILDING_ID = 'A5b';
export const COLLECTOR_ID = 'C4';
export const PAINT_ID = 'A1';
/** La Poupée du monde (P★), objectif lointain pas encore dans le jeu : sa carte dit les copeaux comptés. */
export const POUPEE_DU_MONDE_ID = 'P★';
export const SECOND_POT_ID = 'A2';
/** La Grande : le nœud A3 est l'achat de la première ; les suivantes s'achètent ensuite (voir GRANDE). */
export const GRANDE_ID = 'A3';

/** Branches de l'arbre (fiche §4). */
export type Branch = 'regard' | 'mains' | 'clients' | 'audace' | 'collection';

/** Nature d'un nœud (skill design-incremental §3) : I information, R risque, Co collection, Cb combinaison, Ct contrainte, E échelle, A automatisation, Rv révélation, N chiffre. */
export type Nature = 'I' | 'R' | 'Co' | 'Cb' | 'Ct' | 'E' | 'A' | 'Rv' | 'N';

/**
 * Événements du core qu'un objectif peut compter (jamais des poupées posées ni du temps) : regards à la loupe, commandes
 * livrées, Superbes posées au coin de garde, ventes d'une poupée que la secousse disait vide, Grandes ouvertes, poupées
 * peintes, et (état, pas compteur) cases pleines de la vitrine.
 */
export type ObjectiveEvent =
  'peek' | 'deliver' | 'keepSuperbe' | 'sellSilent' | 'grandeOpened' | 'paint' | 'vitrine';

/** Les événements, dans l'ordre : sert à créer et valider les compteurs. */
export const OBJECTIVE_EVENTS: readonly ObjectiveEvent[] = [
  'peek',
  'deliver',
  'keepSuperbe',
  'sellSilent',
  'grandeOpened',
  'paint',
  'vitrine',
];

/** Des compteurs d'événements tous à zéro. */
export function emptyEvents(): Record<ObjectiveEvent, number> {
  return {
    peek: 0,
    deliver: 0,
    keepSuperbe: 0,
    sellSilent: 0,
    grandeOpened: 0,
    paint: 0,
    vitrine: 0,
  };
}

/** Objectif d'un nœud : faire `count` fois l'événement (compté depuis le début de la partie). */
export interface Objective {
  readonly event: ObjectiveEvent;
  readonly count: number;
  /** Texte de l'objectif, écrit en entier (« Regarde 3 poupées à la loupe »). */
  readonly text: string;
}

/** Ce qu'un achat change dans la partie (lu par le core). */
export type NodeEffect =
  | { readonly type: 'tool'; readonly tool: 'loupe' | 'carnet' | 'peinture' }
  | { readonly type: 'loupeSack'; readonly rechargeDolls: number; readonly max: number }
  | { readonly type: 'shake' }
  | { readonly type: 'guard'; readonly slots: number }
  | { readonly type: 'twoHands' }
  | { readonly type: 'goldenOrders' }
  | { readonly type: 'paintMax'; readonly max: number }
  | { readonly type: 'grande' }
  | { readonly type: 'earFine' }
  | { readonly type: 'vitrine' }
  | { readonly type: 'patient' }
  | { readonly type: 'hurried' }
  | { readonly type: 'curse' }
  | { readonly type: 'varnish' }
  | { readonly type: 'fineGilding' }
  | { readonly type: 'collector' };

export interface TreeNode {
  readonly id: string;
  readonly name: string;
  readonly branch: Branch;
  readonly nature: Nature;
  /** Parents : tous doivent être possédés (deux parents = nœud Combinaison). Vide = fils de la racine (l'établi, gratuit). */
  readonly parents: readonly string[];
  /** Prix en pièces (converti en Decimal par le core). */
  readonly price: number;
  readonly objective?: Objective;
  /** Carrefour : l'autre nœud du choix exclusif (en acheter un grise l'autre jusqu'au prochain recul). */
  readonly exclusiveWith?: string;
  /** Objectif lointain, visible dès 0:00 avec son chemin (la Grande). */
  readonly farGoal?: true;
  /** Effet en une ligne (aucun achat à l'aveugle). */
  readonly effect: string;
  /** Bulle d'aide unique à l'achat d'une nouveauté « façon de jouer » (les chiffres n'en ont pas). */
  readonly tip?: string;
  readonly change: NodeEffect;
}

/**
 * Prix de départ (pièces) d'après la chronologie de la fiche §5 et le revenu mesuré au simulateur (≈ 420 à 750 pièces par
 * minute pour `pose`) : « le moins cher d'abord » suit l'ordre R1, C1, R2, M1, A1, R3, M3, C2, A2, A3, M2. L'équilibreur les règle.
 * R2 réunit deux anciens articles (recharge, grande loupe). A3 coûte le prix de la première Grande.
 * Étape 8a, équilibreur : A3 2 500 → 1 500 (G1 ne dépend pas du prix : l’échelle de la Grande suit son prix) et M2 2 700 → 1 500, pour P3 (b) ;
 * le revenu mesuré (≈ 700 par minute à 11:00 pour `pose`) met 2 500 à 3:12, pas 5 minutes.
 * Étape 8 (critique du joueur-critique), équilibreur : A3 1 500 → 650, juste sous R3 (700) pour que « le moins cher d'abord » l'achète avant
 * R3, M3 et A2 : le joueur `humain` (2,5 s par décision, 362 pièces par minute mesurées) l'achète à 8:00 (16:04 avant), critère H1.
 */
export const GRANDE = {
  firstPrice: 650,
  priceGrowth: 2,
  outerNote: 3,
  innerDivisor: 26,
  seedSalt: 0x67726e,
} as const;

/** Les nœuds, dans l'ordre d'affichage de la liste. */
export const TREE: readonly TreeNode[] = [
  {
    id: 'R1',
    name: 'Loupe',
    branch: 'regard',
    nature: 'I',
    parents: [],
    price: 70,
    effect: 'Regarde dedans avant de choisir (3 charges)',
    tip: '[L] Loupe : regarde dedans avant de choisir',
    change: { type: 'tool', tool: 'loupe' },
  },
  {
    id: 'C1',
    name: 'Carnet de commandes',
    branch: 'clients',
    nature: 'Ct',
    parents: [],
    price: 300,
    effect: 'Un client veut une poupée précise, paie plus',
    tip: 'Carnet : livre la poupée demandée (Vendre devient Livrer)',
    change: { type: 'tool', tool: 'carnet' },
  },
  {
    id: 'R2',
    name: 'Sacoche de loupe',
    branch: 'regard',
    nature: 'N',
    parents: ['R1'],
    price: 380,
    effect: '+1 charge toutes les 5 poupées, 4 charges au maximum',
    change: { type: 'loupeSack', rechargeDolls: 5, max: 4 },
  },
  {
    id: 'M1',
    name: 'Coin de garde',
    branch: 'mains',
    nature: 'Cb',
    parents: [],
    price: 450,
    effect: 'Une zone au bord du feutre : garde une poupée sans qu’elle retienne la suivante',
    tip: '[R] Garder : pose une poupée au coin, la suivante arrive quand même',
    change: { type: 'guard', slots: 1 },
  },
  {
    id: 'A1',
    name: 'Peinture dorée',
    branch: 'audace',
    nature: 'R',
    parents: [],
    price: 600,
    effect: `Peins une poupée : tout ce qu’elle contient vaut × ${frDecimal(PAINT.factor)}`,
    tip: `[P] Peindre : pièces et trésor × ${frDecimal(PAINT.factor)} jusqu’au bout. Si c’est vide, le pot est perdu`,
    change: { type: 'tool', tool: 'peinture' },
  },
  {
    id: 'R3',
    name: 'Secouer',
    branch: 'regard',
    nature: 'I',
    parents: ['R1'],
    price: 700,
    objective: { event: 'peek', count: 3, text: 'Regarde 3 poupées à la loupe' },
    effect: 'Secoue une poupée (0,6 s) : « ça sonne » ou « silence » (vide). Pas le cœur',
    tip: '[S] Secouer : le silence annonce une poupée vide',
    change: { type: 'shake' },
  },
  {
    id: 'M3',
    name: 'Deux mains',
    branch: 'mains',
    nature: 'E',
    parents: ['M1'],
    price: 850,
    effect: 'Deux ouvertures à la fois, deux poupées fermées devant toi',
    tip: 'Deux mains : ouvre une poupée sur le feutre pendant que celle du socle s’anime',
    change: { type: 'twoHands' },
  },
  {
    id: 'C2',
    name: 'Commandes dorées',
    branch: 'clients',
    nature: 'Cb',
    parents: ['C1', 'A1'],
    price: 1000,
    objective: { event: 'deliver', count: 3, text: 'Livre 3 commandes' },
    effect: `1 commande sur 3 veut une poupée peinte, × ${frDecimal(ORDERS.golden[0].mult)}`,
    tip: `Commandes dorées : le client veut une poupée peinte, il paie × ${frDecimal(ORDERS.golden[0].mult)}`,
    change: { type: 'goldenOrders' },
  },
  {
    id: 'A2',
    name: 'Second pot',
    branch: 'audace',
    nature: 'N',
    parents: ['A1'],
    price: 950,
    effect: '2 pots de peinture au maximum',
    change: { type: 'paintMax', max: 2 },
  },
  {
    id: 'A3',
    name: 'La Grande',
    branch: 'audace',
    nature: 'E',
    parents: ['A1'],
    price: GRANDE.firstPrice,
    farGoal: true,
    effect:
      'Achète une poupée géante : tout ce qu’elle contient vaut bien plus. Les suivantes sont offertes à la fin de la précédente',
    change: { type: 'grande' },
  },
  {
    id: 'M2',
    name: 'Deuxième coin',
    branch: 'mains',
    nature: 'N',
    parents: ['M1'],
    price: 1050,
    effect: '2 places de garde',
    change: { type: 'guard', slots: 2 },
  },
  {
    id: 'R4',
    name: 'Oreille fine',
    branch: 'regard',
    nature: 'I',
    parents: ['R3'],
    price: 1100,
    objective: {
      event: 'sellSilent',
      count: 3,
      text: 'Vends 3 poupées que la secousse disait vides',
    },
    effect: 'Secouer distingue : cliquetis (pièces), toc (poupée), tic-tac (piège), silence (vide)',
    tip: '[S] Secouer : écoute ce qu’il y a dedans',
    change: { type: 'earFine' },
  },
  {
    id: 'V1',
    name: 'Vitrine des Superbes',
    branch: 'collection',
    nature: 'Co',
    parents: ['M1'],
    price: 1300,
    objective: {
      event: 'keepSuperbe',
      count: 1,
      text: 'Garde une Superbe au coin de garde',
    },
    effect:
      '5 cases au fond de l’établi, une par couche : une Superbe rangée = +1 copeau au recul (les 5 : +3 de plus)',
    tip: '[E] Ranger : une Superbe dans sa case. Définitif, +1 copeau au recul',
    change: { type: 'vitrine' },
  },
  {
    id: 'C3a',
    name: 'Clients patients',
    branch: 'clients',
    nature: 'Ct',
    parents: ['C1'],
    price: 1380,
    exclusiveWith: 'C3b',
    objective: { event: 'deliver', count: 6, text: 'Livre 6 commandes' },
    effect: `Délais × ${frDecimal(ORDERS.patientFactor)} et tu vois la commande suivante`,
    change: { type: 'patient' },
  },
  {
    id: 'C3b',
    name: 'Clients pressés',
    branch: 'clients',
    nature: 'Ct',
    parents: ['C1'],
    price: 1380,
    exclusiveWith: 'C3a',
    objective: { event: 'deliver', count: 6, text: 'Livre 6 commandes' },
    effect: `Délais × ${frDecimal(ORDERS.hurried.delayFactor)}, mais chaque commande paie × ${frDecimal(ORDERS.hurried.multFactor)} de plus`,
    change: { type: 'hurried' },
  },
  {
    id: 'A4',
    name: 'Poupées maudites',
    branch: 'audace',
    nature: 'R',
    parents: ['A3'],
    price: 1340,
    objective: { event: 'grandeOpened', count: 1, text: 'Ouvre une Grande' },
    effect: `1 poupée sur ${Math.round(1 / CURSE.share)} arrive maudite ☾ : tout ce qui en sort se vend × ${frDecimal(CURSE.priceFactor)}, mais l’ouvrir déclenche le malus écrit dessus ; vendue fermée : × ${frDecimal(CURSE.sellFactor)}`,
    tip: '☾ Maudite : lis le malus avant de l’ouvrir',
    change: { type: 'curse' },
  },
  {
    id: 'A5a',
    name: 'Vernis',
    branch: 'audace',
    nature: 'R',
    parents: ['A2'],
    price: 1420,
    exclusiveWith: 'A5b',
    objective: { event: 'paint', count: 5, text: 'Peins 5 poupées' },
    effect: `Peinture × ${frDecimal(PAINT_VARIANTS.varnish.factor)} au lieu de × ${frDecimal(PAINT.factor)}, mais une poupée peinte vide rend le pot`,
    change: { type: 'varnish' },
  },
  {
    id: 'A5b',
    name: 'Dorure fine',
    branch: 'audace',
    nature: 'R',
    parents: ['A2'],
    price: 1420,
    exclusiveWith: 'A5a',
    objective: { event: 'paint', count: 5, text: 'Peins 5 poupées' },
    effect: `Peinture × ${frDecimal(PAINT_VARIANTS.fineGilding.factor)}, seulement sur les couches ${PAINT_VARIANTS.fineGilding.minLayer} à 5`,
    change: { type: 'fineGilding' },
  },
  {
    id: 'C4',
    name: 'Le collectionneur',
    branch: 'clients',
    nature: 'Ct',
    parents: ['C2', 'V1'],
    price: 1460,
    objective: { event: 'vitrine', count: 2, text: 'Remplis 2 cases de la vitrine' },
    effect: `Toutes les ${COLLECTOR.everyDolls} poupées, un collectionneur veut une Superbe de ta vitrine : × ${frDecimal(COLLECTOR.mult)} son prix. Céder vide la case`,
    tip: '[D] Céder : la Superbe part, la case se vide',
    change: { type: 'collector' },
  },
];

/** Section du panneau de l'arbre : une branche, ou les objectifs lointains. */
export type TreeSection = Branch | 'far';

/**
 * Disposition du panneau de l'arbre (fiche §3, étape 8b) : deux colonnes, chacune une pile de sections. Les objectifs lointains
 * sont dans la colonne la moins chargée. Le nœud de la Grande (`farGoal`) est dans la section lointaine, pas dans sa branche.
 */
export const TREE_COLUMNS: readonly (readonly TreeSection[])[] = [
  ['regard', 'mains', 'collection'],
  ['clients', 'audace', 'far'],
];

/** Noms des nœuds annoncés qui n'existent pas encore dans `TREE` (étapes 9 à 12) : seuls les objectifs lointains les citent. */
export const PLANNED_NAMES: Readonly<Record<string, string>> = {
  T1: 'La table-machine',
};

/**
 * Objectif lointain, visible dès 0:00 avec son chemin (fiche §3) : la Grande (le nœud A3, achetable), la table-machine (T1) et
 * la Poupée du monde (P★), pas encore dans le jeu (`node` absent : jamais achetable). `parents` = identifiants du chemin.
 */
export interface FarGoal {
  readonly id: string;
  readonly name: string;
  readonly nature: Nature;
  readonly effect: string;
  readonly parents: readonly string[];
  /** Le nœud de `TREE` qui est cet objectif, s'il existe. */
  readonly node?: string;
}

export const FAR_GOALS: readonly FarGoal[] = [
  {
    id: 'A3',
    name: 'La Grande',
    nature: 'E',
    effect: 'Une poupée géante : tout dedans vaut bien plus',
    parents: ['A1'],
    node: 'A3',
  },
  {
    id: 'T1',
    name: 'La table-machine',
    nature: 'A',
    effect: 'Une machine ouvre à ta place',
    parents: ['M3'],
  },
  {
    id: POUPEE_DU_MONDE_ID,
    name: 'La Poupée du monde',
    nature: 'Rv',
    effect: 'L’ouvrir fait le recul',
    parents: ['T1', 'V1', 'A3'],
  },
];

/** Nombre de nœuds montrés à la fois dans la liste minimale (les moins chers d'abord ; touches 1, 2, 3 pour les trois premiers). */
export const TREE_LIST_SIZE = 4;

/** Le nœud d'identifiant `id`, ou undefined. */
export function nodeById(id: string): TreeNode | undefined {
  return TREE.find((node) => node.id === id);
}
