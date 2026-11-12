// État de la partie et règles : tapis, socle, feutre, vendre / ouvrir, animations comptées en ticks.
// Pur : aucune dépendance au rendu. L'état est un objet simple (sérialisable), modifié par `step` et `perform`.
import { DELIVERY, LOUPE, ORDERS, PAINT } from '../data/balance.ts';
import { DURATIONS, INPUT } from '../data/feel.ts';
import {
  GOLDEN_ORDERS_ID,
  GRANDE,
  LOUPE_ID,
  ORDERS_ID,
  PAINT_ID,
  PATIENT_ORDERS_ID,
  SHOP,
  SHOP_VISIBLE,
  type ShopItem,
} from '../data/shop.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { GESTURES, PAD, SOCLE } from '../data/workbench.ts';
import {
  clampToFelt,
  inFelt,
  keyStep,
  snapToTargets,
  soclePoint,
  spotAt,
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
import { num, roundHalfUp, subFloorZero, type Num } from './numbers.ts';
import {
  createOrdersState,
  drawOrder,
  fillsOrder,
  type Order,
  type OrdersState,
} from './orders.ts';

export type Action = 'sell' | 'open';

/**
 * Toute commande du joueur. Un choix (vendre, ouvrir) ; la loupe, la peinture, l'achat de l'article n° 1 à 3 de la boutique
 * ou celui de la Grande ; les flèches (vendre / ouvrir, ou déplacer la poupée saisie) ; la sélection (Tab, LB / RB) ;
 * la saisie au clavier (Entrée) ou à la manette (gâchette) ; et les gestes de la souris, de la manette (`push`).
 * Un clavier, une souris et une manette donnent la même suite de commandes pour le même geste (règle d'or 8).
 */
export type Command =
  | Action
  | 'peek'
  | 'paint'
  | 'buy1'
  | 'buy2'
  | 'buy3'
  | 'buyGrande'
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
  | { readonly kind: 'move'; readonly x: number; readonly z: number }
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
}

/**
 * Ce que fait la main (une seule animation à la fois). Un nouvel objet est créé à chaque changement de phase ; `elapsed`
 * (ticks) avance dans le même objet. `x`, `z` : où la poupée s'anime (le socle, ou sa place sur le feutre, ou le comptoir).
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
      /** La chaîne est peinte : pièces et trésor × `PAINT.factor` (voir `openedContent`). */
      painted: boolean;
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
}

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
  /** Vitesse du stick de la manette (−1 à 1 par axe). */
  vx: number;
  vz: number;
  /** Le point visé est hors du feutre : lâcher annule. */
  outside: boolean;
}

