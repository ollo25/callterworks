// Mode progression du simulateur (fiche docs/mecaniques/progression-15-min.md §6) : un joueur simulé joue 15 minutes
// avec le même core que le jeu (tapis, file, animations, boutique, loupe, commandes, peinture), selon un profil et une politique.
// N'importe jamais render/ ni ui/.
import {
  act,
  atSocle,
  benchEmpty,
  buy,
  buyGrande,
  canBuy,
  canBuyGrande,
  canPaint,
  closedAhead,
  createGame,
  dropGrab,
  forgone,
  grabPlaced,
  grandeOffer,
  isGrande,
  isRushable,
  isUnlocked,
  loupeMax,
  moveGrab,
  owns,
  paint,
  paintMax,
  peek,
  peekedContent,
  readAge,
  readableSlot,
  slotKey,
  step,
  targetPlaced,
  ticksFor,
  visibleShop,
  type Game,
  type Slot,
} from '../core/game.ts';
import {
  coinBounds,
  contentOdds,
  grandePrice,
  scaleAmount,
  scaledTrapFine,
  treasureBounds,
  type Content,
} from '../core/doll.ts';
import { num, type Num } from '../core/numbers.ts';
import { createRng, deriveSeed } from '../core/rng.ts';
import {
  LOUPE,
  NOTES,
  PAINT,
  PLAYER_PROFILES,
  SIM_PROGRESS,
  type PlayerProfile,
} from '../data/balance.ts';
import { INPUT } from '../data/feel.ts';
import { GRANDE, LOUPE_ID, PAINT_ID, SHOP, type ShopItem } from '../data/shop.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import type { Action } from '../core/game.ts';
import {
  contentValue,
  noteRuleTable,
  optimalTable,
  peekGain,
  peekGainTable,
  tableFor,
  type OptimalEntry,
} from './strategies.ts';

/** Une Grande lue : résultat net espéré et réel (mise déduite), outils posés dessus, fin de chaîne atteinte ou non. */
export interface GrandeRecord {
  /** Numéro de la Grande (1 = la première achetée). */
  readonly n: number;
  /** Net espéré : E − prix payé (§R3.2). */
  readonly expected: Num;
  /** Net réel à la fin de la chaîne ; pour une Grande non finie, ce qui est déjà compté (zéro en général). */
  readonly real: Num;
  readonly finished: boolean;
  readonly painted: boolean;
  readonly peeked: boolean;
}

export type ProfileName = keyof typeof PLAYER_PROFILES;

/**
 * Politique de décision : table optimale ou « belles » (note ≥ 4), avec les mêmes politiques d'outil ; `ouvrir` = marteleur
 * (profil `marteleur` : il n'appuie que sur Ouvrir, toutes les `pressSeconds`, et laisse le core décider).
 */
export type Policy = 'optimale+' | 'belles+' | 'ouvrir';

/**
 * Règle de peinture : `auto` = fiche peinture-doree.md §5 (gain de peindre au-dessus d'un seuil) ; `coeur` et `c4` =
 * variantes du critère D1 (peindre seulement au cœur, ou seulement à la couche 4).
 */
export type PaintRule = 'auto' | 'coeur' | 'c4';

export interface ProgressOptions {
  readonly seed: number;
  readonly profile: ProfileName;
  readonly policy: Policy;
  /** Durée (min) ; défaut SIM_PROGRESS.minutes. */
  readonly minutes?: number;
  /** Articles jamais achetés (mesure « sans cet outil » du critère P6). */
  readonly exclude?: readonly string[];
  /**
   * Critère A1 : chaque poupée qui arrive au socle est déplacée sur le feutre (geste instantané : le cas le plus favorable à
   * ce déplacement) avant d'être jouée là. Ne change ni la règle d'arrivée ni les décisions.
   */
  readonly moveAll?: boolean;
  /** Articles possédés dès le départ (critère D1 : la peinture sans passer par la boutique). */
  readonly owned?: readonly string[];
  /** Aucun achat en boutique (critère D1). */
  readonly noBuy?: boolean;
  readonly paintRule?: PaintRule;
}

