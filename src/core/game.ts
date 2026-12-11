// État de la partie et règles : tapis, socle, feutre, vendre / ouvrir, animations comptées en ticks.
// Pur : aucune dépendance au rendu. L'état est un objet simple (sérialisable), modifié par `step` et `perform`.
import {
  COLLECTOR,
  CURSE,
  DELIVERY,
  LOUPE,
  ORDERS,
  PAINT,
  PAINT_VARIANTS,
  SHAKE,
  type CurseMalus,
} from '../data/balance.ts';
import { DURATIONS, INPUT } from '../data/feel.ts';
import {
  COLLECTOR_ID,
  CURSE_ID,
  EAR_ID,
  emptyEvents,
  FINE_GILDING_ID,
  GOLDEN_ORDERS_ID,
  GRANDE_ID,
  HURRIED_ORDERS_ID,
  LOUPE_ID,
  nodeById,
  ORDERS_ID,
  PAINT_ID,
  PATIENT_ORDERS_ID,
  SHAKE_ID,
  TWO_HANDS_ID,
  TREE,
  TREE_LIST_SIZE,
  VARNISH_ID,
  VITRINE_ID,
  type NodeEffect,
  type ObjectiveEvent,
  type TreeNode,
} from '../data/tree.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { GESTURES, PAD, SOCLE, SOCLE2, VITRINE_CASES as CASE_POINTS } from '../data/workbench.ts';
import {
  clampToFelt,
  guardIndexOf,
  guardPoint,
  guardSlotAt,
  inFelt,
  keyStep,
  snapToTargets,
  socle2Point,
  soclePoint,
  spotAt,
  vitrineCaseAt,
  type Point,
} from './bench.ts';
import {
  drawDoll,
  drawGrande,
  grandePrice,
  grandeScale,
  scaledSalePrice,
  type Content,
  type Doll,
} from './doll.ts';
import {
  collectorGain,
  collectorLayer,
  copeauxAuRecul,
  cursedChainPrice,
  cursedSellPrice,
  drawCurse,
  emptyVitrine,
  fullCases,
  SUPERBE_NOTE,
  vitrineCopeaux,
  type ActiveMalus,
} from './collection.ts';
import { num, roundHalfUp, subFloorZero, type Num } from './numbers.ts';
import {
  createOrdersState,
  drawOrder,
  fillsOrder,
  type KeptDoll,
  type Order,
  type OrdersState,
} from './orders.ts';
import { canBuyNode, nodeState, offeredNodes, type NodeState } from './tree.ts';

export type Action = 'sell' | 'open';

/**
 * Toute commande du joueur. Un choix (vendre, ouvrir) ; la loupe, la peinture, secouer, garder ; l'achat du nœud n° 1 à 3
 * de la liste de l'arbre, d'un nœud précis (`buy`) ou de la Grande ; les flèches (vendre / ouvrir, ou déplacer la poupée
 * saisie) ; la sélection (Tab, LB / RB) ; la saisie au clavier (Entrée) ou à la manette (gâchette) ; et les gestes de la
 * souris, de la manette (`push`). Un clavier, une souris et une manette donnent la même suite de commandes pour le même
 * geste (règle d'or 8).
 */
export type Command =
  | Action
  | 'peek'
  | 'paint'
  | 'shake'
  | 'keep'
  | 'deliver'
  | 'store'
  | 'cede'
  | 'buy1'
  | 'buy2'
  | 'buy3'
  | 'buyGrande'
  | { readonly kind: 'buy'; readonly id: string }
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'selectNext'
  | 'selectPrev'
  | 'grabToggle'
  | 'grabSelected'
  | 'drop'
  | 'cancel'
  | { readonly kind: 'select'; readonly id: number }
  | { readonly kind: 'grab'; readonly id: number }
  | {
      readonly kind: 'move';
      readonly x: number;
      readonly z: number;
      /** Où le rayon du curseur coupe le plan des cases de la vitrine (voir `Grab.groundX`) ; absent : le point (x, z). */
      readonly ground?: { readonly x: number; readonly z: number };
    }
  | { readonly kind: 'push'; readonly x: number; readonly z: number };

/**
 * Effet d'un appui : `executed` (le choix commence), `held` (retenu pendant la fenêtre de lecture, joué à la fin de
 * l'ouverture en cours), `rushed` (le reste de la phase se joue plus vite), `ignored` (rien ne se passe, rien n'est
 * mémorisé), `busy` (une ouverture ou une vente s'anime déjà : un ordre sur une AUTRE poupée est refusé, « une main à la fois »).
 */
export type ActResult = 'executed' | 'held' | 'rushed' | 'ignored' | 'busy';

/**
 * Une poupée livrée : son numéro de livraison et sa chaîne (la poupée de la couche courante). Une Grande a un numéro
 * négatif (−n) et deux champs en plus : `scale` (échelle des montants de la chaîne, déjà appliquée aux montants du contenu :
 * elle sert aux prix de vente) et `outerPrice` (prix de la couche 1, exactement le prix payé). Absents pour une poupée normale.
 */
export interface Slot {
  readonly index: number;
  readonly doll: Doll;
  readonly scale?: Num;
  readonly outerPrice?: Num;
  /** Poupée maudite (nœud A4) : sa chaîne porte le malus écrit dessus ; `outer` = la maudite fermée elle-même (× 0,5 à la vente), sinon une poupée de sa chaîne (× 4). */
  readonly curse?: SlotCurse;
}

/** Ce qu'une poupée de chaîne maudite sait de sa malédiction (voir `Slot.curse`). */
export interface SlotCurse {
  readonly malus: CurseMalus;
  readonly outer: boolean;
}

/**
 * Ce que fait une main (une seule animation par main : une main, ou deux avec « Deux mains », voir `Game.phase2`). Un
 * nouvel objet est créé à chaque changement de phase ; `elapsed` (ticks) avance dans le même objet. `x`, `z` : où la poupée
 * s'anime (le socle, ou sa place sur le feutre, ou le comptoir).
 */
export type Phase =
  | { kind: 'idle' }
  | {
      kind: 'selling';
      slot: Slot;
      x: number;
      z: number;
      gain: Num;
      elapsed: number;
      duration: number;
      rushed: boolean;
      /** La chaîne était peinte quand on a vendu (la peinture est perdue, le prix n'est pas multiplié). */
      painted: boolean;
      /** Commande remplie par cette vente (Vendre devenu Livrer), sinon null. */
      delivery: Order | null;
    }
  | {
      kind: 'opening';
      slot: Slot;
      x: number;
      z: number;
      elapsed: number;
      duration: number;
      rushed: boolean;
      /** La chaîne est peinte : pièces et trésor × le facteur de la peinture (voir `openedContent`). */
      painted: boolean;
      /** Facteur de la peinture au début de l'ouverture (`paintFactorOf`) ; absent = `PAINT.factor`. */
      paintFactor?: number;
      /** Piège : argent réellement retiré, fixé à la révélation (c'est le montant affiché). */
      loss?: Num;
    };

/**
 * Une poupée fermée posée sur l'établi (au socle ou sur le feutre), lisible, en attente d'un choix. `x`, `z` : sa place
 * (coordonnées de la scène, voir data/workbench.ts). `emerging` : poupée intérieure d'une chaîne dont l'ouverture finit de
 * s'animer (un appui est retenu). `painted`, `peeked` : la peinture et la loupe suivent la poupée.
 */
export interface Placed {
  readonly id: number;
  slot: Slot;
  x: number;
  z: number;
  /** Tick où elle est devenue lisible (arrivée au socle, ou sortie de sa chaîne). */
  readTick: number;
  painted: boolean;
  peeked: boolean;
  emerging: boolean;
  /** Secouer (nœud R3) : tick où le geste finit (absent ou 0 = pas de geste en cours), et ce qu'on a entendu une fois fini. */
  shakeUntil?: number;
  shaken?: ShakeResult;
}

/**
 * Ce que dit une poupée secouée. Sans « Oreille fine » : `sound` « ça sonne » (il y a quelque chose), `silence` (vide). Avec
 * R4 : `coins` « cliquetis », `doll` « toc », `trap` « tic-tac », `silence` (vide).
 */
export type ShakeResult = 'sound' | 'silence' | 'coins' | 'doll' | 'trap';

/**
 * Une poupée sur le tapis. Elle part au tick `departTick`, met `duration` ticks à venir ; arrivée au bout, si le socle est
 * occupé elle attend (`waited`) puis glisse dessus en `glideTotal` ticks. Une Grande achetée y attend sur son propre socle.
 */
export interface BeltDoll {
  readonly slot: Slot;
  readonly duration: number;
  /** Ticks de trajet écoulés, bornés à `duration`. */
  ticks: number;
  waited: boolean;
  /** Ticks de glissement restants sur le socle (0 = ne glisse pas), et durée totale du glissement. */
  glide: number;
  glideTotal: number;
  /** Le glissement en cours va au 2e socle (nœud M3) et non au socle. */
  toSocle2?: boolean;
  /** Vrai pour la toute 1re poupée de la partie : sa pose ne compte pas dans `dollsPlaced`, la loupe, la peinture ni les commandes. */
  uncounted?: boolean;
}

/** Poupée saisie (souris, clavier, manette) : d'où elle vient, où est le point visé (non aimanté) et la vitesse du stick. */
export interface Grab {
  readonly id: number;
  readonly fromX: number;
  readonly fromZ: number;
  rawX: number;
  rawZ: number;
  /**
   * Où le rayon du curseur coupe le plan des cases de la vitrine (le sol) : c'est ce point, et non (rawX, rawZ) pris au plan de
   * saisie plus haut, qui désigne une case. Clavier et manette : le même point que (rawX, rawZ).
   */
  groundX: number;
  groundZ: number;
  /** Vitesse du stick de la manette (−1 à 1 par axe). */
  vx: number;
  vz: number;
  /** Le point visé est hors du feutre : lâcher annule. */
  outside: boolean;
}

/** Le collectionneur (fiche etape-09.md §1.6) : compteur de poupées, offre en cours, offres faites, cédées et parties sans cession. */
export interface CollectorState {
  /** Poupées posées depuis l'achat de C4 ou la fin de la dernière offre. */
  dolls: number;
  /** Offres ouvertes depuis le début : numéro de la prochaine, donc de son tirage. */
  count: number;
  /** L'offre en cours : la couche demandée et les poupées posées qu'elle dure encore ; null = aucune. */
  offer: { layer: number; remaining: number } | null;
  ceded: number;
  left: number;
}

/**
 * Un rangement ou une cession de la vitrine (nœud V1 ou C4), gardé dans `Game.showcaseLog` pour que le rendu et le son en
 * fassent un effet (glissé, impact, nombre qui jaillit, pièces qui volent). Le core ne s'en sert pas ; rien n'est sauvegardé.
 */
