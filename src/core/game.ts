// État de la partie et règles : file, tapis, vendre / ouvrir, animations comptées en ticks.
// Pur : aucune dépendance au rendu. L'état est un objet simple (sérialisable), modifié par `step` et `act`.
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

/** Toute commande du joueur : un choix (vendre, ouvrir), la loupe, la peinture, l'achat de l'article n° 1 à 3 de la boutique ou celui de la Grande. */
export type Command = Action | 'peek' | 'paint' | 'buy1' | 'buy2' | 'buy3' | 'buyGrande';

/**
 * Effet d'un appui : `executed` (le choix commence), `held` (retenu pendant la fenêtre de lecture, joué au début du
 * choix), `rushed` (le reste de la phase se joue plus vite), `ignored` (rien ne se passe, rien n'est mémorisé).
 */
export type ActResult = 'executed' | 'held' | 'rushed' | 'ignored';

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
 * Ce que fait le socle. Un nouvel objet est créé à chaque changement de phase ; `elapsed` (ticks) avance
 * dans le même objet. Le rendu et l'interface lisent ces champs pour animer.
 */
export type Phase =
  | { kind: 'idle' }
  | { kind: 'arriving'; slot: Slot; elapsed: number; duration: number }
  | { kind: 'choice'; slot: Slot }
  | {
      kind: 'selling';
      slot: Slot;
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
      elapsed: number;
      duration: number;
      rushed: boolean;
      /** La chaîne est peinte : pièces et trésor × `PAINT.factor` (voir `openedContent`). */
      painted: boolean;
      /** Piège : argent réellement retiré, fixé à la révélation (c'est le montant affiché). */
      loss?: Num;
    };