export interface ProgressReport {
  readonly ticks: number;
  /**
   * Achats : identifiant (`grande` pour la Grande), tick et poupées posées à cet instant. Les articles et les Grandes
   * sont dans la même liste, dans l'ordre d'achat.
   */
  readonly buys: readonly {
    readonly id: string;
    readonly tick: number;
    readonly dolls: number;
  }[];
  /** Tick du déblocage de chaque article (`grande` : la 1re) ; absent s'il n'a pas eu lieu avant la fin. */
  readonly unlocks: Readonly<Record<string, number>>;
  /** Poupées posées sur le socle pendant la partie, argent en banque à la fin, et prix de la prochaine Grande non achetée. */
  readonly dollsPlaced: number;
  readonly finalMoney: Num;
  readonly nextGrandePrice: Num;
  /** Grandes achetées, et décisions prises sur leur couche 1 : vendue au prix payé, ouverte. */
  readonly grandeBought: number;
  readonly grandeSold: number;
  readonly grandeOpened: number;
  /** Tick où le premier piège a été ouvert (null si aucun). */
  readonly firstTrapTick: number | null;
  /** Pièces gagnées (argent + dépenses) après chaque tick ; l'indice 0 = début. */
  readonly earned: Float64Array;
  /** Nombre de ticks d'établi vide (main libre, aucune poupée fermée devant soi) jusqu'à chaque tick (somme cumulée). */
  readonly idle: Uint32Array;
  /** Plus longue attente continue de l'établi vide (ticks). */
  readonly longestIdle: number;
  /** Usage de la loupe : regards, ticks passés pleine, pièges évités (vus puis vendus) et ouverts. */
  readonly peeks: number;
  readonly loupeFullTicks: number;
  readonly trapsAvoided: number;
  readonly trapsOpened: number;
  /** Poupées livrées posées sur le socle (chaînes commencées). */
  readonly chains: number;
  /** Appels de `act` du profil `marteleur` (un tous les `pressSeconds`), 0 pour les autres. */
  readonly presses: number;
  /** Temps de lecture tirés (ticks) par le profil `reflechie`, un par poupée lisible ; vide pour les autres profils. */
  readonly readDraws: readonly number[];
  /** Trésors ouverts, amendes de piège réellement payées (nombre et total en pièces). */
  readonly treasures: number;
  readonly finesPaid: number;
  readonly finesTotal: Num;
  /**
   * Règle d'arrivée (critère A0) : départs du tapis ; plus grand nombre de poupées fermées devant soi juste avant un
   * départ (hors celle qui part) ; plus petit écart entre deux départs (ticks, Infinity s'il y en a moins de deux) ;
   * ticks où une poupée attend derrière le socle.
   */
  readonly departs: number;
  readonly maxClosedAhead: number;
  readonly minDepartGap: number;
  /** Départs faits avant que A soit écoulé depuis le précédent (doit valoir 0). */
  readonly earlyDeparts: number;
  readonly behindTicks: number;
  /** « Renoncé » cumulé : somme des prix de vente renoncés (`forgone`) à la fin des ouvertures, et leur nombre. */
  readonly forgoneTotal: Num;
  readonly forgoneCount: number;
  /** Peinture : pots utilisés, ticks passés avec le pot plein, chaînes peintes, gain de leurs chaînes, issues. */
  readonly paintUses: number;
  readonly paintFullTicks: number;
  readonly paintedGain: Num;
  readonly paintedOutcomes: Readonly<Record<string, number>>;
  /**
   * Pièces gagnées « espérées » (progression-15-min §R3.2) après chaque tick : comme `earned`, mais chaque Grande lue compte
   * son résultat espéré (net de la mise) au lieu de son résultat réel. Sans Grande lue, identique à `earned`.
   */
  readonly expectedEarned: Float64Array;
  /** Les Grandes lues sur le socle, dans l'ordre (finies ou non). */
  readonly grandes: readonly GrandeRecord[];
  /** Commandes remplies / parties (total, par identifiant), dont dorées remplies. */
  readonly ordersFilled: number;
  readonly ordersLeft: number;
  readonly ordersById: Readonly<Record<string, { filled: number; left: number }>>;
}

/** Pièces gagnées entre deux ticks. */
export function earnedBetween(r: ProgressReport, from: number, to: number): number {
  return r.earned[Math.min(to, r.ticks)]! - r.earned[Math.min(from, r.ticks)]!;
}

/** Pièces gagnées « espérées » entre deux ticks (la Grande lue compte son résultat espéré, §R3.2). */
export function expectedBetween(r: ProgressReport, from: number, to: number): number {
  return r.expectedEarned[Math.min(to, r.ticks)]! - r.expectedEarned[Math.min(from, r.ticks)]!;
}

/** Part du temps où le socle est vide entre deux ticks. */
export function idleShareBetween(r: ProgressReport, from: number, to: number): number {
  const a = Math.min(from, r.ticks);
  const b = Math.min(to, r.ticks);
  return b > a ? (r.idle[b]! - r.idle[a]!) / (b - a) : 0;
}

/** Tick d'achat d'un article (null s'il n'a pas été acheté). */
export function buyTick(r: ProgressReport, id: string): number | null {
  return r.buys.find((b) => b.id === id)?.tick ?? null;
}

/** Gain minimal (pièces) d'une charge pour la dépenser quand la loupe n'est pas pleine (fiche loupe.md §5). */
const PEEK_THRESHOLD = num(SIM_PROGRESS.peekGainThreshold);