export interface ShowcaseEvent {
  /** Numéro d'ordre depuis le début de la partie (1, 2, 3…). */
  readonly seq: number;
  readonly kind: 'store' | 'cede';
  readonly layer: number;
  /** Tick de l'action. */
  readonly tick: number;
  /** Rangement : où était la poupée (scène). Cession : le centre de la case vidée. */
  readonly fromX: number;
  readonly fromZ: number;
  /** Rangement : la poupée était tenue en main (soulevée) au lâcher. */
  readonly held: boolean;
  /** Variation des copeaux au recul : positive au rangement, négative à la cession (bonus de vitrine pleine compris). */
  readonly copeaux: number;
  /** Cession : le montant versé ; rangement : null. */
  readonly gain: Num | null;
  /** Rangement : la vitrine vient d'être complétée (la 5e case). */
  readonly completed: boolean;
}

/** Nombre d'événements de vitrine gardés (les plus récents) : un effet dure moins d'une seconde, deux ou trois suffiraient. */
export const SHOWCASE_LOG_MAX = 8;

export interface Game {
  readonly seed: number;
  money: Num;
  /** Numéro de la prochaine poupée à livrer sur le tapis. */
  nextIndex: number;
  /**
   * Poupées à rejouer avant `nextIndex` (après un chargement : celles qui étaient en route), dans l'ordre. `counted` : leur
   * pose a déjà été comptée (poupées déjà posées, ou la n° 0) : elle ne l'est pas une 2e fois. Vide dans une partie neuve.
   */
  replay: ReplayEntry[];
  /** Poupées fermées posées sur l'établi (socle et feutre), dans l'ordre d'arrivée. */
  table: Placed[];
  /** Numéro de la prochaine `Placed`. */
  nextId: number;
  /** Poupées sur le tapis, la plus avancée en premier (une Grande achetée y attend, devant les autres). */
  belt: BeltDoll[];
  /** Tick du dernier départ du tapis (négatif au début : la 1re poupée est comptée partie A secondes avant son arrivée). */
  lastDepartTick: number;
  /** La main : vente ou ouverture en cours (une seule animation par main). */
  phase: Phase;
  /** La 2e main (nœud M3 « Deux mains ») : une 2e animation en même temps que `phase`. Toujours `idle` sans M3. */
  phase2: Phase;
  /** Ticks de logique exécutés. */
  tick: number;
  /** Poupée sélectionnée (`Placed.id`) ; null = la poupée par défaut (voir `targetPlaced`). Revient à null à la fin de chaque chaîne. */
  selected: number | null;
  /** Poupée saisie, ou null. */
  grab: Grab | null;
  /** Appui retenu pendant la fenêtre de lecture d'une poupée qui sort de sa chaîne, joué quand l'ouverture est finie. */
  pending: Action | null;
  /** `Placed.id` de la poupée à laquelle l'appui retenu est destiné (null = la première qui sort de sa chaîne). */
  pendingFor: number | null;
  /** Dernier ordre refusé (« une main à la fois ») : tick et poupée visée, ou null. */
  lastRefusal: { tick: number; id: number } | null;
  /** Dernier rangement refusé (touche E, Y maintenu ou lâcher sur une case) : tick et raison ; sert au texte « Seulement une Superbe ». Pas sauvegardé. */
  lastStoreRefusal: { tick: number; reason: StoreRefusal } | null;
  /** A (ticks) : durée du trajet et écart minimal entre deux départs. */
  beltInterval: number;
  /** Identifiants (data/tree.ts) des nœuds de l'arbre achetés, dans l'ordre d'achat. */
  purchased: string[];
  /** Événements comptés pour les objectifs de l'arbre (regards à la loupe, commandes livrées), depuis le début de la partie. */
  events: Record<ObjectiveEvent, number>;
  /** Loupe : charges restantes et poupées posées depuis la dernière recharge (ne compte pas quand elle est pleine). */
  loupe: { charges: number; counter: number };
  /** Vrai dès qu'un piège a été ouvert (la bulle d'aide du premier piège ne se montre qu'une fois). */
  seenTrap: boolean;
  /** Peinture dorée : pots restants, poupées posées depuis la dernière recharge (gelé quand c'est plein), pots utilisés. */
  paint: { pots: number; counter: number; uses: number };
  /** Carnet de commandes (fiche commandes.md). */
  orders: OrdersState;
  /** Poupées posées sur le socle depuis le tapis (la Grande comprise) : recharges de la loupe et des pots, commandes, statistiques. */
  dollsPlaced: number;
  /** Ouvertures commencées depuis le début (l'étiquette d'aide « Double-clic ou Espace : ouvrir » disparaît au bout de quelques-unes). */
  opens: number;
  /** La Grande (fiche la-grande.md) : nombre achetées, et nombre dont la chaîne est finie (vendue ou ouverte jusqu'au bout). */
  grande: { bought: number; finished: number };
  /** Gains positifs du monde (ventes, livraisons, pièces, trésors, collectionneur), amendes et achats non déduits : base des copeaux (`copeauxAuRecul`). */
  earnedThisWorld: Num;
  /** Vitrine (nœud V1) : une case par couche (couche 1 = indice 0), vraie quand elle contient une Superbe. Définitif, sauf cession au collectionneur. */
  vitrine: boolean[];
  /** Derniers rangements et cessions (`SHOWCASE_LOG_MAX` au plus, le plus ancien d'abord) : sert aux effets, pas sauvegardé. */
  showcaseLog: ShowcaseEvent[];
  /** Nombre d'événements de vitrine depuis le début de cette session (le `seq` du dernier). */
  showcaseSeq: number;
  /** Malus de maudites en cours (nœud A4), un par nature au plus. */
  malus: ActiveMalus[];
  /** Maudites ouvertes depuis le début (nœud A4). */
  cursesOpened: number;
  /** Le collectionneur (nœud C4). */
  collector: CollectorState;
  /** La chaîne de la poupée visée (`targetPlaced`, ou la main si rien n'est visé) est peinte. Lu et écrit sur cette poupée. */
  painted: boolean;
  /** Clé de la poupée visée si elle a été regardée à la loupe, sinon null. */
  readonly peekedKey: string | null;
}

/** Durée en ticks (entier ≥ 0) d'une durée en secondes. */
export function ticksFor(seconds: number): number {
  return Math.round(seconds * TICKS_PER_SECOND);
}

/** Découpage de l'ouverture en ticks : tremblement, séparation, révélation, puis la suite selon le contenu. */
export interface OpeningTimeline {
  shake: number;
  split: number;
  reveal: number;
  /** Après la révélation : vol des pièces, ou moitié basse vide gardée à l'écran. */
  tail: number;
  total: number;
}

export function openingTimeline(kind: Content['kind']): OpeningTimeline {
  const shake = ticksFor(DURATIONS.shake);
  const split = ticksFor(DURATIONS.split);
  const reveal = ticksFor(DURATIONS.reveal);
  const tail =
    kind === 'coins'
      ? ticksFor(DURATIONS.coinFlight)
      : kind === 'treasure'
        ? ticksFor(DURATIONS.treasureTail)
        : kind === 'trap'
          ? ticksFor(DURATIONS.trapFlight)
          : kind === 'empty'
            ? ticksFor(DURATIONS.emptyHold)
            : 0;
  return { shake, split, reveal, tail, total: shake + split + reveal + tail };
}

/**
 * Crée une partie. `owned` : nœuds donnés au départ (mesures du simulateur, tests) ; l'effet de ceux de l'arbre est appliqué
 * sans payer ni vérifier les parents. Un identifiant qui n'est pas (encore) dans l'arbre, comme le carrefour C3a des clients
 * patients, est simplement possédé : le core le lit par `owns`.
 */
export function createGame(seed: number, options: { owned?: readonly string[] } = {}): Game {
  const interval = ticksFor(DELIVERY.intervalSeconds);
  const firstTrip = ticksFor(DURATIONS.startDeliver);
  const game: Game = {
    seed,
    money: num(0),
    nextIndex: 1,
    replay: [],
    table: [],
    nextId: 1,
    // La 1re poupée arrive vite (DURATIONS.startDeliver) ; elle est comptée partie A avant son arrivée, donc la 2e peut
    // partir dès qu'elle est posée.
    belt: [
      {
        slot: { index: 0, doll: drawDoll(seed, 0) },
        duration: firstTrip,
        ticks: 0,
        waited: false,
        glide: 0,
        glideTotal: 0,
        uncounted: true,
      },
    ],
    lastDepartTick: firstTrip - interval,
    phase: { kind: 'idle' },
    phase2: { kind: 'idle' },
    tick: 0,
    selected: null,
    grab: null,
    pending: null,
    pendingFor: null,
    lastRefusal: null,
    lastStoreRefusal: null,
    beltInterval: interval,
    purchased: [],
    events: emptyEvents(),
    loupe: { charges: LOUPE.startCharges, counter: 0 },
    seenTrap: false,
    paint: { pots: 0, counter: 0, uses: 0 },
    orders: createOrdersState(),
    dollsPlaced: 0,
    opens: 0,
    grande: { bought: 0, finished: 0 },
    earnedThisWorld: num(0),
    vitrine: emptyVitrine(),
    showcaseLog: [],
    showcaseSeq: 0,
    malus: [],
    cursesOpened: 0,
    collector: { dolls: 0, count: 0, offer: null, ceded: 0, left: 0 },
    get painted(): boolean {
      return focusPainted(this);
    },
    set painted(value: boolean) {
      setFocusPainted(this, value);
    },
    get peekedKey(): string | null {
      const target = targetPlaced(this);
      return target !== null && target.peeked ? slotKey(target.slot) : null;
    },
  };
  // Nœuds donnés au départ (mesures du simulateur) : même effet qu'un achat, sans le prix.
  for (const id of options.owned ?? []) if (!game.purchased.includes(id)) game.purchased.push(id);
  for (const node of TREE.filter((n) => game.purchased.includes(n.id))) applyNode(game, node, true);
  return game;
}

/** Une poupée à rejouer après un chargement (voir `Game.replay`). */
export interface ReplayEntry {
  readonly index: number;
  readonly counted: boolean;
}

/** Clé d'une poupée posée : numéro de livraison et couche (une poupée intérieure est une autre poupée). */
export function slotKey(slot: Slot): string {
  return `${slot.index}:${slot.doll.layer}`;
}

/** Argent réellement retiré par un piège : l'amende, jamais plus que l'argent possédé (jamais de dette). */
export function trapLoss(money: Num, fine: Num): Num {
  return fine.gt(money) ? money : fine;
}