export interface Game {
  readonly seed: number;
  money: Num;
  /** Numéro de la prochaine poupée à livrer sur le tapis. */
  nextIndex: number;
  /** File d'attente, la plus proche du socle en premier. */
  queue: Slot[];
  /** Ticks écoulés depuis la dernière livraison du tapis (ne compte pas quand la file est pleine). */
  beltTicks: number;
  phase: Phase;
  /** Ticks de logique exécutés. */
  tick: number;
  /** Tick où la poupée lisible (étiquette affichée) est apparue : arrivée, ou début de la révélation. */
  readTick: number;
  /** Appui retenu pendant la fenêtre de lecture, joué au début du choix (un nouvel appui le remplace). */
  pending: Action | null;
  /** Délai du tapis (ticks) : change avec « Tapis rapide ». */
  beltInterval: number;
  /** Option de mesure du simulateur : livraison immédiate si le socle et la file sont vides. Faux en jeu. */
  instantWhenEmpty: boolean;
  /** Identifiants (data/shop.ts) des articles achetés, dans l'ordre d'achat. */
  purchased: string[];
  /** Loupe : charges restantes et poupées posées depuis la dernière recharge (ne compte pas quand elle est pleine). */
  loupe: { charges: number; counter: number };
  /** Poupée lisible déjà regardée avec la loupe (`index:couche`) ; une autre poupée est une nouvelle poupée. */
  peekedKey: string | null;
  /** Vrai dès qu'un piège a été ouvert (la bulle d'aide du premier piège ne se montre qu'une fois). */
  seenTrap: boolean;
  /** Peinture dorée : pots restants, poupées posées depuis la dernière recharge (gelé quand c'est plein), pots utilisés. */
  paint: { pots: number; counter: number; uses: number };
  /** La chaîne en cours (poupée posée et tout ce qu'elle contient) est peinte. */
  painted: boolean;
  /** Carnet de commandes (fiche commandes.md). */
  orders: OrdersState;
  /** Poupées posées sur le socle depuis la file (la Grande comprise) : verrous de la boutique et de la Grande. */
  dollsPlaced: number;
  /** La Grande (fiche la-grande.md) : nombre achetées, et `dollsPlaced` à l'achat de la dernière. */
  grande: { bought: number; lastBuyDolls: number };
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

export function createGame(
  seed: number,
  options: { instantWhenEmpty?: boolean; owned?: readonly string[] } = {},
): Game {
  const first: Slot = { index: 0, doll: drawDoll(seed, 0) };
  const queue: Slot[] = [];
  for (let i = 1; i <= DELIVERY.startQueue; i++) queue.push({ index: i, doll: drawDoll(seed, i) });
  const game: Game = {
    seed,
    money: num(0),
    nextIndex: DELIVERY.startQueue + 1,
    queue,
    beltTicks: 0,
    phase: {
      kind: 'arriving',
      slot: first,
      elapsed: 0,
      duration: ticksFor(DURATIONS.startDeliver),
    },
    tick: 0,
    readTick: 0,
    pending: null,
    beltInterval: ticksFor(DELIVERY.intervalSeconds),
    instantWhenEmpty: options.instantWhenEmpty ?? DELIVERY.instantWhenEmpty,
    purchased: [],
    loupe: { charges: LOUPE.startCharges, counter: 0 },
    peekedKey: null,
    seenTrap: false,
    paint: { pots: 0, counter: 0, uses: 0 },
    painted: false,
    orders: createOrdersState(),
    dollsPlaced: 0,
    grande: { bought: 0, lastBuyDolls: 0 },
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
 * Achète la Grande offerte : prix retiré, chaîne tirée à part, placée en TÊTE de la file (la prochaine posée, même si la
 * file est pleine). Faux si verrouillée ou trop chère.
 */
export function buyGrande(game: Game): boolean {
  if (!canBuyGrande(game)) return false;
  const offer = grandeOffer(game);
  game.money = subFloorZero(game.money, offer.price);
  game.grande.bought = offer.n;
  game.grande.lastBuyDolls = game.dollsPlaced;
  game.queue.unshift({
    index: -offer.n,
    doll: drawGrande(game.seed, offer.n),
    scale: offer.scale,
    outerPrice: offer.price,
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
  const slot = readableSlot(game);
  if (slot === null || slot.doll.layer > LOUPE.lastPeekLayer) return false;
  if (game.tick - game.readTick < ticksFor(INPUT.minReadSeconds)) return false;
  return game.peekedKey !== slotKey(slot);
}

/** Regarde dedans : une charge en moins, la poupée lisible est marquée. Aucune phase ne change, `pending` non plus. */
export function peek(game: Game): boolean {
  if (!canPeek(game)) return false;
  const slot = readableSlot(game)!;
  game.loupe.charges--;
  game.peekedKey = slotKey(slot);
  return true;
}

/** Contenu immédiat de la poupée lisible si elle a été regardée, sinon null. */
export function peekedContent(game: Game): Content | null {
  const slot = readableSlot(game);
  if (slot === null || game.peekedKey !== slotKey(slot)) return null;
  return slot.doll.content;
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
  const active = game.orders.active;
  if (isGrande(slot)) return null; // aucune commande ne se remplit avec une Grande
  if (active === null || !fillsOrder(active.order, slot.doll, game.painted)) return null;
  return active.order;
}

/** Ce que rapporterait la vente de cette poupée : son prix, ou `arrondi(M × prix)` si elle remplit la commande. */
export function sellGain(game: Game, slot: Slot): Num {
  const order = matchingOrder(game, slot);
  const price = slotPrice(slot);
  return order === null ? price : roundHalfUp(price.mul(order.mult));
}

/** Vrai si la peinture peut s'appliquer maintenant : achetée, un pot, chaîne pas déjà peinte, poupée lisible depuis 0,25 s. */
export function canPaint(game: Game): boolean {
  if (!owns(game, PAINT_ID) || game.paint.pots <= 0 || game.painted) return false;
  if (readableSlot(game) === null) return false;
  return game.tick - game.readTick >= ticksFor(INPUT.minReadSeconds);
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

/**
 * Poupée sur laquelle le joueur peut décider (fenêtre de lecture) : son étiquette est affichée. C'est la poupée
 * qui arrive, la poupée posée, ou la poupée intérieure dès le début de la révélation. null sinon.
 */
export function readableSlot(game: Game): Slot | null {
  const phase = game.phase;
  if (phase.kind === 'arriving' || phase.kind === 'choice') return phase.slot;
  if (phase.kind === 'opening') {
    const content = phase.slot.doll.content;
    if (content.kind === 'doll' && phase.elapsed >= revealStartTick()) {
      return innerSlot(phase.slot, content.doll);
    }
  }
  return null;
}

/** Vrai si un appui peut écourter cette phase (vente, ouverture hors fenêtre de lecture et hors queue du trésor). */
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
  if (phase.kind === 'idle' || phase.kind === 'choice') return 0;
  return Math.min(phase.duration, phase.elapsed + alpha * phaseRate(phase));
}

/** Commence le choix `action` sur `slot` (vente ou ouverture). */
function begin(game: Game, slot: Slot, action: Action): void {
  if (action === 'sell') {
    const delivery = matchingOrder(game, slot);
    game.phase = {
      kind: 'selling',
      slot,
      gain: sellGain(game, slot),
      elapsed: 0,
      duration: ticksFor(DURATIONS.sell),
      rushed: false,
      painted: game.painted,
      delivery,
    };
    if (delivery !== null) endOrder(game, 'filled');
  } else {
    game.phase = {
      kind: 'opening',
      slot,
      elapsed: 0,
      duration: openingTimeline(slot.doll.content.kind).total,
      rushed: false,
      painted: game.painted,
    };
  }
}

/** Le choix commence sur `slot` : si un appui était retenu, il est joué dans ce même tick. */
function startChoice(game: Game, slot: Slot): void {
  game.phase = { kind: 'choice', slot };
  const held = game.pending;
  game.pending = null;
  if (held !== null) begin(game, slot, held);
}

/**
 * Appui du joueur (fiche, §R2.1). Dans tous les cas où il ne se passe rien, rien n'est mémorisé.
 * - Poupée lisible depuis moins de `minReadSeconds` : ignoré.
 * - Poupée lisible (arrivée, révélation) : retenu, joué au début du choix ; un nouvel appui remplace le précédent.
 * - Choix : exécuté tout de suite.
 * - Vente, ouverture hors fenêtre de lecture : le reste de la phase se joue plus vite (une fois par phase).
 * - Queue du trésor, socle vide : ignoré.
 */
export function act(game: Game, action: Action): ActResult {
  const phase = game.phase;
  if (phase.kind === 'idle') return 'ignored';
  if (readableSlot(game) !== null) {
    if (game.tick - game.readTick < ticksFor(INPUT.minReadSeconds)) return 'ignored';
    if (phase.kind === 'choice') {
      begin(game, phase.slot, action);
      return 'executed';
    }
    game.pending = action;
    return 'held';
  }
  if (
    (phase.kind === 'selling' || phase.kind === 'opening') &&
    isRushable(phase) &&
    !phase.rushed
  ) {
    phase.rushed = true;
    return 'rushed';
  }
  return 'ignored';
}

/** Exécute une commande du joueur (le résultat éventuel d'un choix est ignoré : l'état suffit). */
export function perform(game: Game, command: Command): void {
  switch (command) {
    case 'sell':
    case 'open':
      act(game, command);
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

function finishPhase(game: Game, phase: Exclude<Phase, { kind: 'idle' | 'choice' }>): void {
  switch (phase.kind) {
    case 'arriving':
      startChoice(game, phase.slot);
      return;
    case 'selling':
      game.money = game.money.add(phase.gain);
      game.painted = false; // fin de chaîne : la peinture disparaît
      game.phase = { kind: 'idle' };
      return;
    case 'opening': {
      const content = phase.slot.doll.content;
      if (content.kind === 'doll') {
        startChoice(game, innerSlot(phase.slot, content.doll));
        return;
      }
      const opened = openedContent(phase);
      if (opened.kind === 'coins' || opened.kind === 'treasure') {
        game.money = game.money.add(opened.amount);
      } else if (opened.kind === 'trap') {
        game.seenTrap = true; // l'amende a déjà été retirée à la révélation
      }
      game.painted = false; // fin de chaîne : la peinture disparaît (vide compris : le pot est perdu)
      game.phase = { kind: 'idle' };
      return;
    }
  }
}

/** Le tapis livre la prochaine poupée dans la file. */
function deliver(game: Game): void {
  game.beltTicks = 0;
  game.queue.push({ index: game.nextIndex, doll: drawDoll(game.seed, game.nextIndex) });
  game.nextIndex++;
}

function runBelt(game: Game): void {
  if (game.queue.length >= DELIVERY.queueSize) return; // file pleine : le tapis s'arrête
  game.beltTicks++;
  if (game.beltTicks >= game.beltInterval) deliver(game);
}

/** Un tick de logique (1 / TICKS_PER_SECOND seconde). */
export function step(game: Game): void {
  game.tick++;
  const phase = game.phase;
  if (phase.kind !== 'idle' && phase.kind !== 'choice') {
    const before = phase.elapsed;
    phase.elapsed += phaseRate(phase);
    // La poupée intérieure d'une ouverture devient lisible au début de la révélation.
    const reveal = revealStartTick();
    if (phase.kind === 'opening' && before < reveal && phase.elapsed >= reveal) {
      const content = phase.slot.doll.content;
      if (content.kind === 'doll') game.readTick = game.tick;
      if (content.kind === 'trap') {
        // Le core connaît la perte réelle à la révélation : on la retire et on la mémorise (l'interface l'affiche).
        phase.loss = trapLoss(game.money, content.amount);
        game.money = subFloorZero(game.money, phase.loss);
      }
    }
    if (phase.elapsed >= phase.duration) finishPhase(game, phase);
  }
  runBelt(game);
  if (game.phase.kind === 'idle') {
    // Option de mesure : socle et file vides -> livraison immédiate (jamais activée en jeu).
    if (game.instantWhenEmpty && game.queue.length === 0) deliver(game);
    const next = game.queue.shift();
    if (next !== undefined) {
      onDollPlaced(game);
      game.phase = {
        kind: 'arriving',
        slot: next,
        elapsed: 0,
        duration: ticksFor(DURATIONS.deliver),
      };
      game.readTick = game.tick;
    }
  }
}

/** Lecture pure de la poupée en approche sur le tapis (aucun état de plus : tout vient de nextIndex et beltTicks). */
export interface Approaching {
  /** Numéro de livraison de la prochaine poupée du tapis. */
  readonly index: number;
  /** Sa chaîne, déjà fixée par (graine, numéro). */
  readonly doll: Doll;
  /** Avancement vers la file, de 0 à 1 (1 = elle entre dans la file au tick suivant). */
  readonly progress: number;
  /** Vrai si la file est pleine : le tapis est arrêté et la progression ne bouge plus. */
  readonly stopped: boolean;
  /** Ticks restants avant son entrée dans la file (valable quand le tapis tourne). */
  readonly ticksLeft: number;
}

/** `cache` (facultatif) garde la dernière poupée tirée : le tirage n'est refait que si le numéro change. */
export function approachingDoll(
  game: Game,
  cache?: { index: number; doll: Doll | null },
): Approaching {
  const interval = game.beltInterval;
  let doll: Doll;
  if (cache !== undefined && cache.index === game.nextIndex && cache.doll !== null) {
    doll = cache.doll;
  } else {
    doll = drawDoll(game.seed, game.nextIndex);
    if (cache !== undefined) {
      cache.index = game.nextIndex;
      cache.doll = doll;
    }
  }
  return {
    index: game.nextIndex,
    doll,
    progress: game.beltTicks / interval,
    stopped: game.queue.length >= DELIVERY.queueSize,
    ticksLeft: interval - game.beltTicks,
  };
}