const TABLE = optimalTable();
const GAINS = peekGainTable(TABLE);
const GAINS_PAINTED = peekGainTable(optimalTable({ factor: PAINT.factor }), PAINT.factor);
/** Note (≥) à partir de laquelle `belles+` vend sans regarder. */
const BELLES_NOTE = NOTES.length - 1;

/**
 * La table de la chaîne en cours : peinte ou non, avec la commande active si elle peut être remplie (jamais pour une
 * Grande : aucune commande ne se remplit avec elle).
 */
function currentTable(game: Game, slot: Slot): OptimalEntry[][] {
  return tableFor(isGrande(slot) ? null : (game.orders.active?.order ?? null), game.painted);
}

const ONE = num(1);

/** Échelle des valeurs de la table pour cette poupée (1 sauf dans une Grande). */
const scaleOf = (slot: Slot): Num => slot.scale ?? ONE;

/** Ce que rapporte la vente (la couche 1 d'une Grande se vend exactement son prix payé) et l'ouverture de cette case. */
function sellOf(entry: OptimalEntry, slot: Slot): Num {
  return slot.outerPrice !== undefined && slot.doll.layer === 1
    ? slot.outerPrice
    : entry.sellValue.mul(scaleOf(slot));
}
const openOf = (entry: OptimalEntry, slot: Slot): Num => entry.openValue.mul(scaleOf(slot));
const bestOf = (entry: OptimalEntry, slot: Slot): Num => {
  const sell = sellOf(entry, slot);
  const open = openOf(entry, slot);
  return open.gt(sell) ? open : sell;
};

/** Table de la stratégie qui joue (R3.2) : belles+ non peinte = règle de note ; ouvrir = aveugle ; sinon table optimale. */
const BELLES_TABLE = noteRuleTable(BELLES_NOTE);
const BLIND_TABLE = noteRuleTable(NOTES.length + 1);
const BLIND_TABLE_PAINTED = noteRuleTable(NOTES.length + 1, PAINT.factor);

function strategyTable(game: Game, policy: Policy, slot: Slot): OptimalEntry[][] {
  if (policy === 'ouvrir') return game.painted ? BLIND_TABLE_PAINTED : BLIND_TABLE;
  if (policy === 'belles+') return game.painted ? tableFor(null, true) : BELLES_TABLE;
  return currentTable(game, slot);
}

function decide(
  game: Game,
  policy: Policy,
  slot: Slot,
  seen: ReturnType<typeof peekedContent>,
): Action {
  if (policy === 'ouvrir') return 'open';
  const { layer, note } = slot.doll;
  const table = currentTable(game, slot);
  const entry = table[layer - 1]![note - 1]!;
  if (seen !== null) {
    // Contenu connu : ouvrir seulement si sa valeur dépasse ce que rapporte la vente (livraison comprise).
    const factor = game.painted ? PAINT.factor : 1;
    return contentValue(table, layer, seen, factor, slot.scale).gt(sellOf(entry, slot))
      ? 'open'
      : 'sell';
  }
  if (policy === 'belles+' && !game.painted) {
    // Livre une commande quand c'est au moins aussi bon qu'ouvrir ; sinon vend les belles, ouvre le reste.
    if (entry.deliver && entry.sellValue.gte(entry.openValue)) return 'sell';
    return note >= BELLES_NOTE ? 'sell' : 'open';
  }
  // Table optimale × échelle ; couche 1 d'une Grande : le meilleur du prix payé et de l'ouverture × échelle.
  return openOf(entry, slot).gt(sellOf(entry, slot)) ? 'open' : 'sell';
}

/**
 * Valeur de la poupée dans l'état courant pour la stratégie qui la joue (progression-15-min §R3.2, `V_S`) : la valeur de
 * l'action que `decide` choisit, la suite étant jouée par la même stratégie sans nouvel outil. Vendre : le prix (couche 1
 * d'une Grande : le prix payé) ; ouvrir sans contenu vu : valeur d'ouverture de la table de la stratégie ; ouvrir avec
 * contenu vu : la valeur de ce contenu. Tout × l'échelle de la Grande.
 */
export function valueNow(
  game: Game,
  policy: Policy,
  slot: Slot,
  seen: ReturnType<typeof peekedContent>,
): Num {
  const table = strategyTable(game, policy, slot);
  const { layer, note } = slot.doll;
  const entry = table[layer - 1]![note - 1]!;
  if (decide(game, policy, slot, seen) === 'sell') return sellOf(entry, slot);
  if (seen === null) return openOf(entry, slot);
  return contentValue(table, layer, seen, game.painted ? PAINT.factor : 1, slot.scale);
}

/**
 * Gain de peindre cette poupée maintenant (fiche peinture-doree.md §4) : valeur de la chaîne peinte moins valeur de la
 * chaîne non peinte, avec la commande active des deux côtés et, si la poupée a été regardée, son contenu connu.
 */