// ---------------------------------------------------------------------------------------------------------------
// Établi : qui est visé, qui est lisible (fiche arbre-de-competences.md §2.3).
// ---------------------------------------------------------------------------------------------------------------

/** Vrai si la poupée est exactement au socle. */
export function atSocle(p: Point): boolean {
  return p.x === SOCLE.x && p.z === SOCLE.z;
}

/** Vrai si la poupée est exactement au 2e socle (nœud M3). */
export function atSocle2(p: Point): boolean {
  return p.x === SOCLE2.x && p.z === SOCLE2.z;
}

const placedById = (game: Game, id: number | null): Placed | null =>
  id === null ? null : (game.table.find((p) => p.id === id) ?? null);

/** Les poupées qu'on peut sélectionner, le socle d'abord, le 2e socle ensuite, puis le feutre par ordre d'arrivée (ordre de Tab). */
export function selectables(game: Game): Placed[] {
  const rank = (p: Placed): number => (atSocle(p) ? 0 : atSocle2(p) ? 1 : 2);
  return game.table.filter((p) => !p.emerging).sort((a, b) => rank(a) - rank(b) || a.id - b.id);
}

/** Vrai si la poupée posée en `p` est au centre d'un coin de garde ouvert : elle ne compte plus dans la règle d'arrivée. */
export function isGuarded(game: Game, p: Point): boolean {
  return guardIndexOf(p, guardSlots(game)) >= 0;
}

/**
 * La poupée visée par vendre / ouvrir / loupe / peinture : la poupée sélectionnée si elle est encore posée, sinon la poupée
 * par défaut (`defaultTarget`).
 */
export function targetPlaced(game: Game): Placed | null {
  const chosen = placedById(game, game.selected);
  return chosen !== null ? chosen : defaultTarget(game);
}

/**
 * La poupée visée quand rien n'est sélectionné. Sans « Deux mains » : la poupée qui sort de la chaîne en cours, sinon celle du
 * socle, sinon (une main libre) la plus ancienne du feutre qui n'est pas gardée au coin. Avec « Deux mains » (RM2) : la poupée
 * FERMÉE du socle, puis celle du 2e socle, puis la poupée intérieure qui sort (appui retenu), puis la plus ancienne du feutre
 * hors coins.
 */
function defaultTarget(game: Game): Placed | null {
  if (hasTwoHands(game)) {
    const closedAt = (at: (p: Point) => boolean): Placed | undefined =>
      game.table.find((p) => !p.emerging && at(p));
    const closed = closedAt(atSocle) ?? closedAt(atSocle2);
    if (closed !== undefined) return closed;
    const inner = game.table.find((p) => p.emerging);
    if (inner !== undefined) return inner;
    if (!handFree(game)) return null;
    return game.table.find((p) => !isGuarded(game, p)) ?? null;
  }
  const emerging = game.table.find((p) => p.emerging);
  if (emerging !== undefined) return emerging;
  const socle = game.table.find((p) => atSocle(p));
  if (socle !== undefined) return socle;
  if (!handFree(game)) return null;
  return game.table.find((p) => !isGuarded(game, p)) ?? null;
}

/** La poupée lisible : celle dont l'étiquette est affichée et que visent la loupe et la peinture. null si rien n'est posé. */
export function readableSlot(game: Game): Slot | null {
  return targetPlaced(game)?.slot ?? null;
}

/** Ticks depuis que la poupée visée est lisible (0 si rien n'est visé). */
export function readAge(game: Game): number {
  const target = targetPlaced(game);
  return target === null ? 0 : game.tick - target.readTick;
}

/** Les mains qui s'animent (la 1re, puis la 2e avec « Deux mains »). */
export function activePhases(game: Game): Exclude<Phase, { kind: 'idle' }>[] {
  const out: Exclude<Phase, { kind: 'idle' }>[] = [];
  if (game.phase.kind !== 'idle') out.push(game.phase);
  if (game.phase2.kind !== 'idle') out.push(game.phase2);
  return out;
}

/** Vrai si une main est libre : la 1re, ou la 2e si « Deux mains » est acheté. */
export function handFree(game: Game): boolean {
  return game.phase.kind === 'idle' || (hasTwoHands(game) && game.phase2.kind === 'idle');
}

function focusPainted(game: Game): boolean {
  const target = targetPlaced(game);
  if (target !== null) return target.painted;
  return activePhases(game)[0]?.painted ?? false;
}

function setFocusPainted(game: Game, value: boolean): void {
  const target = targetPlaced(game);
  if (target !== null) target.painted = value;
  else {
    const phase = activePhases(game)[0];
    if (phase !== undefined) phase.painted = value;
  }
}

/** Ce que la compatibilité des anciens tests appelait la phase du socle : `idle`, `choice` (une poupée est lisible), `selling`, `opening`. */
export function kindOf(game: Game): 'idle' | 'choice' | 'selling' | 'opening' {
  if (game.phase.kind !== 'idle') return game.phase.kind;
  if (targetPlaced(game) !== null) return 'choice';
  return game.phase2.kind;
}

// ---------------------------------------------------------------------------------------------------------------
// Arbre de compétences, loupe, Grande (fiches arbre-de-competences.md §3 et §4, loupe.md §2, la-grande.md §2).
// ---------------------------------------------------------------------------------------------------------------

export function owns(game: Game, id: string): boolean {
  return game.purchased.includes(id);
}

/** Les effets de ce type des nœuds possédés. */
function ownedChanges<T extends NodeEffect['type']>(
  game: Game,
  type: T,
): Extract<NodeEffect, { type: T }>[] {
  const out: Extract<NodeEffect, { type: T }>[] = [];
  for (const node of TREE) {
    if (node.change.type === type && owns(game, node.id)) {
      out.push(node.change as Extract<NodeEffect, { type: T }>);
    }
  }
  return out;
}

/** Charges maximales de la loupe : celles de base, ou celles d'un nœud acheté (le plus grand). */
export function loupeMax(game: Game): number {
  let max: number = LOUPE.max;
  for (const change of ownedChanges(game, 'loupeSack')) max = Math.max(max, change.max);
  return max;
}

/** Poupées posées entre deux recharges : celles de base, ou celles d'un nœud acheté (le plus petit). */
export function loupeRechargeDolls(game: Game): number {
  let dolls: number = LOUPE.rechargeDolls;
  for (const change of ownedChanges(game, 'loupeSack'))
    dolls = Math.min(dolls, change.rechargeDolls);
  return dolls;
}

/** Places de garde ouvertes : 0 sans M1, 1 avec M1, 2 avec M2 (le plus grand nombre des nœuds possédés). */
export function guardSlots(game: Game): number {
  let slots = 0;
  for (const change of ownedChanges(game, 'guard')) slots = Math.max(slots, change.slots);
  return slots;
}

/** Vrai si « Deux mains » (M3) est acheté : deux animations en même temps, deux poupées fermées devant soi. */
export function hasTwoHands(game: Game): boolean {
  return owns(game, TWO_HANDS_ID);
}

/**
 * Les nœuds montrés dans la liste minimale : ceux qui sont proposés (parents possédés), sauf la Grande qui a sa carte, les
 * moins chers d'abord, `TREE_LIST_SIZE` au plus. Le vrai panneau de l'arbre (étape 8b) les montrera tous.
 */
export function listedNodes(game: Game): TreeNode[] {
  return offeredNodes(game)
    .filter((node) => node.id !== GRANDE_ID)
    .sort((a, b) => a.price - b.price)
    .slice(0, TREE_LIST_SIZE);
}

/** État d'un nœud dans cette partie (voir core/tree.ts). */
export function stateOf(game: Game, node: TreeNode): NodeState {
  return nodeState(game, node);
}

/**
 * Achète le nœud `id` : prix retiré, effet appliqué. Faux si le nœud n'existe pas, est déjà acheté, grisé par un carrefour,
 * si un parent manque, si son objectif n'est pas rempli ou s'il est trop cher.
 */
export function buyNode(game: Game, id: string): boolean {
  const node = nodeById(id);
  if (node === undefined || !canBuyNode(game, node)) return false;
  game.money = subFloorZero(game.money, num(node.price));
  game.purchased.push(node.id);
  applyNode(game, node, false);
  return true;
}

/** Achète le nœud n° `position` (0, 1, 2…) de la liste minimale (`listedNodes`). Faux si rien à acheter. */
export function buy(game: Game, position: number): boolean {
  const node = listedNodes(game)[position];
  return node !== undefined && buyNode(game, node.id);
}

/** L'offre de la Grande suivante (fiche la-grande.md §2) : numéro, prix, échelle, et si on peut l'acheter (argent mis à part). */
export interface GrandeOffer {
  readonly n: number;
  readonly price: Num;
  readonly scale: Num;
  /**
   * La 1re (n = 1) : le nœud A3 est proposé (ses parents sont possédés). Les suivantes : la précédente est finie (vendue ou
   * ouverte jusqu'au bout), aucun compteur de poupées ni de temps.
   */
  readonly unlocked: boolean;
}

export function grandeOffer(game: Game): GrandeOffer {
  const n = game.grande.bought + 1;
  const node = nodeById(GRANDE_ID);
  const first =
    node !== undefined &&
    (owns(game, GRANDE_ID) ||
      nodeState(game, node) === 'poor' ||
      nodeState(game, node) === 'available');
  const unlocked =
    n === 1 ? first : owns(game, GRANDE_ID) && game.grande.finished >= game.grande.bought;
  return { n, price: grandePrice(n), scale: grandeScale(n), unlocked };
}

/** Vrai si la Grande offerte est débloquée et payable. */
export function canBuyGrande(game: Game): boolean {
  const offer = grandeOffer(game);
  return offer.unlocked && game.money.gte(offer.price);
}

/**
 * Achète la Grande offerte : prix retiré, chaîne tirée à part, placée en TÊTE du tapis (la prochaine posée : elle glisse de
 * son socle au socle de jeu dès que celui-ci est libre). La 1re s'achète par le nœud A3 (même prix). Faux si verrouillée ou
 * trop chère.
 */
export function buyGrande(game: Game): boolean {
  if (!canBuyGrande(game)) return false;
  const offer = grandeOffer(game);
  if (!owns(game, GRANDE_ID)) return buyNode(game, GRANDE_ID);
  game.money = subFloorZero(game.money, offer.price);
  launchGrande(game, offer.n);
  return true;
}

/** Pose la Grande n° `n` en tête du tapis, derrière une poupée qui est déjà en train de glisser sur le socle. */
function launchGrande(game: Game, n: number): void {
  game.grande.bought = n;
  const at = (game.belt[0]?.glide ?? 0) > 0 ? 1 : 0;
  game.belt.splice(at, 0, {
    slot: {
      index: -n,
      doll: drawGrande(game.seed, n),
      scale: grandeScale(n),
      outerPrice: grandePrice(n),
    },
    duration: 0,
    ticks: 0,
    waited: true,
    glide: 0,
    glideTotal: ticksFor(DURATIONS.deliver),
  });
}