export interface Game {
  readonly seed: number;
  money: Num;
  /** Numéro de la prochaine poupée à livrer sur le tapis. */
  nextIndex: number;
  /** Poupées fermées posées sur l'établi (socle et feutre), dans l'ordre d'arrivée. */
  table: Placed[];
  /** Numéro de la prochaine `Placed`. */
  nextId: number;
  /** Poupées sur le tapis, la plus avancée en premier (une Grande achetée y attend, devant les autres). */
  belt: BeltDoll[];
  /** Tick du dernier départ du tapis (négatif au début : la 1re poupée est comptée partie A secondes avant son arrivée). */
  lastDepartTick: number;
  /** La main : vente ou ouverture en cours (une seule animation à la fois). */
  phase: Phase;
  /** Ticks de logique exécutés. */
  tick: number;
  /** Poupée sélectionnée (`Placed.id`) ; null = la poupée par défaut (voir `targetPlaced`). Revient à null à la fin de chaque chaîne. */
  selected: number | null;
  /** Poupée saisie, ou null. */
  grab: Grab | null;
  /** Appui retenu pendant la fenêtre de lecture d'une poupée qui sort de sa chaîne, joué quand l'ouverture est finie. */
  pending: Action | null;
  /** Dernier ordre refusé (« une main à la fois ») : tick et poupée visée, ou null. */
  lastRefusal: { tick: number; id: number } | null;
  /** A (ticks) : durée du trajet et écart minimal entre deux départs. Change avec « Tapis rapide ». */
  beltInterval: number;
  /** Identifiants (data/shop.ts) des articles achetés, dans l'ordre d'achat. */
  purchased: string[];
  /** Loupe : charges restantes et poupées posées depuis la dernière recharge (ne compte pas quand elle est pleine). */
  loupe: { charges: number; counter: number };
  /** Vrai dès qu'un piège a été ouvert (la bulle d'aide du premier piège ne se montre qu'une fois). */
  seenTrap: boolean;
  /** Peinture dorée : pots restants, poupées posées depuis la dernière recharge (gelé quand c'est plein), pots utilisés. */
  paint: { pots: number; counter: number; uses: number };
  /** Carnet de commandes (fiche commandes.md). */
  orders: OrdersState;
  /** Poupées posées sur le socle depuis le tapis (la Grande comprise) : verrous de la boutique et de la Grande. */
  dollsPlaced: number;
  /** Ouvertures commencées depuis le début (l'étiquette d'aide « Double-clic ou Espace : ouvrir » disparaît au bout de quelques-unes). */
  opens: number;
  /** La Grande (fiche la-grande.md) : nombre achetées, et `dollsPlaced` à l'achat de la dernière. */
  grande: { bought: number; lastBuyDolls: number };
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

export function createGame(seed: number, options: { owned?: readonly string[] } = {}): Game {
  const interval = ticksFor(DELIVERY.intervalSeconds);
  const firstTrip = ticksFor(DURATIONS.startDeliver);
  const game: Game = {
    seed,
    money: num(0),
    nextIndex: 1,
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
    tick: 0,
    selected: null,
    grab: null,
    pending: null,
    lastRefusal: null,
    beltInterval: interval,
    purchased: [],
    loupe: { charges: LOUPE.startCharges, counter: 0 },
    seenTrap: false,
    paint: { pots: 0, counter: 0, uses: 0 },
    orders: createOrdersState(),
    dollsPlaced: 0,
    opens: 0,
    grande: { bought: 0, lastBuyDolls: 0 },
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
  // Articles donnés au départ (mesures du simulateur) : même effet qu'un achat, sans le prix.
  const given = SHOP.filter((item) => (options.owned ?? []).includes(item.id));
  for (const item of given) game.purchased.push(item.id);
  for (const item of given) applyItem(game, item);
  return game;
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

const placedById = (game: Game, id: number | null): Placed | null =>
  id === null ? null : (game.table.find((p) => p.id === id) ?? null);

/** Les poupées qu'on peut sélectionner, le socle d'abord, puis le feutre par ordre d'arrivée (ordre de Tab). */
export function selectables(game: Game): Placed[] {
  return game.table
    .filter((p) => !p.emerging)
    .sort((a, b) => Number(atSocle(b)) - Number(atSocle(a)) || a.id - b.id);
}

/**
 * La poupée visée par vendre / ouvrir / loupe / peinture : la poupée sélectionnée si elle est encore posée ; sinon la
 * poupée qui sort de la chaîne en cours, sinon celle du socle, sinon (main libre) la plus ancienne du feutre.
 */
export function targetPlaced(game: Game): Placed | null {
  const chosen = placedById(game, game.selected);
  if (chosen !== null) return chosen;
  const emerging = game.table.find((p) => p.emerging);
  if (emerging !== undefined) return emerging;
  const socle = game.table.find((p) => atSocle(p));
  if (socle !== undefined) return socle;
  if (game.phase.kind !== 'idle') return null;
  return game.table[0] ?? null;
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

function focusPainted(game: Game): boolean {
  const target = targetPlaced(game);
  if (target !== null) return target.painted;
  const phase = game.phase;
  return phase.kind === 'idle' ? false : phase.painted;
}

function setFocusPainted(game: Game, value: boolean): void {
  const target = targetPlaced(game);
  if (target !== null) target.painted = value;
  else if (game.phase.kind !== 'idle') game.phase.painted = value;
}

/** Ce que la compatibilité des anciens tests appelait la phase du socle : `idle`, `choice` (une poupée est lisible), `selling`, `opening`. */
export function kindOf(game: Game): 'idle' | 'choice' | 'selling' | 'opening' {
  if (game.phase.kind !== 'idle') return game.phase.kind;
  return targetPlaced(game) === null ? 'idle' : 'choice';
}

// ---------------------------------------------------------------------------------------------------------------
// Boutique et loupe (fiches progression-15-min.md §2 et loupe.md §2).
// ---------------------------------------------------------------------------------------------------------------

export function owns(game: Game, id: string): boolean {
  return game.purchased.includes(id);
}

/** Charges maximales de la loupe : celles de base, ou celles d'un palier acheté (le plus grand). */
export function loupeMax(game: Game): number {
  let max: number = LOUPE.max;
  for (const item of SHOP) {
    if (item.change.type === 'loupeMax' && owns(game, item.id))
      max = Math.max(max, item.change.max);
  }
  return max;
}

/** Poupées posées entre deux recharges : celles de base, ou celles d'un palier acheté (le plus petit). */
export function loupeRechargeDolls(game: Game): number {
  let dolls: number = LOUPE.rechargeDolls;
  for (const item of SHOP) {
    if (item.change.type === 'loupeRecharge' && owns(game, item.id)) {
      dolls = Math.min(dolls, item.change.dolls);
    }
  }
  return dolls;
}

/** Les articles non achetés montrés dans la boutique (les `SHOP_VISIBLE` premiers de la liste). */
export function visibleShop(game: Game): ShopItem[] {
  return SHOP.filter((item) => !owns(game, item.id)).slice(0, SHOP_VISIBLE);
}

export function canAfford(game: Game, item: ShopItem): boolean {
  return game.money.gte(item.price);
}

/** Part (0 à 1) du chemin vers un déblocage : le plus avancé des deux, poupées posées et temps de jeu. */
export function unlockProgress(game: Game, item: ShopItem): number {
  const byDolls = item.unlockDolls > 0 ? game.dollsPlaced / item.unlockDolls : 1;
  const bySeconds = item.unlockSeconds > 0 ? game.tick / ticksFor(item.unlockSeconds) : 1;
  return Math.min(1, Math.max(byDolls, bySeconds));
}

/** Vrai si l'article est débloqué : `unlockDolls` poupées posées, ou `unlockSeconds` de jeu, le premier des deux. */
export function isUnlocked(game: Game, item: ShopItem): boolean {
  return game.dollsPlaced >= item.unlockDolls || game.tick >= ticksFor(item.unlockSeconds);
}

/** Vrai si l'article est débloqué ET payable. */
export function canBuy(game: Game, item: ShopItem): boolean {
  return isUnlocked(game, item) && canAfford(game, item);
}

/** Achète l'article visible n° `position` (0 à 2) : prix retiré, effet appliqué. Faux si rien à acheter, verrouillé ou trop cher. */
export function buy(game: Game, position: number): boolean {
  const item = visibleShop(game)[position];
  if (item === undefined || !canBuy(game, item)) return false;
  game.money = subFloorZero(game.money, num(item.price));
  game.purchased.push(item.id);
  applyItem(game, item);
  return true;
}

/** L'offre de la Grande suivante (fiche la-grande.md §2) : numéro, prix, échelle, déblocage et avancement (0 à 1). */
export interface GrandeOffer {
  readonly n: number;
  readonly price: Num;
  readonly scale: Num;
  /** Poupées posées à partir desquelles elle est offerte (le temps ne vaut que pour la première). */
  readonly unlockDolls: number;
  readonly unlocked: boolean;
  readonly progress: number;
}

export function grandeOffer(game: Game): GrandeOffer {
  const n = game.grande.bought + 1;
  const first = n === 1;
  const unlockDolls = first
    ? GRANDE.firstUnlockDolls
    : game.grande.lastBuyDolls + GRANDE.everyDolls;
  const baseDolls = first ? 0 : game.grande.lastBuyDolls;
  const unlockSeconds = first ? GRANDE.firstUnlockSeconds : 0;
  const byTime = first && game.tick >= ticksFor(unlockSeconds);
  const unlocked = game.dollsPlaced >= unlockDolls || byTime;
  return {
    n,
    price: grandePrice(n),
    scale: grandeScale(n),
    unlockDolls,
    unlocked,
    progress: unlocked
      ? 1
      : Math.min(
          1,
          Math.max(
            (game.dollsPlaced - baseDolls) / (unlockDolls - baseDolls),
            first ? game.tick / ticksFor(unlockSeconds) : 0,
          ),
        ),
  };
}

/** Vrai si la Grande offerte est débloquée et payable. */
export function canBuyGrande(game: Game): boolean {
  const offer = grandeOffer(game);
  return offer.unlocked && game.money.gte(offer.price);
}

/**
 * Achète la Grande offerte : prix retiré, chaîne tirée à part, placée en TÊTE du tapis (la prochaine posée : elle glisse de
 * son socle au socle de jeu dès que celui-ci est libre). Faux si verrouillée ou trop chère.
 */
export function buyGrande(game: Game): boolean {
  if (!canBuyGrande(game)) return false;
  const offer = grandeOffer(game);
  game.money = subFloorZero(game.money, offer.price);
  game.grande.bought = offer.n;
  game.grande.lastBuyDolls = game.dollsPlaced;
  // Devant les poupées du tapis, mais derrière une poupée qui est déjà en train de glisser sur le socle.
  const at = (game.belt[0]?.glide ?? 0) > 0 ? 1 : 0;
  game.belt.splice(at, 0, {
    slot: {
      index: -offer.n,
      doll: drawGrande(game.seed, offer.n),
      scale: offer.scale,
      outerPrice: offer.price,
    },
    duration: 0,
    ticks: 0,
    waited: true,
    glide: 0,
    glideTotal: ticksFor(DURATIONS.deliver),
  });
  return true;
}

/** Vrai si cette poupée est (une couche de) une Grande. */
export function isGrande(slot: Slot): boolean {
  return slot.scale !== undefined;
}

/** La poupée intérieure `doll` de `slot` : même numéro, même échelle (jamais le prix payé, réservé à la couche 1). */
export function innerSlot(slot: Slot, doll: Doll): Slot {
  return slot.scale === undefined
    ? { index: slot.index, doll }
    : { index: slot.index, doll, scale: slot.scale };
}

/** Effet immédiat d'un article qui vient d'être ajouté à `purchased`. */
function applyItem(game: Game, item: ShopItem): void {
  const change = item.change;
  if (change.type === 'beltInterval') {
    game.beltInterval = Math.min(game.beltInterval, ticksFor(change.seconds));
  } else if (change.type === 'tool' && change.tool === 'peinture') {
    game.paint.pots = Math.min(paintMax(game), Math.max(game.paint.pots, PAINT.startPots));
  } else if (change.type === 'tool' && change.tool === 'carnet') {
    game.orders.gap = ORDERS.firstGap;
    if (game.orders.gap <= 0) startOrder(game);
  }
}

/**
 * Vrai si la loupe peut regarder maintenant : achetée, poupée lisible depuis au moins `minReadSeconds`, couche 1 à
 * `LOUPE.lastPeekLayer` (le cœur ne se regarde jamais), pas déjà regardée, une charge restante.
 */
export function canPeek(game: Game): boolean {
  if (!owns(game, LOUPE_ID) || game.loupe.charges <= 0) return false;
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
  for (const item of SHOP) {
    if (item.change.type === 'paintMax' && owns(game, item.id))
      max = Math.max(max, item.change.max);
  }
  return max;
}

/** Tire la prochaine commande du carnet (numéro `orders.count`). */
function startOrder(game: Game): void {
  const order = drawOrder(game.seed, game.orders.count, {
    golden: owns(game, GOLDEN_ORDERS_ID),
    patient: owns(game, PATIENT_ORDERS_ID),
  });
  game.orders.count++;
  game.orders.active = { order, remaining: order.delay };
}

/** La commande en cours est finie (remplie ou partie) : le prochain client viendra dans `ORDERS.gap` poupées. */
function endOrder(game: Game, outcome: 'filled' | 'left'): void {
  const active = game.orders.active;
  if (active === null) return;
  const stats = (game.orders.stats[active.order.id] ??= { filled: 0, left: 0 });
  stats[outcome]++;
  game.orders[outcome]++;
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
  if (owns(game, ORDERS_ID)) {
    const active = game.orders.active;
    if (active !== null) {
      active.remaining--;
      if (active.remaining <= 0) endOrder(game, 'left');
    } else {
      game.orders.gap--;
      if (game.orders.gap <= 0) startOrder(game);
    }
  }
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

/** Vrai si la peinture peut s'appliquer maintenant : achetée, un pot, chaîne pas déjà peinte, poupée lisible depuis 0,25 s. */
export function canPaint(game: Game): boolean {
  if (!owns(game, PAINT_ID) || game.paint.pots <= 0 || game.painted) return false;
  return readableSlot(game) !== null && readAge(game) >= ticksFor(INPUT.minReadSeconds);
}

/** Peint la chaîne : un pot en moins. La phase et `pending` ne changent pas (il faut encore choisir). */
export function paint(game: Game): boolean {
  if (!canPaint(game)) return false;
  game.paint.pots--;
  game.paint.uses++;
  game.painted = true;
  return true;
}

const OPENED = new WeakMap<object, Content>();

/** Contenu réellement obtenu à l'ouverture : pièces et trésor × `PAINT.factor` si la chaîne est peinte (arrondi à l'entier). */
export function openedContent(phase: Extract<Phase, { kind: 'opening' }>): Content {
  const content = phase.slot.doll.content;
  if (!phase.painted || (content.kind !== 'coins' && content.kind !== 'treasure')) return content;
  const cached = OPENED.get(phase);
  if (cached !== undefined) return cached;
  const result: Content = {
    kind: content.kind,
    amount: roundHalfUp(content.amount.mul(PAINT.factor)),
  };
  OPENED.set(phase, result);
  return result;
}

/** Prix de vente de la poupée posée : le seul point de calcul (la Grande : couche 1 = prix payé, le reste × l'échelle). */
export function slotPrice(slot: Slot): Num {
  if (slot.outerPrice !== undefined && slot.doll.layer === 1) return slot.outerPrice;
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
  if (action === 'sell') {
    const delivery = matchingOrderFor(game, slot, painted);
    game.phase = {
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
  } else {
    game.opens++;
    game.phase = {
      kind: 'opening',
      slot,
      x,
      z,
      elapsed: 0,
      duration: openingTimeline(slot.doll.content.kind).total,
      rushed: false,
      painted,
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
  const phase = game.phase;
  const target = targetPlaced(game);
  if (target !== null) {
    if (game.tick - target.readTick < ticksFor(INPUT.minReadSeconds)) return 'ignored';
    if (target.emerging) {
      game.pending = action;
      return 'held';
    }
    if (phase.kind !== 'idle') return refuse(game, target);
    begin(game, target, action);
    return 'executed';
  }
  if (phase.kind !== 'idle' && isRushable(phase) && !phase.rushed) {
    phase.rushed = true;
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
    vx: 0,
    vz: 0,
    outside: false,
  };
  return true;
}

/** Pose la poupée saisie sous le point visé : le feutre est clamé, le comptoir l'attire (aimant), hors de l'établi on note `outside`. */
function aimGrab(game: Game, x: number, z: number): void {
  const grab = game.grab;
  if (grab === null) return;
  const placed = placedById(game, grab.id);
  if (placed === null) return;
  grab.rawX = x;
  grab.rawZ = z;
  grab.outside = !inFelt({ x, z });
  const q = snapToTargets(clampToFelt({ x, z }));
  placed.x = q.x;
  placed.z = q.z;
}

/** Déplace la poupée saisie vers le point visé (souris). */
export function moveGrab(game: Game, x: number, z: number): void {
  aimGrab(game, x, z);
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
  const phase = game.phase;
  if (phase.kind !== 'idle' && atSocle(phase)) return true;
  if (game.grab !== null && (except === null || game.grab.id !== except.id)) {
    if (atSocle({ x: game.grab.fromX, z: game.grab.fromZ })) return true;
  }
  return (game.belt[0]?.glide ?? 0) > 0;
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
  const spot = spotAt({ x: placed.x, z: placed.z });
  if (spot === 'counter') {
    game.selected = placed.id;
    if (act(game, 'sell') === 'executed') return true;
    restore();
    return false;
  }
  if (spot === 'socle') {
    if (socleTaken(game, placed)) {
      restore();
      return false;
    }
    const s = soclePoint();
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
        moveGrab(game, command.x, command.z);
        return;
      case 'push':
        if (game.grab !== null) {
          game.grab.vx = command.x;
          game.grab.vz = command.z;
        }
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

function finishPhase(game: Game, phase: Exclude<Phase, { kind: 'idle' }>): void {
  switch (phase.kind) {
    case 'selling':
      game.money = game.money.add(phase.gain);
      game.selected = null; // fin de chaîne : la sélection revient à la poupée du socle
      game.phase = { kind: 'idle' };
      return;
    case 'opening': {
      const content = phase.slot.doll.content;
      if (content.kind === 'doll') {
        game.phase = { kind: 'idle' };
        const inner = game.table.find((p) => p.emerging);
        if (inner === undefined) return;
        inner.emerging = false;
        const held = game.pending;
        game.pending = null;
        if (held !== null) begin(game, inner, held);
        return;
      }
      const opened = openedContent(phase);
      if (opened.kind === 'coins' || opened.kind === 'treasure') {
        game.money = game.money.add(opened.amount);
      } else if (opened.kind === 'trap') {
        game.seenTrap = true; // l'amende a déjà été retirée à la révélation
      }
      game.selected = null; // fin de chaîne
      game.phase = { kind: 'idle' };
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
  for (const p of game.table) if (!isGrande(p.slot)) count++;
  for (const b of game.belt) if (!isGrande(b.slot)) count++;
  const phase = game.phase;
  if (
    phase.kind === 'opening' &&
    !isGrande(phase.slot) &&
    phase.slot.doll.content.kind === 'doll' &&
    phase.elapsed < revealStartTick()
  ) {
    count++;
  }
  return count;
}

/** Vrai quand l'établi est vide : la main est libre et il ne reste aucune poupée fermée devant soi (critère 7'). */
export function benchEmpty(game: Game): boolean {
  return game.phase.kind === 'idle' && closedAhead(game) === 0;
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
    closedAhead(game) > DELIVERY.maxClosedAhead &&
    game.table.some((p) => !isGrande(p.slot) && !p.emerging && !atSocle(p))
  );
}

/** Une poupée normale part du début du tapis. */
function depart(game: Game): void {
  const index = game.nextIndex++;
  game.belt.push({
    slot: { index, doll: drawDoll(game.seed, index) },
    duration: game.beltInterval,
    ticks: 0,
    waited: false,
    glide: 0,
    glideTotal: ticksFor(DELIVERY.glideSeconds),
  });
  game.lastDepartTick = game.tick;
}

/** La poupée de tête du tapis se pose sur le socle (lisible aussitôt). */
function land(game: Game): void {
  const head = game.belt.shift();
  if (head === undefined) return;
  const s = soclePoint();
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
      if (head.glide === 0) land(game);
    } else if (head.ticks >= head.duration) {
      if (!socleTaken(game, null)) {
        if (head.waited) head.glide = head.glideTotal;
        else land(game);
      } else head.waited = true;
    }
  }
  if (departWait(game) === 0 && closedAhead(game) <= DELIVERY.maxClosedAhead) depart(game);
}

/** Un tick de logique (1 / TICKS_PER_SECOND seconde). */
export function step(game: Game): void {
  game.tick++;
  const phase = game.phase;
  if (phase.kind !== 'idle') {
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
  advanceGrab(game);
  advanceBelt(game);
}

/**
 * Position le long du tapis d'une poupée de `belt` : de 0 (début du tapis) à 1 (bout du tapis, devant le socle), puis au-delà
 * de 1 jusqu'à 2 pendant le glissement sur le socle (2 = posée). Lecture pure pour le rendu.
 */
export function beltProgress(b: BeltDoll): number {
  if (b.glideTotal > 0 && b.glide > 0) return 2 - b.glide / b.glideTotal;
  return b.duration <= 0 ? 1 : b.ticks / b.duration;
}