function paintGain(game: Game, slot: Slot, seen: ReturnType<typeof peekedContent>): Num {
  const { layer, note } = slot.doll;
  const order = isGrande(slot) ? null : (game.orders.active?.order ?? null);
  const plain = tableFor(order, false);
  const gilded = tableFor(order, true);
  const ep = plain[layer - 1]![note - 1]!;
  const eg = gilded[layer - 1]![note - 1]!;
  if (seen === null) return bestOf(eg, slot).sub(bestOf(ep, slot));
  const valuePlain = contentValue(plain, layer, seen, 1, slot.scale);
  const valueGilded = contentValue(gilded, layer, seen, PAINT.factor, slot.scale);
  const a = sellOf(ep, slot).gt(valuePlain) ? sellOf(ep, slot) : valuePlain;
  const b = sellOf(eg, slot).gt(valueGilded) ? sellOf(eg, slot) : valueGilded;
  return b.sub(a);
}

/** Ce dont les politiques d'outil ont besoin en plus de l'état du jeu. */
export interface ToolContext {
  readonly useTools: boolean;
  readonly paintRule: PaintRule;
  /** Poupées de suite arrivées avec le pot plein. */
  readonly fullDolls: number;
  /** Fenêtre de réserve en cours (R3.3) : une poupée normale ne reçoit jamais la dernière charge ni le dernier pot. */
  readonly reserve: boolean;
}

/**
 * Fenêtre de réserve (progression-15-min §R3.3) : du déblocage de la prochaine Grande (ou de son achat) à la 1re lecture
 * de sa couche 1 sur le socle. `enabled` est faux si la Grande ne s'achète jamais (article exclu, aucun achat).
 */
export function grandeReserve(game: Game, grandesRead: number, enabled: boolean): boolean {
  return enabled && (game.grande.bought > grandesRead || grandeOffer(game).unlocked);
}

/**
 * Faut-il regarder cette poupée ? Gain de la charge au-dessus du seuil (0 si la loupe est pleine, sinon celui de la
 * fiche). Dans la fenêtre de réserve, une poupée normale ne reçoit la charge que s'il en reste une autre.
 */
export function wantsPeek(game: Game, slot: Slot, ctx: ToolContext): boolean {
  if (!ctx.useTools || !owns(game, LOUPE_ID) || game.loupe.charges <= 0) return false;
  if (ctx.reserve && !isGrande(slot) && game.loupe.charges <= SIM_PROGRESS.grandeReserveCount)
    return false;
  const { layer, note } = slot.doll;
  if (layer > LOUPE.lastPeekLayer) return false;
  // Une Grande : gain calculé à l'échelle (seuils en pièces inchangés, sans mise à l'échelle).
  const gain = isGrande(slot)
    ? peekGain(
        tableFor(null, game.painted),
        layer,
        note,
        game.painted ? PAINT.factor : 1,
        slot.scale,
        slot.outerPrice !== undefined && layer === 1 ? slot.outerPrice : undefined,
      )
    : (game.painted ? GAINS_PAINTED : GAINS)[layer - 1]![note - 1]!;
  const full = game.loupe.charges >= loupeMax(game);
  return full ? gain.gt(0) : gain.gte(PEEK_THRESHOLD);
}

/**
 * Faut-il peindre cette poupée ? Le gain de peindre atteint le seuil (fiche peinture-doree.md §5). Dans la fenêtre de
 * réserve, une poupée normale ne reçoit le pot que s'il en reste un autre.
 */
export function wantsPaint(
  game: Game,
  slot: Slot,
  ctx: ToolContext,
  seen: Content | null = peekedContent(game),
): boolean {
  if (!ctx.useTools || !canPaint(game)) return false;
  if (ctx.reserve && !isGrande(slot) && game.paint.pots <= SIM_PROGRESS.grandeReserveCount)
    return false;
  const { layer } = slot.doll;
  const gain = paintGain(game, slot, seen);
  if (ctx.paintRule === 'coeur') return layer === 5 && gain.gte(SIM_PROGRESS.paintHeartThreshold);
  if (ctx.paintRule === 'c4') return layer === 4 && gain.gte(SIM_PROGRESS.paintGainThreshold);
  const golden = game.orders.active?.order.painted === true;
  const threshold = golden
    ? SIM_PROGRESS.paintGainThresholdGolden
    : ctx.fullDolls >= SIM_PROGRESS.paintFullDolls
      ? SIM_PROGRESS.paintGainThresholdFull
      : SIM_PROGRESS.paintGainThreshold;
  return gain.gte(threshold);
}