/** Vrai si cette poupée est (une couche de) une Grande. */
export function isGrande(slot: Slot): boolean {
  return slot.scale !== undefined;
}

/** La poupée intérieure `doll` de `slot` : même numéro, même échelle (jamais le prix payé, réservé à la couche 1). */
export function innerSlot(slot: Slot, doll: Doll): Slot {
  const curse: Pick<Slot, 'curse'> =
    slot.curse === undefined ? {} : { curse: { malus: slot.curse.malus, outer: false } };
  return slot.scale === undefined
    ? { index: slot.index, doll, ...curse }
    : { index: slot.index, doll, scale: slot.scale, ...curse };
}

/**
 * Effet immédiat d'un nœud qui vient d'être ajouté à `purchased`. `given` : donné au départ, sans payer (la première Grande
 * n'est alors pas livrée).
 */
function applyNode(game: Game, node: TreeNode, given: boolean): void {
  const change = node.change;
  if (change.type === 'grande') {
    if (!given) launchGrande(game, 1);
  } else if (change.type === 'tool' && change.tool === 'peinture') {
    game.paint.pots = Math.min(paintMax(game), Math.max(game.paint.pots, PAINT.startPots));
  } else if (change.type === 'tool' && change.tool === 'carnet') {
    game.orders.gap = ORDERS.firstGap;
    if (game.orders.gap <= 0) startOrder(game);
  } else if (change.type === 'patient') {
    // La commande en cours a commencé sans que la suivante soit annoncée : on la tire maintenant.
    if (game.orders.active !== null && game.orders.next === null) {
      game.orders.next = drawNextOrder(game);
    }
  }
}

/**
 * Vrai si la loupe peut regarder maintenant : achetée, poupée lisible depuis au moins `minReadSeconds`, couche 1 à
 * `LOUPE.lastPeekLayer` (le cœur ne se regarde jamais), pas déjà regardée, une charge restante.
 */
export function canPeek(game: Game): boolean {
  if (!owns(game, LOUPE_ID) || game.loupe.charges <= 0) return false;
  if (malusActive(game, 'loupe')) return false; // « loupe aveugle » : la recharge continue, le regard est refusé
  const target = targetPlaced(game);
  if (target === null || target.slot.doll.layer > LOUPE.lastPeekLayer) return false;
  if (game.tick - target.readTick < ticksFor(INPUT.minReadSeconds)) return false;
  return !target.peeked;
}

/** Regarde dedans : une charge en moins, la poupée lisible est marquée. Aucune phase ne change, `pending` non plus. */
export function peek(game: Game): boolean {
  if (!canPeek(game)) return false;
  const target = targetPlaced(game)!;
  game.loupe.charges--;
  target.peeked = true;
  game.events.peek++;
  return true;
}

/** Contenu immédiat de la poupée lisible si elle a été regardée, sinon null. */
export function peekedContent(game: Game): Content | null {
  const target = targetPlaced(game);
  if (target === null || !target.peeked) return null;
  return target.slot.doll.content;
}

/** Pots de peinture au maximum : celui de base, ou celui d'un palier acheté (le plus grand). */
export function paintMax(game: Game): number {
  let max: number = PAINT.max;
  for (const change of ownedChanges(game, 'paintMax')) max = Math.max(max, change.max);
  return max;
}

/**
 * Facteur de la peinture : celui de base (`PAINT.factor`), celui du vernis (A5a) ou celui de la dorure fine (A5b). Les deux
 * sont exclusifs : un seul est possédé.
 */
export function paintFactorOf(game: Game): number {
  if (owns(game, VARNISH_ID)) return PAINT_VARIANTS.varnish.factor;
  if (owns(game, FINE_GILDING_ID)) return PAINT_VARIANTS.fineGilding.factor;
  return PAINT.factor;
}

/** Vrai si un malus de maudite de cette nature est en cours. */
export function malusActive(game: Game, kind: CurseMalus): boolean {
  return game.malus.some((m) => m.kind === kind);
}

/** Poupées posées que le malus de cette nature dure encore (0 s'il n'est pas en cours). */
export function malusRemaining(game: Game, kind: CurseMalus): number {
  return game.malus.find((m) => m.kind === kind)?.remaining ?? 0;
}

/** Poupée en train d'être secouée (le geste dure `SHAKE.seconds`). */
export function isShaking(game: Game, placed: Placed): boolean {
  return placed.shakeUntil !== undefined && placed.shakeUntil > game.tick;
}

/**
 * Vrai si secouer est possible maintenant (nœud R3) : une poupée visée, lisible depuis 0,25 s, couches 1 à 4 (le cœur ne se
 * secoue pas), pas une Grande, pas déjà secouée ni en train de l'être.
 */
export function canShake(game: Game): boolean {
  if (!owns(game, SHAKE_ID)) return false;
  const target = targetPlaced(game);
  if (target === null || isGrande(target.slot) || target.slot.doll.layer > LOUPE.lastPeekLayer) {
    return false;
  }
  if (target.slot.curse?.outer === true) return false; // une maudite ne se secoue pas
  if (game.tick - target.readTick < ticksFor(INPUT.minReadSeconds)) return false;
  return target.shaken === undefined && !isShaking(game, target);
}

/**
 * Secoue la poupée visée : le geste dure `SHAKE.seconds` (elle ne se vend ni ne s'ouvre pendant ce temps), puis elle
 * « sonne » ou fait « silence » (vide). Aucune phase ne change : on peut secouer pendant qu'une autre poupée s'anime.
 */
export function shake(game: Game): boolean {
  if (!canShake(game)) return false;
  const target = targetPlaced(game)!;
  target.shakeUntil = game.tick + ticksFor(SHAKE.seconds);
  return true;
}

/** Ce que la poupée visée a dit une fois secouée, ou null (pas secouée, ou geste en cours). */
export function shakeResult(game: Game): ShakeResult | null {
  return targetPlaced(game)?.shaken ?? null;
}

/**
 * Ce que dit une poupée secouée. Sans « Oreille fine » : « ça sonne » sauf si elle est vide. Avec R4 : « cliquetis » (pièces),
 * « toc » (poupée), « tic-tac » (piège), « silence » (vide). Le trésor n'existe qu'au cœur, qui ne se secoue pas.
 */
export function shakeSays(game: Game, placed: Placed): ShakeResult {
  const kind = placed.slot.doll.content.kind;
  if (kind === 'empty') return 'silence';
  if (!owns(game, EAR_ID)) return 'sound';
  if (kind === 'coins' || kind === 'treasure') return 'coins';
  if (kind === 'doll') return 'doll';
  return 'trap';
}

/** Les gestes finis disent leur résultat (voir `shakeSays`). */
function resolveShakes(game: Game): void {
  for (const p of game.table) {
    if (p.shakeUntil !== undefined && p.shaken === undefined && p.shakeUntil <= game.tick) {
      p.shaken = shakeSays(game, p);
    }
  }
}

/** Coins de garde ouverts qui n'ont aucune poupée posée en leur centre (0 sans M1). */
export function freeGuardSlots(game: Game): number {
  let free = 0;
  for (let i = 0; i < guardSlots(game); i++) {
    const centre = guardPoint(i);
    if (!game.table.some((p) => p.x === centre.x && p.z === centre.z)) free++;
  }
  return free;
}

/** Le coin de garde libre le plus proche de la poupée visée, ou -1 (aucun coin ouvert, poupée saisie ou qui sort de sa chaîne, coins pleins). */
function nearestFreeGuard(game: Game): number {
  const slots = guardSlots(game);
  const target = targetPlaced(game);
  if (slots === 0 || game.grab !== null || target === null || target.emerging) return -1;
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < slots; i++) {
    const centre = guardPoint(i);
    if (game.table.some((p) => p !== target && p.x === centre.x && p.z === centre.z)) continue;
    const distance = Math.hypot(target.x - centre.x, target.z - centre.z);
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  }
  return best;
}

/** Vrai si garder est possible maintenant (le bouton « Garder » de l'interface est actif). */
export function canKeep(game: Game): boolean {
  return nearestFreeGuard(game) >= 0;
}

/**
 * Garde la poupée visée au coin de garde libre le plus proche (touche R, bouton Y, bouton « Garder » ; nœud M1) : elle ne
 * compte plus dans la règle d'arrivée, n'est plus visée par défaut, et se reprend en la sélectionnant. Faux sans coin libre.
 */
export function keep(game: Game): boolean {
  const best = nearestFreeGuard(game);
  const target = targetPlaced(game);
  if (best < 0 || target === null) return false;
  const centre = guardPoint(best);
  target.x = centre.x;
  target.z = centre.z;
  game.selected = null;
  noteKept(game, target);
  return true;
}

/** Événement `keepSuperbe` : une Superbe (jamais une Grande) vient d'être posée dans un coin de garde, avant ou après V1. */
function noteKept(game: Game, placed: Placed): void {
  if (placed.slot.doll.note === SUPERBE_NOTE && !isGrande(placed.slot)) game.events.keepSuperbe++;
}

/** Les poupées gardées aux coins ouverts, dans l'ordre des coins (une Grande n'est jamais comptée : aucune commande ne la remplit). */
function keptDolls(game: Game): KeptDoll[] {
  const out: KeptDoll[] = [];
  for (let i = 0; i < guardSlots(game); i++) {
    const centre = guardPoint(i);
    const p = game.table.find((q) => !q.emerging && q.x === centre.x && q.z === centre.z);
    if (p !== undefined && !isGrande(p.slot)) {
      out.push({ layer: p.slot.doll.layer, note: p.slot.doll.note, painted: p.painted });
    }
  }
  return out;
}

/** Tire la commande n° `orders.count` du carnet (les poupées gardées sont lues maintenant, RG2) et passe au numéro suivant. */
function drawNextOrder(game: Game): Order {
  const order = drawOrder(game.seed, game.orders.count, {
    golden: owns(game, GOLDEN_ORDERS_ID),
    patient: owns(game, PATIENT_ORDERS_ID),
    hurried: owns(game, HURRIED_ORDERS_ID),
    kept: keptDolls(game),
  });
  game.orders.count++;
  return order;
}

/**
 * Commence la prochaine commande du carnet. Avec « Clients patients » (C3a) elle a été tirée dès que la précédente a commencé
 * (`orders.next`, aucun nouveau tirage) et la suivante est tirée aussitôt, pour être annoncée.
 */
function startOrder(game: Game): void {
  const order = game.orders.next ?? drawNextOrder(game);
  game.orders.next = null;
  game.orders.active = { order, remaining: order.delay };
  if (owns(game, PATIENT_ORDERS_ID)) game.orders.next = drawNextOrder(game);
}

/** La commande en cours est finie (remplie ou partie) : le prochain client viendra dans `ORDERS.gap` poupées. */
function endOrder(game: Game, outcome: 'filled' | 'left'): void {
  const active = game.orders.active;
  if (active === null) return;
  const stats = (game.orders.stats[active.order.id] ??= { filled: 0, left: 0 });
  stats[outcome]++;
  game.orders[outcome]++;
  if (outcome === 'filled') game.events.deliver++;
  game.orders.active = null;
  game.orders.gap = ORDERS.gap;
}

/** Une poupée vient d'être posée sur le socle depuis la file : verrous, loupe, pots et commandes avancent. */
function onDollPlaced(game: Game): void {
  game.dollsPlaced++;
  if (owns(game, LOUPE_ID)) {
    if (game.loupe.charges >= loupeMax(game)) {
      game.loupe.counter = 0;
    } else {
      game.loupe.counter++;
      if (game.loupe.counter >= loupeRechargeDolls(game)) {
        game.loupe.charges++;
        game.loupe.counter = 0;
      }
    }
  }
  if (owns(game, PAINT_ID)) {
    if (game.paint.pots >= paintMax(game)) {
      game.paint.counter = 0;
    } else {
      game.paint.counter++;
      if (game.paint.counter >= PAINT.rechargeDolls) {
        game.paint.pots++;
        game.paint.counter = 0;
      }
    }
  }
  // Les malus des maudites durent un nombre de poupées posées.
  for (const m of game.malus) m.remaining--;
  game.malus = game.malus.filter((m) => m.remaining > 0);
  // « Clients absents » : aucune commande ne commence ni n'avance.
  if (owns(game, ORDERS_ID) && !malusActive(game, 'clients')) {
    const active = game.orders.active;
    if (active !== null) {
      active.remaining--;
      if (active.remaining <= 0) endOrder(game, 'left');
    } else {
      game.orders.gap--;
      if (game.orders.gap <= 0) startOrder(game);
    }
  }
  if (owns(game, COLLECTOR_ID)) advanceCollector(game);
}

// ---------------------------------------------------------------------------------------------------------------
// Poupées maudites (A4), vitrine (V1), collectionneur (C4), copeaux (fiche etape-09.md).
// ---------------------------------------------------------------------------------------------------------------

/** Les malus que la maudite peut porter : les outils possédés, dans l'ordre fixe de `CURSE.malusOrder` (loupe, pinceau, clients). */
export function curseTools(game: Game): CurseMalus[] {
  const has: Record<CurseMalus, boolean> = {
    loupe: owns(game, LOUPE_ID),
    pinceau: owns(game, PAINT_ID),
    clients: owns(game, ORDERS_ID),
  };
  return CURSE.malusOrder.filter((kind) => has[kind]);
}

/**
 * La poupée n° `index` du tapis : sa chaîne tirée, et maudite (avec son malus) si A4 est possédé et que le flux des maudites
 * le dit. Jamais une Grande (elle a son propre tirage).
 */
export function newSlot(game: Game, index: number): Slot {
  const doll = drawDoll(game.seed, index);
  const malus = owns(game, CURSE_ID) ? drawCurse(game.seed, index, curseTools(game)) : null;
  return malus === null ? { index, doll } : { index, doll, curse: { malus, outer: true } };
}

/** Lance le malus d'une maudite qu'on ouvre : `CURSE.malusDolls` poupées posées (le même malus déjà actif est remis à ce nombre). */
export function applyMalus(game: Game, kind: CurseMalus): void {
  const existing = game.malus.find((m) => m.kind === kind);
  if (existing !== undefined) existing.remaining = CURSE.malusDolls;
  else game.malus.push({ kind, remaining: CURSE.malusDolls });
  // « Clients absents » : la commande en cours part sans pénalité ; la suivante (annoncée avec C3a) reste prête.
  if (kind === 'clients') endOrder(game, 'left');
}

/** Ajoute un gain à l'argent et au total gagné dans le monde (base des copeaux). Les amendes et les achats ne passent pas ici. */
function credit(game: Game, amount: Num): void {
  game.money = game.money.add(amount);
  game.earnedThisWorld = game.earnedThisWorld.add(amount);
}

/** Copeaux comptés au recul pour cette partie (voir `copeauxAuRecul`). */
export function copeaux(game: Game): number {
  return copeauxAuRecul(game.earnedThisWorld, game.vitrine);
}

/** Cases pleines de la vitrine : c'est aussi l'événement d'objectif `vitrine` (état, pas compteur). */
function syncVitrineEvent(game: Game): void {
  game.events.vitrine = fullCases(game.vitrine);
}

/** Pourquoi la poupée visée ne se range pas, ou null si elle peut l'être maintenant (nœud V1). */
export type StoreRefusal =
  'locked' | 'noTarget' | 'tooSoon' | 'grande' | 'notSuperbe' | 'caseFull' | 'busy';

export function storeRefusal(game: Game): StoreRefusal | null {
  if (!owns(game, VITRINE_ID)) return 'locked';
  const target = targetPlaced(game);
  if (target === null || target.emerging || game.grab !== null) return 'noTarget';
  if (game.tick - target.readTick < ticksFor(INPUT.minReadSeconds)) return 'tooSoon';
  if (isShaking(game, target)) return 'busy';
  if (isGrande(target.slot)) return 'grande';
  if (target.slot.doll.note !== SUPERBE_NOTE) return 'notSuperbe';
  if (game.vitrine[target.slot.doll.layer - 1] === true) return 'caseFull';
  return null;
}

/** Vrai si la poupée visée peut être rangée dans sa case de la vitrine maintenant. */
export function canStore(game: Game): boolean {
  return storeRefusal(game) === null;
}

/**
 * Range la Superbe visée dans la case de sa couche (touche E, Y maintenu, glisser sur la case ; nœud V1) : la poupée quitte
 * l'établi, la case est pleine (+1 copeau au recul), c'est définitif (seul le collectionneur la reprend). Peinte ou maudite :
 * rangée quand même. Aucune main n'est prise. Faux si `storeRefusal` donne une raison : la poupée ne bouge pas et, sauf pour
 * `locked` et `noTarget`, `lastStoreRefusal` garde le motif (le texte du refus). Un rangement réussi s'ajoute à
 * `showcaseLog` (d'où part la poupée : `dropped` si la main l'a lâchée sur une case, sinon sa place sur l'établi).
 */
export function store(game: Game, dropped?: Point): boolean {
  const refusal = storeRefusal(game);
  if (refusal !== null) {
    if (refusal !== 'locked' && refusal !== 'noTarget')
      game.lastStoreRefusal = { tick: game.tick, reason: refusal };
    return false;
  }
  const target = targetPlaced(game)!;
  const layer = target.slot.doll.layer;
  const before = vitrineCopeaux(game.vitrine);
  const at = game.table.indexOf(target);
  if (at >= 0) game.table.splice(at, 1);
  if (game.selected === target.id) game.selected = null;
  game.vitrine[layer - 1] = true;
  syncVitrineEvent(game);
  logShowcase(game, {
    kind: 'store',
    layer,
    fromX: dropped === undefined ? target.x : dropped.x,
    fromZ: dropped === undefined ? target.z : dropped.z,
    held: dropped !== undefined,
    copeaux: vitrineCopeaux(game.vitrine) - before,
    gain: null,
    completed: fullCases(game.vitrine) === game.vitrine.length,
  });
  if (owns(game, COLLECTOR_ID)) openCollectorOffer(game);
  return true;
}

/** Ajoute un rangement ou une cession au journal des effets de la vitrine (les plus récents seulement). */
function logShowcase(game: Game, event: Omit<ShowcaseEvent, 'seq' | 'tick'>): void {
  game.showcaseSeq++;
  game.showcaseLog.push({ ...event, seq: game.showcaseSeq, tick: game.tick });
  while (game.showcaseLog.length > SHOWCASE_LOG_MAX) game.showcaseLog.shift();
}

/** Ouvre l'offre du collectionneur si le compteur est atteint, qu'aucune offre n'est en cours et que la vitrine n'est pas vide. */
function openCollectorOffer(game: Game): void {
  const c = game.collector;
  if (c.offer !== null || c.dolls < COLLECTOR.everyDolls) return;
  const layer = collectorLayer(game.seed, c.count, game.vitrine);
  if (layer === null) return; // vitrine vide : l'offre attend la 1re case pleine
  c.count++;
  c.offer = { layer, remaining: COLLECTOR.delay };
}

/** Une poupée vient d'être posée (nœud C4) : l'offre en cours dure moins longtemps, ou le compteur avance. */
function advanceCollector(game: Game): void {
  const c = game.collector;
  if (c.offer !== null) {
    c.offer.remaining--;
    if (c.offer.remaining <= 0) {
      c.offer = null;
      c.left++;
      c.dolls = 0;
    }
    return;
  }
  c.dolls++;
  openCollectorOffer(game);
}

/** Vrai si le collectionneur demande une Superbe que la vitrine a, maintenant. */
export function canCede(game: Game): boolean {
  const offer = game.collector.offer;
  return owns(game, COLLECTOR_ID) && offer !== null && game.vitrine[offer.layer - 1] === true;
}

/**
 * Cède au collectionneur la Superbe qu'il demande (touche D, clic du stick droit, bouton de sa carte ; nœud C4) : le gain
 * (`collectorGain`) est versé, la case se vide (un copeau de moins au recul), l'offre se termine et le compteur repart de zéro.
 */
export function cede(game: Game): boolean {
  const offer = game.collector.offer;
  if (!canCede(game) || offer === null) return false;
  const gain = collectorGain(offer.layer);
  const before = vitrineCopeaux(game.vitrine);
  credit(game, gain);
  game.vitrine[offer.layer - 1] = false;
  syncVitrineEvent(game);
  const spot = CASE_POINTS[offer.layer - 1];
  logShowcase(game, {
    kind: 'cede',
    layer: offer.layer,
    fromX: spot === undefined ? 0 : spot.x,
    fromZ: spot === undefined ? 0 : spot.z,
    held: false,
    copeaux: vitrineCopeaux(game.vitrine) - before,
    gain,
    completed: false,
  });
  game.collector.offer = null;
  game.collector.dolls = 0;
  game.collector.ceded++;
  return true;
}

/** La commande en cours que cette poupée (lisible) remplirait si on la vendait, sinon null. */
export function matchingOrder(game: Game, slot: Slot): Order | null {
  return matchingOrderFor(game, slot, game.painted);
}