/** Contenus possibles d'une poupée (celle de la Grande : montants × échelle) avec leur probabilité exacte. */
function possibleContents(slot: Slot): { content: Content; p: number }[] {
  const { layer, note } = slot.doll;
  const odds = contentOdds(layer);
  const list: { content: Content; p: number }[] = [];
  if (odds.doll > 0) {
    NOTES.forEach((spec, k) =>
      list.push({
        content: {
          kind: 'doll',
          doll: { layer: layer + 1, note: k + 1, content: { kind: 'empty' } },
        },
        p: odds.doll * spec.weight,
      }),
    );
  }
  const uniform = (kind: 'coins' | 'treasure', min: Num, max: Num, share: number): void => {
    if (share <= 0) return;
    const count = max.sub(min).add(1).toNumber();
    for (let x = min; x.lte(max); x = x.add(1)) {
      list.push({ content: { kind, amount: scaleAmount(x, slot.scale) }, p: share / count });
    }
  };
  const coins = coinBounds(layer);
  uniform('coins', coins.min, coins.max, odds.coins);
  const treasure = treasureBounds();
  uniform('treasure', treasure.min, treasure.max, odds.treasure);
  if (odds.trap > 0) {
    list.push({
      content: { kind: 'trap', amount: scaledTrapFine(layer, note, slot.scale) },
      p: odds.trap,
    });
  }
  if (odds.empty > 0) list.push({ content: { kind: 'empty' }, p: odds.empty });
  return list;
}

/**
 * Espérance, sur ce que la loupe peut montrer, de la valeur de la poupée une fois regardée (§R3.2) : pour chaque contenu
 * possible, la valeur de la stratégie (peinture comprise si elle voudrait peindre en le voyant). Sert à compter l'effet
 * d'une charge pour son gain espéré, sans la chance de ce qu'elle a montré.
 */
export function expectedValueAfterPeek(
  game: Game,
  policy: Policy,
  slot: Slot,
  ctx: ToolContext,
): Num {
  const wasPainted = game.painted;
  let total: Num = num(0);
  for (const { content, p } of possibleContents(slot)) {
    const paintIt = wantsPaint(game, slot, ctx, content);
    game.painted = wasPainted || paintIt;
    try {
      total = total.add(valueNow(game, policy, slot, content).mul(p));
    } finally {
      game.painted = wasPainted;
    }
  }
  return total;
}

/** Suivi d'une Grande lue (§R3.2) : accumulateur E de sa valeur espérée, et ce qu'on a posé dessus. */
interface GrandeTrack {
  readonly n: number;
  readonly price: Num;
  /** Pièces gagnées (argent + dépenses) quand la Grande a été lue : mise comprise dans les dépenses. */
  readonly startEarned: Num;
  value: Num;
  real: Num;
  finished: boolean;
  painted: boolean;
  peeked: boolean;
}