/** Comme `matchingOrder`, pour une chaîne peinte ou non (la poupée n'est pas forcément la poupée visée). */
function matchingOrderFor(game: Game, slot: Slot, painted: boolean): Order | null {
  const active = game.orders.active;
  if (isGrande(slot)) return null; // aucune commande ne se remplit avec une Grande
  if (active === null || !fillsOrder(active.order, slot.doll, painted)) return null;
  return active.order;
}

/** Ce que rapporterait la vente de cette poupée : son prix, ou `arrondi(M × prix)` si elle remplit la commande. */
export function sellGain(game: Game, slot: Slot): Num {
  return sellGainFor(game, slot, game.painted);
}

function sellGainFor(game: Game, slot: Slot, painted: boolean): Num {
  const order = matchingOrderFor(game, slot, painted);
  const price = slotPrice(slot);
  return order === null ? price : roundHalfUp(price.mul(order.mult));
}

/** Une poupée posée qui remplirait la commande en cours si on la livrait maintenant (touche C), et ce qu'elle rapporterait. */
export interface DeliveryCandidate {
  readonly placed: Placed;
  readonly gain: Num;
  /** Elle est gardée à un coin. */
  readonly kept: boolean;
}

/**
 * Les poupées qu'on peut livrer maintenant (RG3) : la poupée visée si elle remplit la commande (posée, ne sortant pas d'une
 * chaîne, lisible depuis 0,25 s, pas en train d'être secouée), puis les poupées gardées aux coins qui la remplissent, dans
 * l'ordre des coins. Vide sans commande en cours ou pendant une saisie.
 */
export function deliveryCandidates(game: Game): DeliveryCandidate[] {
  const out: DeliveryCandidate[] = [];
  if (game.orders.active === null || game.grab !== null) return out;
  const consider = (p: Placed | null): void => {
    if (p === null || p.emerging || out.some((c) => c.placed === p)) return;
    if (game.tick - p.readTick < ticksFor(INPUT.minReadSeconds) || isShaking(game, p)) return;
    if (matchingOrderFor(game, p.slot, p.painted) === null) return;
    out.push({ placed: p, gain: sellGainFor(game, p.slot, p.painted), kept: isGuarded(game, p) });
  };
  consider(targetPlaced(game));
  for (let i = 0; i < guardSlots(game); i++) {
    const centre = guardPoint(i);
    consider(game.table.find((p) => p.x === centre.x && p.z === centre.z) ?? null);
  }
  return out;
}

/** La poupée que livrerait la touche C : celle au gain le plus haut ; à égalité, la poupée visée, puis le coin de plus petit numéro. */
export function bestDelivery(game: Game): DeliveryCandidate | null {
  let best: DeliveryCandidate | null = null;
  for (const candidate of deliveryCandidates(game)) {
    if (best === null || candidate.gain.gt(best.gain)) best = candidate;
  }
  return best;
}

/**
 * Livre la meilleure poupée (touche C, croix ←, bouton de la carte de commande ; RG3) : même chemin que vendre, le gain est
 * `arrondi(M × prix)`. Aucune main libre : refusé (« une main à la fois »). Aucun candidat : rien.
 */
export function deliver(game: Game): ActResult {
  const best = bestDelivery(game);
  if (best === null) return 'ignored';
  if (!handFree(game)) return refuse(game, best.placed);
  begin(game, best.placed, 'sell');
  return 'executed';
}

/** Vrai si la peinture peut s'appliquer maintenant : achetée, un pot, chaîne pas déjà peinte, poupée lisible depuis 0,25 s. */
export function canPaint(game: Game): boolean {
  if (!owns(game, PAINT_ID) || game.paint.pots <= 0 || game.painted) return false;
  if (malusActive(game, 'pinceau')) return false; // « pinceau sec » : la recharge continue, peindre est refusé
  const slot = readableSlot(game);
  if (slot === null || readAge(game) < ticksFor(INPUT.minReadSeconds)) return false;
  // « Dorure fine » (A5b) : pas de peinture sous la couche `minLayer`.
  return !(owns(game, FINE_GILDING_ID) && slot.doll.layer < PAINT_VARIANTS.fineGilding.minLayer);
}

/** Peint la chaîne : un pot en moins. La phase et `pending` ne changent pas (il faut encore choisir). */
export function paint(game: Game): boolean {
  if (!canPaint(game)) return false;
  game.paint.pots--;
  game.paint.uses++;
  game.events.paint++;
  game.painted = true;
  return true;
}

const OPENED = new WeakMap<object, Content>();

/** Contenu réellement obtenu à l'ouverture : pièces et trésor × le facteur de la peinture (`paintFactorOf` au début de l'ouverture) si la chaîne est peinte (arrondi à l'entier). */
export function openedContent(phase: Extract<Phase, { kind: 'opening' }>): Content {
  const content = phase.slot.doll.content;
  if (!phase.painted || (content.kind !== 'coins' && content.kind !== 'treasure')) return content;
  const cached = OPENED.get(phase);
  if (cached !== undefined) return cached;
  const result: Content = {
    kind: content.kind,
    amount: roundHalfUp(content.amount.mul(phase.paintFactor ?? PAINT.factor)),
  };
  OPENED.set(phase, result);
  return result;
}

/** Prix de vente de la poupée posée : le seul point de calcul (la Grande : couche 1 = prix payé, le reste × l'échelle). */
export function slotPrice(slot: Slot): Num {
  if (slot.outerPrice !== undefined && slot.doll.layer === 1) return slot.outerPrice;
  // Maudite (A4) : fermée elle vaut `CURSE.sellFactor` × son prix, une poupée de sa chaîne `CURSE.priceFactor` ×.
  if (slot.curse !== undefined) {
    return slot.curse.outer
      ? cursedSellPrice(slot.doll.layer, slot.doll.note)
      : cursedChainPrice(slot.doll.layer, slot.doll.note);
  }
  return scaledSalePrice(slot.doll.layer, slot.doll.note, slot.scale);
}

/**
 * « Renoncé » (fiche boucle-de-base §R3.2 C) : pour une ouverture dont le contenu n'est pas une poupée, le prix de vente
 * de la poupée ouverte si ce qui en sort vaut STRICTEMENT moins (pièces ou trésor peints compris, piège = moins l'argent
 * retiré, vide = 0), sinon null. Aussi null hors d'une ouverture et pour une poupée intérieure.
 */
export function forgone(phase: Phase): Num | null {
  if (phase.kind !== 'opening') return null;
  const content = phase.slot.doll.content;
  if (content.kind === 'doll') return null;
  const price = slotPrice(phase.slot);
  const opened = openedContent(phase);
  let obtained: Num;
  if (opened.kind === 'coins' || opened.kind === 'treasure') obtained = opened.amount;
  else if (opened.kind === 'trap') obtained = (phase.loss ?? opened.amount).neg();
  else obtained = num(0);
  return obtained.lt(price) ? price : null;
}

/** Tick (de la phase `opening`) où la révélation commence : la poupée intérieure devient lisible. */
function revealStartTick(): number {
  const tl = openingTimeline('doll');
  return tl.shake + tl.split;
}

/** Début de la queue d'un trésor (en ticks de la phase) : elle n'est jamais écourtée. */
function treasureTailStart(): number {
  const tl = openingTimeline('treasure');
  return tl.total - tl.tail;
}

/** Vrai si un appui peut écourter cette phase (vente, ouverture hors queue du trésor). */
export function isRushable(phase: Phase): boolean {
  if (phase.kind === 'selling') return true;
  if (phase.kind !== 'opening') return false;
  return !(phase.slot.doll.content.kind === 'treasure' && phase.elapsed >= treasureTailStart());
}

/**
 * Avance de la phase à chaque tick (en ticks de phase) : 1, ou `rushRate` si un appui l'a écourtée. La queue du
 * trésor revient à 1 (le dernier pas avant elle atterrit exactement sur son début).
 */
export function phaseRate(phase: Phase): number {
  if ((phase.kind !== 'selling' && phase.kind !== 'opening') || !phase.rushed) return 1;
  if (phase.kind === 'opening' && phase.slot.doll.content.kind === 'treasure') {
    const tailStart = treasureTailStart();
    return phase.elapsed >= tailStart ? 1 : Math.min(INPUT.rushRate, tailStart - phase.elapsed);
  }
  return INPUT.rushRate;
}

/** Temps de la phase (ticks, avec la fraction `alpha` du tick en cours, à la vitesse de la phase), borné à sa durée. */
export function phaseTime(phase: Phase, alpha: number): number {
  if (phase.kind === 'idle') return 0;
  return Math.min(phase.duration, phase.elapsed + alpha * phaseRate(phase));
}

// ---------------------------------------------------------------------------------------------------------------
// Choix : vendre, ouvrir (une seule animation à la fois).
// ---------------------------------------------------------------------------------------------------------------

/** Retire la poupée de l'établi et lance l'animation de vente ou d'ouverture, à l'endroit où elle se trouve. */
function begin(game: Game, placed: Placed, action: Action): void {
  const at = game.table.indexOf(placed);
  if (at >= 0) game.table.splice(at, 1);
  if (game.selected === placed.id) game.selected = null;
  const { slot, x, z, painted } = placed;
  const hand = game.phase.kind === 'idle' ? 'phase' : 'phase2';
  if (action === 'sell') {
    const delivery = matchingOrderFor(game, slot, painted);
    game[hand] = {
      kind: 'selling',
      slot,
      x,
      z,
      gain: sellGainFor(game, slot, painted),
      elapsed: 0,
      duration: ticksFor(DURATIONS.sell),
      rushed: false,
      painted,
      delivery,
    };
    if (delivery !== null) endOrder(game, 'filled');
    // « Oreille fine » (R4) : vendre une poupée que la secousse disait vide compte (une vente, pas une livraison).
    else if (placed.shaken === 'silence') game.events.sellSilent++;
  } else {
    game.opens++;
    if (isGrande(slot) && slot.doll.layer === 1) game.events.grandeOpened++;
    // Maudite (A4) : la 1re ouverture de la maudite elle-même (pas de ses poupées intérieures) lance son malus.
    if (slot.curse?.outer === true) {
      game.cursesOpened++;
      applyMalus(game, slot.curse.malus);
    }
    game[hand] = {
      kind: 'opening',
      slot,
      x,
      z,
      elapsed: 0,
      duration: openingTimeline(slot.doll.content.kind).total,
      rushed: false,
      painted,
      paintFactor: paintFactorOf(game),
    };
  }
}

/** Refuse un ordre : « une main à la fois » (l'interface le dit, la poupée frémit). */
function refuse(game: Game, target: Placed): ActResult {
  game.lastRefusal = { tick: game.tick, id: target.id };
  return 'busy';
}

/**
 * Appui du joueur sur vendre ou ouvrir, appliqué à la poupée visée (`targetPlaced`). Dans tous les cas où il ne se passe
 * rien, rien n'est mémorisé.
 * - Poupée lisible depuis moins de `minReadSeconds` : ignoré.
 * - Poupée qui sort de la chaîne en cours : retenu, joué quand l'ouverture est finie ; un nouvel appui remplace le précédent.
 * - Autre poupée, main libre : exécuté tout de suite.
 * - Autre poupée, vente ou ouverture en cours : refusé (`busy`), une main à la fois.
 * - Aucune poupée visée, vente ou ouverture en cours : le reste de la phase se joue plus vite (une fois par phase).
 * - Queue du trésor, rien à faire : ignoré.
 */
export function act(game: Game, action: Action): ActResult {
  if (game.grab !== null) return 'ignored'; // en mode saisie, les touches vendre / ouvrir ne font rien
  const target = targetPlaced(game);
  if (target !== null) {
    if (game.tick - target.readTick < ticksFor(INPUT.minReadSeconds)) return 'ignored';
    if (isShaking(game, target)) return 'ignored'; // la poupée est dans les mains, on la secoue
    if (target.emerging) {
      game.pending = action;
      game.pendingFor = target.id;
      return 'held';
    }
    if (!handFree(game)) return refuse(game, target);
    begin(game, target, action);
    return 'executed';
  }
  const rushable = activePhases(game).find((phase) => isRushable(phase) && !phase.rushed);
  if (rushable !== undefined) {
    rushable.rushed = true;
    return 'rushed';
  }
  return 'ignored';
}

// ---------------------------------------------------------------------------------------------------------------
// Gestes : sélectionner, saisir, déplacer, lâcher (comptoir = vendre), annuler.
// ---------------------------------------------------------------------------------------------------------------

/** Sélectionne une poupée de l'établi, y compris celle qui sort de sa chaîne (vendre / ouvrir y est alors retenu). */
export function select(game: Game, id: number): boolean {
  const placed = placedById(game, id);
  if (placed === null) return false;
  game.selected = id;
  return true;
}

/** Passe à la poupée suivante (+1) ou précédente (−1) dans l'ordre de `selectables`, en boucle. */
function cycle(game: Game, step: 1 | -1): void {
  const list = selectables(game);
  if (list.length === 0) return;
  const current = targetPlaced(game);
  const at = current === null ? -1 : list.findIndex((p) => p.id === current.id);
  const next = list[(at + step + list.length) % list.length];
  if (next !== undefined) game.selected = next.id;
}

/** Saisit une poupée : elle suit les ordres de déplacement jusqu'à `drop` ou `cancel`. */
export function grabPlaced(game: Game, id: number): boolean {
  const placed = placedById(game, id);
  if (placed === null || placed.emerging || game.grab !== null) return false;
  game.selected = id;
  game.grab = {
    id,
    fromX: placed.x,
    fromZ: placed.z,
    rawX: placed.x,
    rawZ: placed.z,
    groundX: placed.x,
    groundZ: placed.z,
    vx: 0,
    vz: 0,
    outside: false,
  };
  return true;
}

/** Pose la poupée saisie sous le point visé : le feutre est clamé, le comptoir l'attire (aimant), hors de l'établi on note `outside`. */
function aimGrab(game: Game, x: number, z: number, ground: Point = { x, z }): void {
  const grab = game.grab;
  if (grab === null) return;
  const placed = placedById(game, grab.id);
  if (placed === null) return;
  grab.rawX = x;
  grab.rawZ = z;
  grab.groundX = ground.x;
  grab.groundZ = ground.z;
  // Une case de la vitrine (nœud V1) est hors du feutre mais on peut y lâcher une Superbe : ce n'est pas « hors de l'établi ».
  grab.outside = !inFelt({ x, z }) && !(owns(game, VITRINE_ID) && vitrineCaseAt(ground) >= 0);
  const q = snapToTargets(clampToFelt({ x, z }), guardSlots(game), hasTwoHands(game));
  placed.x = q.x;
  placed.z = q.z;
}

/**
 * Déplace la poupée saisie vers le point visé (souris). `ground` : le point où le rayon du curseur coupe le sol des cases de
 * la vitrine (il désigne la case) ; absent, c'est le point (x, z).
 */
export function moveGrab(game: Game, x: number, z: number, ground?: Point): void {
  aimGrab(game, x, z, ground);
}

/** Déplace la poupée saisie d'un pas de flèche (1 / `keyStepDivisions` du feutre), à partir du point visé non aimanté. */
export function nudgeGrab(game: Game, dx: -1 | 0 | 1, dz: -1 | 0 | 1): void {
  const grab = game.grab;
  if (grab === null) return;
  const step = keyStep();
  const q = clampToFelt({ x: grab.rawX + dx * step.x, z: grab.rawZ + dz * step.z });
  aimGrab(game, q.x, q.z);
}

/** Annule le déplacement : la poupée revient où elle était. */
export function cancelGrab(game: Game): boolean {
  const grab = game.grab;
  if (grab === null) return false;
  game.grab = null;
  const placed = placedById(game, grab.id);
  if (placed !== null) {
    placed.x = grab.fromX;
    placed.z = grab.fromZ;
  }
  return true;
}

/** Vrai si une autre poupée tient le socle (posée, en train de s'animer, ou en train d'y glisser). */
function socleTaken(game: Game, except: Placed | null): boolean {
  if (game.table.some((p) => p !== except && atSocle(p))) return true;
  if (activePhases(game).some((phase) => atSocle(phase))) return true;
  if (game.grab !== null && (except === null || game.grab.id !== except.id)) {
    if (atSocle({ x: game.grab.fromX, z: game.grab.fromZ })) return true;
  }
  const head = game.belt[0];
  return head !== undefined && head.glide > 0 && head.toSocle2 !== true;
}

/** Vrai si une autre poupée tient le 2e socle (posée, en train de s'animer, saisie d'où elle vient, ou en train d'y glisser). */
function socle2Taken(game: Game, except: Placed | null): boolean {
  if (game.table.some((p) => p !== except && atSocle2(p))) return true;
  if (activePhases(game).some((phase) => atSocle2(phase))) return true;
  if (game.grab !== null && (except === null || game.grab.id !== except.id)) {
    if (atSocle2({ x: game.grab.fromX, z: game.grab.fromZ })) return true;
  }
  const head = game.belt[0];
  return head !== undefined && head.glide > 0 && head.toSocle2 === true;
}

/**
 * Lâche la poupée saisie : sur le comptoir, elle est vendue (comme la touche V : si la vente est refusée elle revient) ;
 * dans le rayon du socle, elle y retourne si le socle est libre, sinon elle revient ; sur le feutre elle reste là où elle
 * est ; hors de l'établi elle revient.
 */
export function dropGrab(game: Game): boolean {
  const grab = game.grab;
  if (grab === null) return false;
  const placed = placedById(game, grab.id);
  game.grab = null;
  if (placed === null) return false;
  const restore = (): void => {
    placed.x = grab.fromX;
    placed.z = grab.fromZ;
  };
  if (grab.outside) {
    restore();
    return false;
  }
  // Lâchée sur une case de la vitrine : la Superbe est rangée dans la case de sa couche (même si on a visé une autre case).
  if (owns(game, VITRINE_ID) && vitrineCaseAt({ x: grab.groundX, z: grab.groundZ }) >= 0) {
    const dropped = { x: placed.x, z: placed.z }; // où la main l'a lâchée : le glissé part de là
    restore();
    game.selected = placed.id;
    return store(game, dropped);
  }
  const spot = spotAt({ x: placed.x, z: placed.z }, guardSlots(game), hasTwoHands(game));
  if (spot === 'guard') {
    const centre = guardPoint(guardSlotAt({ x: placed.x, z: placed.z }, guardSlots(game)));
    if (game.table.some((p) => p !== placed && p.x === centre.x && p.z === centre.z)) {
      restore(); // le coin est pris
      return false;
    }
    const wasThere = grab.fromX === centre.x && grab.fromZ === centre.z;
    placed.x = centre.x;
    placed.z = centre.z;
    game.selected = null; // gardée : la sélection revient à la poupée du socle
    if (!wasThere) noteKept(game, placed);
    return true;
  }
  if (spot === 'counter') {
    game.selected = placed.id;
    if (act(game, 'sell') === 'executed') return true;
    restore();
    return false;
  }
  if (spot === 'socle' || spot === 'socle2') {
    const taken = spot === 'socle' ? socleTaken(game, placed) : socle2Taken(game, placed);
    if (taken) {
      restore();
      return false;
    }
    const s = spot === 'socle' ? soclePoint() : socle2Point();
    placed.x = s.x;
    placed.z = s.z;
  }
  return true;
}

/** Applique l'inclinaison du stick à la poupée saisie, à chaque tick. */
function advanceGrab(game: Game): void {
  const grab = game.grab;
  if (grab === null || (grab.vx === 0 && grab.vz === 0)) return;
  const dt = 1 / TICKS_PER_SECOND;
  const step = keyStep();
  const width = step.x * GESTURES.keyStepDivisions;
  const depth = step.z * GESTURES.keyStepDivisions;
  // Le stick ne sort jamais du feutre : lâcher au bord pose la poupée, au lieu de l'annuler.
  const q = clampToFelt({
    x: grab.rawX + grab.vx * PAD.stickSpeed * width * dt,
    z: grab.rawZ + grab.vz * PAD.stickSpeed * depth * dt,
  });
  aimGrab(game, q.x, q.z);
}

/** Exécute une commande du joueur (le résultat éventuel d'un choix est ignoré : l'état suffit). */
export function perform(game: Game, command: Command): void {
  if (typeof command === 'object') {
    switch (command.kind) {
      case 'select':
        select(game, command.id);
        return;
      case 'grab':
        grabPlaced(game, command.id);
        return;
      case 'move':
        moveGrab(game, command.x, command.z, command.ground);
        return;
      case 'push':
        if (game.grab !== null) {
          game.grab.vx = command.x;
          game.grab.vz = command.z;
        }
        return;
      case 'buy':
        buyNode(game, command.id);
        return;
    }
  }
  switch (command) {
    case 'sell':
    case 'open':
      act(game, command);
      return;
    case 'left':
      if (game.grab !== null) nudgeGrab(game, -1, 0);
      else act(game, 'sell');
      return;
    case 'right':
      if (game.grab !== null) nudgeGrab(game, 1, 0);
      else act(game, 'open');
      return;
    case 'up':
      nudgeGrab(game, 0, -1);
      return;
    case 'down':
      nudgeGrab(game, 0, 1);
      return;
    case 'selectNext':
      cycle(game, 1);
      return;
    case 'selectPrev':
      cycle(game, -1);
      return;
    case 'grabToggle':
      if (game.grab !== null) dropGrab(game);
      else grabSelected(game);
      return;
    case 'grabSelected':
      grabSelected(game);
      return;
    case 'drop':
      dropGrab(game);
      return;
    case 'cancel':
      cancelGrab(game);
      return;
    case 'peek':
      peek(game);
      return;
    case 'paint':
      paint(game);
      return;
    case 'shake':
      shake(game);
      return;
    case 'keep':
      keep(game);
      return;
    case 'deliver':
      deliver(game);
      return;
    case 'store':
      store(game);
      return;
    case 'cede':
      cede(game);
      return;
    case 'buy1':
      buy(game, 0);
      return;
    case 'buy2':
      buy(game, 1);
      return;
    case 'buy3':
      buy(game, 2);
      return;
    case 'buyGrande':
      buyGrande(game);
      return;
  }
}