export function runProgress(options: ProgressOptions): ProgressReport {
  const profile: PlayerProfile = PLAYER_PROFILES[options.profile];
  const total = ticksFor((options.minutes ?? SIM_PROGRESS.minutes) * 60);
  const game: Game = createGame(options.seed, {
    owned: options.owned,
  });
  const exclude = new Set(options.exclude ?? []);
  const readTicks = ticksFor(INPUT.minReadSeconds);
  // Marteleur : appuie sur Ouvrir tous les `pressTicks` ticks. Réfléchie : temps de lecture tiré par poupée lisible,
  // entier uniforme de ticksFor(min) à ticksFor(max) inclus, par un générateur à part (jamais celui des poupées).
  const pressTicks = 'pressSeconds' in profile ? Math.max(1, ticksFor(profile.pressSeconds)) : 0;
  const readRng =
    'decisionMinSeconds' in profile
      ? createRng(deriveSeed(options.seed, SIM_PROGRESS.reflechieSalt))
      : null;
  const readLow = 'decisionMinSeconds' in profile ? ticksFor(profile.decisionMinSeconds) : 0;
  const readHigh = 'decisionMaxSeconds' in profile ? ticksFor(profile.decisionMaxSeconds) : 0;
  const fixedDecisionTicks =
    'decisionSeconds' in profile ? Math.max(ticksFor(profile.decisionSeconds), readTicks) : 0;
  const rushes = 'rushes' in profile && profile.rushes;
  const readDraws: number[] = [];
  let decisionTicks = fixedDecisionTicks;
  const toolTicks = ticksFor(SIM_PROGRESS.toolReadSeconds);
  const useTools = options.policy !== 'ouvrir';
  const paintRule = options.paintRule ?? 'auto';

  const earned = new Float64Array(total + 1);
  const expectedEarned = new Float64Array(total + 1);
  const idle = new Uint32Array(total + 1);
  const buys: { id: string; tick: number; dolls: number }[] = [];
  const unlocks: Record<string, number> = {};
  const locked: ShopItem[] = [...SHOP];
  let lastPlaced = -1;
  let grandeUnlockSeen = false;
  let spent: Num = num(0);
  /** `spent` en nombre, tenu à jour aux achats : la série `earned` (un point par tick) reste en nombres. */
  let spentNumber = 0;
  let grandeSold = 0;
  let grandeOpened = 0;
  let firstTrapTick: number | null = null;
  let idleRun = 0;
  let longestIdle = 0;
  let peeks = 0;
  let loupeFullTicks = 0;
  let trapsAvoided = 0;
  let trapsOpened = 0;
  let chains = 0;
  let presses = 0;
  let treasures = 0;
  let finesPaid = 0;
  let finesTotal: Num = num(0);
  let departs = 0;
  let maxClosedAhead = 0;
  let minDepartGap = Infinity;
  let earlyDeparts = 0;
  let behindTicks = 0;
  let lastNextIndex = game.nextIndex;
  let lastDepart = game.lastDepartTick;
  let movedKey = '';
  let forgoneTotal: Num = num(0);
  let forgoneCount = 0;
  let trapCounted: Game['phase'] | null = null;
  let paintFullTicks = 0;
  let paintedGain: Num = num(0);
  let paintStartEarned: Num = num(0);
  let fullDolls = 0;
  const paintedOutcomes: Record<string, number> = {};

  /** Grandes lues sur le socle, par numéro d'index (-n) ; `active` = celle qui est sur le socle. */
  const tracks = new Map<number, GrandeTrack>();
  let active: GrandeTrack | null = null;
  /** Σ (net espéré − net réel) des Grandes finies, en Decimal ; `adjustNumber` = même valeur pour la série par tick. */
  let adjust: Num = num(0);
  let adjustNumber = 0;
  const reserveOn = !exclude.has('grande') && options.noBuy !== true;

  let lastKey = '';
  let decided = true;
  let looked = false;
  let extra = 0;

  /**
   * Achète le premier article débloqué et payable parmi les visibles (hors exclus), tant qu'il y en a ; puis la Grande
   * offerte dès qu'elle est débloquée et payable (tous les profils).
   */
  const buyAll = (): void => {
    if (options.noBuy === true) return;
    for (;;) {
      const shown = visibleShop(game);
      const position = shown.findIndex((item) => !exclude.has(item.id) && canBuy(game, item));
      if (position < 0) break;
      const item = shown[position]!;
      if (!buy(game, position)) return;
      spent = spent.add(item.price);
      spentNumber = spent.toNumber();
      buys.push({ id: item.id, tick: game.tick, dolls: game.dollsPlaced });
    }
    // Filtre peu coûteux avant le calcul de l'offre : aucune Grande ne coûte moins que la première.
    if (!exclude.has('grande') && game.money.gte(GRANDE.firstPrice) && canBuyGrande(game)) {
      // Le prix de la Grande est une mise : il entre dans `spent` à l'achat (les pièces gagnées ne bougent pas) et en sort à
      // la fin de sa chaîne, qui rapporte alors son résultat net (une Grande en cours à 15:00 compte pour zéro).
      const price = grandeOffer(game).price;
      if (buyGrande(game)) {
        spent = spent.add(price);
        spentNumber = spent.toNumber();
        buys.push({ id: 'grande', tick: game.tick, dolls: game.dollsPlaced });
      }
    }
  };

  /** Note les déblocages (articles : par poupées ou par temps ; la 1re Grande) au tick où ils ont lieu. */
  const trackUnlocks = (): void => {
    for (let i = locked.length - 1; i >= 0; i--) {
      const item = locked[i]!;
      if (isUnlocked(game, item)) {
        unlocks[item.id] = game.tick;
        locked.splice(i, 1);
      }
    }
    if (
      !grandeUnlockSeen &&
      (game.dollsPlaced !== lastPlaced || game.tick === ticksFor(GRANDE.firstUnlockSeconds))
    ) {
      lastPlaced = game.dollsPlaced;
      if (grandeOffer(game).unlocked) {
        grandeUnlockSeen = true;
        unlocks['grande'] = game.tick;
      }
    }
  };

  for (let t = 1; t <= total; t++) {
    const wasPainted = game.painted;
    const before = game.phase;
    const closedBefore = closedAhead(game);
    step(game);
    if (game.nextIndex !== lastNextIndex) {
      // Un départ du tapis (critère A0) : `closedBefore` est ce qui restait devant soi, hors la poupée qui part.
      lastNextIndex = game.nextIndex;
      departs++;
      maxClosedAhead = Math.max(maxClosedAhead, closedBefore);
      minDepartGap = Math.min(minDepartGap, game.lastDepartTick - lastDepart);
      if (game.lastDepartTick - lastDepart < game.beltInterval) earlyDeparts++;
      lastDepart = game.lastDepartTick;
    }
    if (game.belt.some((b) => b.waited)) behindTicks++;
    buyAll();
    trackUnlocks();

    if (before.kind === 'opening' && before.slot.doll.content.kind !== 'doll') {
      // Amende payée (une fois par piège, dès la révélation) ; fin de l'ouverture : trésor, « renoncé ».
      if (before.loss !== undefined && trapCounted !== before) {
        trapCounted = before;
        trapsOpened++;
        if (before.loss.gt(0)) {
          finesPaid++;
          finesTotal = finesTotal.add(before.loss);
        }
      }
      if (game.phase !== before) {
        if (before.slot.doll.content.kind === 'treasure') treasures++;
        const renounced = forgone(before);
        if (renounced !== null) {
          forgoneCount++;
          forgoneTotal = forgoneTotal.add(renounced);
        }
      }
    }
    if (
      before.kind !== 'idle' &&
      before.slot.index < 0 &&
      game.phase !== before &&
      (before.kind === 'selling' || before.slot.doll.content.kind !== 'doll')
    ) {
      // Fin de la chaîne d'une Grande : sa mise est rendue (elle est comptée dans ce qu'elle rapporte).
      spent = spent.sub(grandePrice(-before.slot.index));
      spentNumber = spent.toNumber();
      const track = tracks.get(before.slot.index);
      if (track !== undefined) {
        track.real = game.money.add(spent).sub(track.startEarned);
        track.finished = true;
        adjust = adjust.add(track.value.sub(track.price).sub(track.real));
        adjustNumber = adjust.toNumber();
        if (active === track) active = null;
      }
    }

    // Première lecture d'une Grande (sa couche 1, sur le socle) : E = valeur de la stratégie sur sa chaîne (§R3.2).
    const onSocle = readableSlot(game) ?? (game.phase.kind === 'idle' ? null : game.phase.slot);
    if (onSocle !== null && isGrande(onSocle) && !tracks.has(onSocle.index)) {
      const track: GrandeTrack = {
        n: -onSocle.index,
        price: grandePrice(-onSocle.index),
        startEarned: game.money.add(spent),
        value: valueNow(game, options.policy, onSocle, null),
        real: num(0),
        finished: false,
        painted: false,
        peeked: false,
      };
      tracks.set(onSocle.index, track);
      active = track;
    }

    if (wasPainted && !game.painted) {
      // Fin d'une chaîne peinte : issue et gain de la chaîne (de la peinture à la fin).
      const outcome =
        before.kind === 'selling'
          ? before.delivery === null
            ? 'vendue'
            : 'livrée'
          : before.kind === 'opening'
            ? before.slot.doll.content.kind
            : 'autre';
      paintedOutcomes[outcome] = (paintedOutcomes[outcome] ?? 0) + 1;
      paintedGain = paintedGain.add(game.money.add(spent).sub(paintStartEarned));
    }

    if (benchEmpty(game)) {
      idleRun++;
      longestIdle = Math.max(longestIdle, idleRun);
    } else idleRun = 0;
    if (owns(game, LOUPE_ID) && game.loupe.charges >= loupeMax(game)) loupeFullTicks++;
    if (owns(game, PAINT_ID) && game.paint.pots >= paintMax(game)) paintFullTicks++;
    if (firstTrapTick === null && game.seenTrap) firstTrapTick = game.tick;

    // Profil qui écourte : un tick après le début de chaque phase écourtable, par le même `act`.
    const phase = game.phase;
    if (
      rushes &&
      (phase.kind === 'selling' || phase.kind === 'opening') &&
      !phase.rushed &&
      phase.elapsed >= 1 &&
      isRushable(phase)
    ) {
      act(game, 'sell');
    }

    // Marteleur : un appui sur Ouvrir tous les `pressTicks` ticks, dans toutes les phases, et rien d'autre (le core
    // décide : ignoré avant 0,25 s, retenu, exécuté ou écourté), exactement comme Espace au clavier.
    if (pressTicks > 0 && game.tick % pressTicks === 0) {
      presses++;
      act(game, 'open');
    }

    if (options.moveAll === true) {
      // Critère A1 : la poupée qui vient d'arriver au socle est déplacée sur le feutre (même suite de commandes qu'à la souris).
      const arrived = targetPlaced(game);
      if (
        arrived !== null &&
        atSocle(arrived) &&
        !arrived.emerging &&
        movedKey !== slotKey(arrived.slot)
      ) {
        movedKey = slotKey(arrived.slot);
        if (grabPlaced(game, arrived.id)) {
          moveGrab(game, SIM_PROGRESS.moveAllSpot.x, SIM_PROGRESS.moveAllSpot.z);
          dropGrab(game);
        }
      }
    }
    const slot = readableSlot(game);
    if (slot !== null) {
      const key = slotKey(slot);
      if (key !== lastKey) {
        lastKey = key;
        decided = pressTicks > 0; // le marteleur ne décide jamais lui-même
        looked = false;
        extra = 0;
        if (readRng !== null) {
          decisionTicks = Math.max(
            readLow + Math.floor(readRng.next() * (readHigh - readLow + 1)),
            readTicks,
          );
          readDraws.push(decisionTicks);
        }
        if (slot.doll.layer === 1) {
          chains++;
          fullDolls = owns(game, PAINT_ID) && game.paint.pots >= paintMax(game) ? fullDolls + 1 : 0;
        }
      }
      const age = readAge(game);
      if (!decided) {
        // Outils : dès que la poupée est lisible depuis le délai minimal ; lire le résultat prend du temps.
        if (!looked && age >= readTicks) {
          looked = true;
          const track = isGrande(slot) ? tracks.get(slot.index) : undefined;
          const valueBefore =
            track === undefined ? null : valueNow(game, options.policy, slot, peekedContent(game));
          const ctx: ToolContext = {
            useTools,
            paintRule,
            fullDolls,
            reserve: grandeReserve(game, tracks.size, reserveOn),
          };
          let peeked = false;
          if (wantsPeek(game, slot, ctx) && peek(game)) {
            extra += toolTicks;
            peeks++;
            peeked = true;
            if (track !== undefined && valueBefore !== null) {
              // Seuls les outils changent E, jamais les révélations : une charge compte pour son gain espéré (moyenne
              // sur ce qu'elle peut montrer), pas pour la valeur de ce qu'elle a montré.
              track.peeked = true;
              track.value = track.value.add(
                expectedValueAfterPeek(game, options.policy, slot, ctx).sub(valueBefore),
              );
            }
          }
          if (wantsPaint(game, slot, ctx) && paint(game)) {
            extra += toolTicks;
            paintStartEarned = game.money.add(spent);
            if (track !== undefined && valueBefore !== null) {
              track.painted = true;
              // Regardée avant : la peinture est déjà dans l'espérance ci-dessus. Sinon : sa valeur, sans hasard.
              if (!peeked) {
                track.value = track.value.add(
                  valueNow(game, options.policy, slot, peekedContent(game)).sub(valueBefore),
                );
              }
            }
          }
        }
        if (age >= decisionTicks + extra) {
          decided = true;
          const seen = peekedContent(game);
          const action = decide(game, options.policy, slot, seen);
          if (slot.outerPrice !== undefined && slot.doll.layer === 1) {
            if (action === 'sell') grandeSold++;
            else grandeOpened++;
          }
          if (slot.doll.content.kind === 'trap' && action === 'sell' && seen !== null)
            trapsAvoided++;
          act(game, action);
        }
      }
    }

    earned[t] = game.money.toNumber() + spentNumber;
    // Grande lue et pas finie : son net espéré remplace ce qu'elle a déjà rapporté (zéro en général).
    expectedEarned[t] =
      earned[t]! +
      adjustNumber +
      (active === null
        ? 0
        : active.value
            .sub(active.price)
            .sub(game.money.add(spent).sub(active.startEarned))
            .toNumber());
    idle[t] = idle[t - 1]! + (benchEmpty(game) ? 1 : 0);
  }

  return {
    ticks: total,
    buys,
    unlocks,
    dollsPlaced: game.dollsPlaced,
    finalMoney: game.money,
    nextGrandePrice: grandeOffer(game).price,
    grandeBought: game.grande.bought,
    grandeSold,
    grandeOpened,
    firstTrapTick,
    earned,
    idle,
    longestIdle,
    peeks,
    loupeFullTicks,
    trapsAvoided,
    trapsOpened,
    chains,
    presses,
    readDraws,
    treasures,
    finesPaid,
    finesTotal,
    departs,
    maxClosedAhead,
    minDepartGap,
    earlyDeparts,
    behindTicks,
    forgoneTotal,
    forgoneCount,
    paintUses: game.paint.uses,
    paintFullTicks,
    paintedGain,
    paintedOutcomes,
    expectedEarned,
    grandes: [...tracks.values()].map((track) => ({
      n: track.n,
      expected: track.value.sub(track.price),
      real: track.finished ? track.real : game.money.add(spent).sub(track.startEarned),
      finished: track.finished,
      painted: track.painted,
      peeked: track.peeked,
    })),
    ordersFilled: game.orders.filled,
    ordersLeft: game.orders.left,
    ordersById: game.orders.stats,
  };
}

/** Une exécution par graine (graine de base + 0..seeds−1). */
export function runSeeds(
  base: Omit<ProgressOptions, 'seed'>,
  seed: number,
  seeds: number = SIM_PROGRESS.seeds,
): ProgressReport[] {
  return Array.from({ length: seeds }, (_, k) => runProgress({ ...base, seed: seed + k }));
}

export const ticksToSeconds = (ticks: number): number => ticks / TICKS_PER_SECOND;