function grabSelected(game: Game): void {
  const target = targetPlaced(game);
  if (target !== null) grabPlaced(game, target.id);
}

// ---------------------------------------------------------------------------------------------------------------
// Fin des phases, arrivée des poupées.
// ---------------------------------------------------------------------------------------------------------------

/** La poupée intérieure de la chaîne sort à la même place, fermée et lisible (elle compte aussitôt parmi les poupées fermées). */
function emerge(game: Game, phase: Extract<Phase, { kind: 'opening' }>, content: Content): void {
  if (content.kind !== 'doll') return;
  game.table.push({
    id: game.nextId++,
    slot: innerSlot(phase.slot, content.doll),
    x: phase.x,
    z: phase.z,
    readTick: game.tick,
    painted: phase.painted,
    peeked: false,
    emerging: true,
  });
}

/** Libère la main de cette phase (la 1re ou la 2e). */
function release(game: Game, phase: Exclude<Phase, { kind: 'idle' }>): void {
  if (game.phase === phase) game.phase = { kind: 'idle' };
  else if (game.phase2 === phase) game.phase2 = { kind: 'idle' };
}

/** La chaîne d'une Grande est finie (vendue, ou ouverte sans poupée dedans) : la suivante peut être offerte. */
function endGrandeChain(game: Game, slot: Slot): void {
  if (isGrande(slot)) game.grande.finished++;
}

/**
 * Fin de chaîne : la sélection revient à la poupée par défaut. Avec « Deux mains » (RM2), une sélection qui désigne une autre
 * poupée encore posée reste : l'étiquette ne saute pas seule.
 */
function endChainSelection(game: Game): void {
  if (hasTwoHands(game) && game.selected !== null && placedById(game, game.selected) !== null)
    return;
  game.selected = null;
}

/**
 * Avec « Deux mains » (RM2) : quand la poupée par défaut est fermée, elle devient la sélection (comme un clic). Elle ne change
 * ensuite qu'après une action du joueur sur elle, par Tab / clic / LB-RB, ou si elle quitte l'établi.
 */
function syncSelection(game: Game): void {
  if (!hasTwoHands(game) || game.selected !== null) return;
  const target = defaultTarget(game);
  if (target !== null && !target.emerging) game.selected = target.id;
}

function finishPhase(game: Game, phase: Exclude<Phase, { kind: 'idle' }>): void {
  switch (phase.kind) {
    case 'selling':
      credit(game, phase.gain);
      endChainSelection(game);
      release(game, phase);
      endGrandeChain(game, phase.slot);
      return;
    case 'opening': {
      const content = phase.slot.doll.content;
      if (content.kind === 'doll') {
        release(game, phase);
        const inner = game.table.find((p) => p.emerging && p.slot.index === phase.slot.index);
        if (inner === undefined) return;
        inner.emerging = false;
        const mine = game.pendingFor === null || game.pendingFor === inner.id;
        const held = mine ? game.pending : null;
        if (held !== null) {
          game.pending = null;
          game.pendingFor = null;
        }
        if (held !== null) begin(game, inner, held);
        return;
      }
      const opened = openedContent(phase);
      if (opened.kind === 'coins' || opened.kind === 'treasure') {
        credit(game, opened.amount);
      } else if (opened.kind === 'trap') {
        game.seenTrap = true; // l'amende a déjà été retirée à la révélation
      } else if (opened.kind === 'empty' && phase.painted && owns(game, VARNISH_ID)) {
        // « Vernis » (A5a) : une poupée peinte qui s'ouvre vide rend le pot (jamais plus que le maximum).
        game.paint.pots = Math.min(
          paintMax(game),
          game.paint.pots + PAINT_VARIANTS.varnish.refundPots,
        );
      }
      endChainSelection(game);
      release(game, phase);
      endGrandeChain(game, phase.slot);
      return;
    }
  }
}

/**
 * Nombre de poupées fermées devant soi (fiche §2.4) : sur le socle, sur le feutre, sur le tapis, et la chaîne dont
 * l'ouverture n'a pas encore fait sortir sa poupée intérieure. La Grande ne compte pas, ni ses poupées intérieures.
 */
export function closedAhead(game: Game): number {
  let count = 0;
  for (const p of game.table) if (!isGrande(p.slot) && !isGuarded(game, p)) count++;
  for (const b of game.belt) if (!isGrande(b.slot)) count++;
  for (const phase of activePhases(game)) {
    if (
      phase.kind === 'opening' &&
      !isGrande(phase.slot) &&
      phase.slot.doll.content.kind === 'doll' &&
      phase.elapsed < revealStartTick()
    ) {
      count++;
    }
  }
  return count;
}

/** Poupées fermées devant soi au plus quand la suivante part : 1, ou 2 avec « Deux mains » (fiche §2.4). */
export function maxClosedAhead(game: Game): number {
  return hasTwoHands(game) ? DELIVERY.twoHandsClosedAhead : DELIVERY.maxClosedAhead;
}

/** Vrai quand l'établi est vide : les mains sont libres et il ne reste aucune poupée fermée devant soi (critère 7'). */
export function benchEmpty(game: Game): boolean {
  return activePhases(game).length === 0 && closedAhead(game) === 0;
}

/** Ticks avant que l'écart minimal avec le départ précédent soit écoulé (0 = écoulé). */
export function departWait(game: Game): number {
  return Math.max(0, game.lastDepartTick + game.beltInterval - game.tick);
}

/**
 * Vrai quand le prochain départ n'attend que parce qu'il reste trop de poupées fermées devant soi, dont au moins une
 * laissée sur le feutre (l'interface le dit en texte : la suivante attend). Faux sinon.
 */
export function heldByFelt(game: Game): boolean {
  return (
    departWait(game) === 0 &&
    closedAhead(game) > maxClosedAhead(game) &&
    game.table.some(
      (p) => !isGrande(p.slot) && !p.emerging && !atSocle(p) && !atSocle2(p) && !isGuarded(game, p),
    )
  );
}

/** Une poupée normale part du début du tapis. */
function depart(game: Game): void {
  const queued = game.replay.shift();
  const index = queued === undefined ? game.nextIndex++ : queued.index;
  game.belt.push({
    slot: newSlot(game, index),
    duration: game.beltInterval,
    ticks: 0,
    waited: false,
    glide: 0,
    glideTotal: ticksFor(DELIVERY.glideSeconds),
    ...(queued?.counted === true ? { uncounted: true } : {}),
  });
  game.lastDepartTick = game.tick;
}

/** La poupée de tête du tapis se pose sur le socle, ou sur le 2e socle (lisible aussitôt). */
function land(game: Game, spot: 'socle' | 'socle2'): void {
  const head = game.belt.shift();
  if (head === undefined) return;
  const s = spot === 'socle2' ? socle2Point() : soclePoint();
  game.table.push({
    id: game.nextId++,
    slot: head.slot,
    x: s.x,
    z: s.z,
    readTick: game.tick,
    painted: false,
    peeked: false,
    emerging: false,
  });
  if (head.uncounted !== true) onDollPlaced(game);
}

function advanceBelt(game: Game): void {
  for (const b of game.belt) if (b.ticks < b.duration) b.ticks++;
  const head = game.belt[0];
  if (head !== undefined) {
    if (head.glide > 0) {
      head.glide--;
      if (head.glide === 0) land(game, head.toSocle2 === true ? 'socle2' : 'socle');
    } else if (head.ticks >= head.duration) {
      // Le socle d'abord ; avec « Deux mains » le 2e socle s'il est libre (même glissement) ; sinon elle attend sur le tapis.
      // Une Grande ne va jamais au 2e socle.
      if (!socleTaken(game, null)) {
        if (head.waited) head.glide = head.glideTotal;
        else land(game, 'socle');
      } else if (hasTwoHands(game) && !isGrande(head.slot) && !socle2Taken(game, null)) {
        head.glide = head.glideTotal;
        head.toSocle2 = true;
      } else head.waited = true;
    }
  }
  if (departWait(game) === 0 && closedAhead(game) <= maxClosedAhead(game)) depart(game);
}

/** Un tick de logique (1 / TICKS_PER_SECOND seconde). */
export function step(game: Game): void {
  game.tick++;
  for (const hand of ['phase', 'phase2'] as const) stepHand(game, game[hand]);
  resolveShakes(game);
  advanceGrab(game);
  advanceBelt(game);
  syncSelection(game);
}

/** Avance d'un tick l'animation d'une main (si elle s'anime). */
function stepHand(game: Game, phase: Phase): void {
  if (phase.kind === 'idle') return;
  const before = phase.elapsed;
  phase.elapsed += phaseRate(phase);
  // La poupée intérieure d'une ouverture devient lisible au début de la révélation.
  const reveal = revealStartTick();
  if (phase.kind === 'opening' && before < reveal && phase.elapsed >= reveal) {
    const content = phase.slot.doll.content;
    if (content.kind === 'doll') emerge(game, phase, content);
    if (content.kind === 'trap') {
      // Le core connaît la perte réelle à la révélation : on la retire et on la mémorise (l'interface l'affiche).
      phase.loss = trapLoss(game.money, content.amount);
      game.money = subFloorZero(game.money, phase.loss);
    }
  }
  if (phase.elapsed >= phase.duration) finishPhase(game, phase);
}

/**
 * Position le long du tapis d'une poupée de `belt` : de 0 (début du tapis) à 1 (bout du tapis, devant le socle), puis au-delà
 * de 1 jusqu'à 2 pendant le glissement sur le socle (2 = posée). Lecture pure pour le rendu.
 */
export function beltProgress(b: BeltDoll): number {
  if (b.glideTotal > 0 && b.glide > 0) return 2 - b.glide / b.glideTotal;
  return b.duration <= 0 ? 1 : b.ticks / b.duration;
}
