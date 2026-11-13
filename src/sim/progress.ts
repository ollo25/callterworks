// Mode progression du simulateur (fiche docs/mecaniques/progression-15-min.md §6) : un joueur simulé joue 15 minutes
// avec le même core que le jeu (tapis, file, animations, boutique, loupe, commandes, peinture), selon un profil et une politique.
// N'importe jamais render/ ni ui/.
import {
  act,
  activePhases,
  applyMalus,
  atSocle,
  atSocle2,
  benchEmpty,
  bestDelivery,
  buyGrande,
  buyNode,
  canBuyGrande,
  canCede,
  canKeep,
  canPaint,
  canShake,
  cede,
  closedAhead,
  copeaux,
  createGame,
  deliver,
  dropGrab,
  forgone,
  grabPlaced,
  grandeOffer,
  handFree,
  isGrande,
  isRushable,
  isShaking,
  keep,
  loupeMax,
  matchingOrder,
  moveGrab,
  owns,
  paint,
  paintFactorOf,
  paintMax,
  peek,
  peekedContent,
  readAge,
  readableSlot,
  select,
  shake,
  shakeResult,
  store,
  slotKey,
  slotPrice,
  step,
  targetPlaced,
  ticksFor,
  type Game,
  type ShakeResult,
  type Slot,
} from '../core/game.ts';
import { isOffered, nodeState, nodeVisibility, offeredNodes } from '../core/tree.ts';
import { SUPERBE_NOTE } from '../core/collection.ts';
import {
  coinBounds,
  contentOdds,
  grandePrice,
  salePrice,
  scaleAmount,
  scaledTrapFine,
  treasureBounds,
  type Content,
} from '../core/doll.ts';
import { num, type Num } from '../core/numbers.ts';
import { demandOf } from '../core/orders.ts';
import { createRng, deriveSeed } from '../core/rng.ts';
import {
  COLLECTOR,
  LOUPE,
  NOTES,
  PAINT,
  PLAYER_PROFILES,
  SHAKE,
  SIM_PROGRESS,
  type CurseMalus,
  type PlayerProfile,
} from '../data/balance.ts';
import { INPUT } from '../data/feel.ts';
import {
  EAR_ID,
  GRANDE,
  CURSE_ID,
  GRANDE_ID,
  HURRIED_ORDERS_ID,
  LOUPE_ID,
  nodeById,
  PAINT_ID,
  TREE,
  VITRINE_ID,
  type Branch,
  type TreeNode,
} from '../data/tree.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import type { Action } from '../core/game.ts';
import {
  contentValue,
  noteRuleTable,
  optimalTable,
  peekGain,
  peekGainAfterShake,
  peekGainTable,
  shakeGain,
  shakeGainEar,
  shakeOutcomes,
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

/**
 * Politique d'achat dans l'arbre (fiche arbre-de-competences.md §10) : `moins-cher` = toujours le nœud achetable le moins
 * cher (on attend d'avoir de quoi le payer) ; `{ branche }` = d'abord les nœuds de cette branche (le moins cher d'abord),
 * puis les autres. Un nœud dont l'objectif n'est pas rempli n'est pas achetable : on ne l'attend pas.
 */
export type BuyPolicy = 'moins-cher' | { readonly branche: Branch };

/** Le nœud à acheter ensuite parmi les nœuds achetables (parents et objectif en règle), ou null s'il n'y en a aucun. */
export function pickNode(
  candidates: readonly TreeNode[],
  policy: BuyPolicy = 'moins-cher',
): TreeNode | null {
  let best: TreeNode | null = null;
  const rank = (node: TreeNode): number =>
    policy !== 'moins-cher' && node.branch === policy.branche ? 0 : 1;
  for (const node of candidates) {
    if (
      best === null ||
      rank(node) < rank(best) ||
      (rank(node) === rank(best) && node.price < best.price)
    ) {
      best = node;
    }
  }
  return best;
}

export interface ProgressOptions {
  readonly seed: number;
  readonly profile: ProfileName;
  readonly policy: Policy;
  /** Durée (min) ; défaut SIM_PROGRESS.minutes. */
  readonly minutes?: number;
  /** Nœuds jamais achetés (et donc leurs enfants). */
  readonly exclude?: readonly string[];
  /** Politique d'achat dans l'arbre ; défaut `moins-cher`. */
  readonly buyPolicy?: BuyPolicy;
  /**
   * Critère A1 : chaque poupée qui arrive au socle est déplacée sur le feutre (geste instantané : le cas le plus favorable à
   * ce déplacement) avant d'être jouée là. Ne change ni la règle d'arrivée ni les décisions.
   */
  readonly moveAll?: boolean;
  /** Nœuds possédés dès le départ (critères D1 et D2). */
  readonly owned?: readonly string[];
  /** Aucun achat dans l'arbre (critères D1 et D2). */
  readonly noBuy?: boolean;
  readonly paintRule?: PaintRule;
  /**
   * Politique de garde (critères K1 et K2) : garde une poupée quand un coin est libre et que `M max × prix` ≥ `keepMargin` × sa
   * valeur en continuant ; livre (touche C) une poupée gardée qui remplit la commande si son gain ≥ cette valeur ; sans échange.
   */
  readonly keep?: boolean;
  /**
   * Partie dédoublée (critères P6', Ch2, L2) : la partie est identique à la partie normale jusqu'au moment où le nœud `id` allait
   * être acheté ; alors, avec `buy` il est acheté, sans `buy` il ne l'est pas, et dans les deux cas plus aucun achat n'est fait
   * ensuite (ni nœud ni Grande) : les deux parties ne diffèrent que par ce nœud.
   */
  readonly fork?: { readonly id: string; readonly buy: boolean };
  /**
   * Mesure du coût d'un malus (MA1) : au tick `tick`, le malus `kind` est lancé comme à l'ouverture d'une maudite, sans qu'aucune
   * poupée soit maudite. Comparé à la même partie sans sonde sur les minutes qui suivent, il donne ce que le malus coûte.
   */
  readonly probe?: { readonly kind: CurseMalus; readonly tick: number };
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
  /** Tick où chaque nœud est devenu proposé (ses parents sont possédés) ; absent s'il ne l'a pas été avant la fin. */
  readonly unlocks: Readonly<Record<string, number>>;
  /**
   * Critère Ch1, un relevé par seconde de jeu : 1 = au moins `minNodes` nœuds achetables dans les `windowMinutes` minutes de
   * revenu suivantes, dans au moins `minBranches` branches ; 0 = non ; 2 = sans objet (moins de `minNodes` nœuds non possédés).
   */
  readonly choice: Uint8Array;
  /** Gestes : secousses ; poupées posées au 2e socle (Deux mains) ; poupées gardées au coin et gardées livrées (touche C). */
  readonly shakes: number;
  readonly secondSocle: number;
  readonly kept: number;
  readonly keptDelivered: number;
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
  /** Étape 9 : tick où la partie dédoublée a divergé (le nœud de `fork` allait être acheté), null s'il ne l'a pas été. */
  readonly forkTick: number | null;
  /** Sonde de malus : état de la commande au moment où le malus a été lancé (aucune, ordinaire, dorée), null sans sonde. */
  readonly probeOrder: 'none' | 'order' | 'golden' | null;
  /** Cases pleines de la vitrine après chaque tick (0 à 5) et à la fin ; copeaux comptés et pièces gagnées dans le monde à la fin. */
  readonly vitrineSeries: Uint8Array;
  readonly vitrineFinal: readonly boolean[];
  readonly copeaux: number;
  readonly earnedWorld: number;
  /** Ticks passés avec la loupe pleine jusqu'à chaque tick (somme cumulée, comme `idle`). */
  readonly loupeFullSeries: Uint32Array;
  /** Maudites vues (devenues lisibles) et ouvertes ; offres du collectionneur, cédées. */
  readonly cursesSeen: number;
  readonly cursesOpened: number;
  readonly offers: number;
  readonly ceded: number;
  /** Ticks où une commande a été livrée, une poupée peinte, une maudite ouverte (pour compter les usages par 5 minutes). */
  readonly deliverTicks: readonly number[];
  readonly paintTicks: readonly number[];
  readonly curseTicks: readonly number[];
  /** Superbes lues, par couche (indice 0 = couche 1) : mesure de r_L (V1'b, V1'a). */
  readonly superbeSeen: readonly number[];
  /** Poupées gardées : attente (ticks) de chacune de celles qui ont été livrées ; gain des livraisons, dont celles de commandes taillées (K3). */
  readonly keepWaits: readonly number[];
  readonly deliveryGain: Num;
  readonly tailoredGain: Num;
  /** Relevés de P8' (un par `checkpointMinutes` tant qu'il reste un nœud) : minute, banque, un nœud visible coûte-t-il plus, revenu par minute sur les 5 dernières. */
  readonly checkpoints: readonly {
    readonly minute: number;
    readonly money: number;
    readonly saving: boolean;
    readonly rate: number;
  }[];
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

/** Gain d'une charge de loupe par case (couche, note), pour un facteur de peinture et une chaîne maudite ou non : calculé une fois. */
const GAIN_CACHE = new Map<string, Num[][]>();
function gainsFor(factor: number, cursed: boolean): Num[][] {
  const key = `${factor}|${cursed ? 1 : 0}`;
  let gains = GAIN_CACHE.get(key);
  if (gains === undefined) {
    gains = peekGainTable(optimalTable({ factor, cursed }), factor);
    GAIN_CACHE.set(key, gains);
  }
  return gains;
}
/** Note (≥) à partir de laquelle `belles+` vend sans regarder. */
const BELLES_NOTE = NOTES.length - 1;

/**
 * La table de la chaîne en cours : peinte ou non, avec la commande active si elle peut être remplie (jamais pour une
 * Grande : aucune commande ne se remplit avec elle).
 */
function currentTable(game: Game, slot: Slot): OptimalEntry[][] {
  return tableFor(
    isGrande(slot) ? null : (game.orders.active?.order ?? null),
    game.painted,
    paintFactorOf(game),
    slot.curse !== undefined,
  );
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
const BLIND_TABLES = new Map<number, OptimalEntry[][]>();
function blindTable(factor: number): OptimalEntry[][] {
  let table = BLIND_TABLES.get(factor);
  if (table === undefined) {
    table = noteRuleTable(NOTES.length + 1, factor);
    BLIND_TABLES.set(factor, table);
  }
  return table;
}

function strategyTable(game: Game, policy: Policy, slot: Slot): OptimalEntry[][] {
  if (policy === 'ouvrir') return blindTable(game.painted ? paintFactorOf(game) : 1);
  if (policy === 'belles+') {
    return game.painted ? tableFor(null, true, paintFactorOf(game)) : BELLES_TABLE;
  }
  return currentTable(game, slot);
}

/**
 * Ce que coûte au joueur simulé le malus d'une maudite qu'il s'apprête à ouvrir (pièces, `SIM_PROGRESS.malusCost`, mesuré) : fixe
 * pour la loupe ; pour le pinceau et les clients, presque rien sauf quand une commande dorée est en cours.
 */
export function malusCost(game: Game, malus: CurseMalus): Num {
  const c = SIM_PROGRESS.malusCost;
  if (malus === 'loupe') return num(c.loupe);
  const golden = game.orders.active?.order.painted === true;
  if (malus === 'pinceau') return num(c.pinceau + (golden ? c.pinceauGolden : 0));
  return num(c.clients + (golden ? c.clientsGolden : 0));
}

function decide(
  game: Game,
  policy: Policy,
  slot: Slot,
  seen: ReturnType<typeof peekedContent>,
  shaken: ShakeResult | null = null,
): Action {
  if (policy === 'ouvrir') return 'open';
  // Objectif de A4 : tant que les poupées maudites sont proposées et qu'aucune Grande n'a été ouverte, on ouvre la Grande.
  if (isGrande(slot) && slot.doll.layer === 1 && wantsObjectiveOpen(game)) return 'open';
  const { layer, note } = slot.doll;
  const table = currentTable(game, slot);
  const entry = table[layer - 1]![note - 1]!;
  const factor = game.painted ? paintFactorOf(game) : 1;
  // Une maudite fermée : ouvrir coûte son malus (la valeur d'ouverture est celle de sa chaîne × 4, déjà dans la table).
  const cost = slot.curse?.outer === true ? malusCost(game, slot.curse.malus) : num(0);
  if (seen === null && shaken !== null && policy === 'optimale+' && !isGrande(slot)) {
    // Secouée : « silence » (vide) et « tic-tac » (piège), on vend ; « cliquetis » (pièces) et « toc » (poupée, avec R4), on ouvre
    // si ce contenu vaut plus que le prix ; « ça sonne » (sans R4) = pas vide, on ouvre si c'est plus que le prix.
    if (shaken === 'silence' || shaken === 'trap') return 'sell';
    if (shaken === 'coins' || shaken === 'doll') {
      const outcome = shakeOutcomes(table, layer, note, factor).find((o) => o.kind === shaken);
      return outcome !== undefined && outcome.open.gt(entry.sellValue) ? 'open' : 'sell';
    }
    const empty = contentOdds(layer).empty;
    return entry.openValue.div(1 - empty).gt(entry.sellValue) ? 'open' : 'sell';
  }
  if (seen !== null) {
    // Contenu connu : ouvrir seulement si sa valeur dépasse ce que rapporte la vente (livraison comprise).
    return contentValue(table, layer, seen, factor, slot.scale).sub(cost).gt(sellOf(entry, slot))
      ? 'open'
      : 'sell';
  }
  if (policy === 'belles+' && !game.painted) {
    // Livre une commande quand c'est au moins aussi bon qu'ouvrir ; sinon vend les belles, ouvre le reste.
    if (entry.deliver && entry.sellValue.gte(entry.openValue)) return 'sell';
    return note >= BELLES_NOTE ? 'sell' : 'open';
  }
  // Table optimale × échelle ; couche 1 d'une Grande : le meilleur du prix payé et de l'ouverture × échelle.
  return openOf(entry, slot).sub(cost).gt(sellOf(entry, slot)) ? 'open' : 'sell';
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
  return contentValue(table, layer, seen, game.painted ? paintFactorOf(game) : 1, slot.scale);
}

/**
 * Ce que vaut la poupée en continuant, sans commande ni peinture : le plus grand du prix de vente et de la valeur d'ouverture
 * (ou, si son contenu est connu, de ce contenu). Sert aux règles de garde.
 */
function continueValue(slot: Slot, seen: ReturnType<typeof peekedContent>): Num {
  const table = tableFor(null, false, PAINT.factor, slot.curse !== undefined);
  const entry = table[slot.doll.layer - 1]![slot.doll.note - 1]!;
  if (seen !== null) {
    const sell = sellOf(entry, slot);
    const content = contentValue(table, slot.doll.layer, seen, 1, slot.scale);
    return content.gt(sell) ? content : sell;
  }
  return bestOf(entry, slot);
}

/**
 * Règle de garde (K1, K2) : un coin est libre, la poupée est normale et non peinte, au moins une commande de la table normale la
 * veut, `M max × prix` ≥ `keepMargin` × sa valeur en continuant, et elle ne serait pas livrée tout de suite à la commande en cours.
 */
export function wantsKeep(
  game: Game,
  slot: Slot,
  action: Action,
  seen: ReturnType<typeof peekedContent>,
): boolean {
  if (!canKeep(game) || isGrande(slot) || game.painted || slot.curse !== undefined) return false;
  const mult = demandOf(slot.doll, owns(game, HURRIED_ORDERS_ID));
  if (mult === null) return false;
  if (action === 'sell' && matchingOrder(game, slot) !== null) return false;
  return slotPrice(slot).mul(mult).gte(continueValue(slot, seen).mul(SIM_PROGRESS.keepMargin));
}

/**
 * Gain de peindre cette poupée maintenant (fiche peinture-doree.md §4) : valeur de la chaîne peinte moins valeur de la
 * chaîne non peinte, avec la commande active des deux côtés et, si la poupée a été regardée, son contenu connu.
 */
function paintGain(game: Game, slot: Slot, seen: ReturnType<typeof peekedContent>): Num {
  const { layer, note } = slot.doll;
  const order = isGrande(slot) ? null : (game.orders.active?.order ?? null);
  const factor = paintFactorOf(game);
  const cursed = slot.curse !== undefined;
  const plain = tableFor(order, false, factor, cursed);
  const gilded = tableFor(order, true, factor, cursed);
  const ep = plain[layer - 1]![note - 1]!;
  const eg = gilded[layer - 1]![note - 1]!;
  if (seen === null) return bestOf(eg, slot).sub(bestOf(ep, slot));
  const valuePlain = contentValue(plain, layer, seen, 1, slot.scale);
  const valueGilded = contentValue(gilded, layer, seen, factor, slot.scale);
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
  /** Le joueur secoue quand le gain dépasse le temps du geste (politique `optimale+` seulement). */
  readonly useShake?: boolean;
}

/**
 * Fenêtre de réserve (progression-15-min §R3.3) : du déblocage de la prochaine Grande (ou de son achat) à la 1re lecture
 * de sa couche 1 sur le socle. `enabled` est faux si la Grande ne s'achète jamais (article exclu, aucun achat).
 */
export function grandeReserve(game: Game, grandesRead: number, enabled: boolean): boolean {
  if (!enabled) return false;
  if (game.grande.bought > grandesRead) return true;
  const offer = grandeOffer(game);
  return offer.unlocked && game.money.gte(offer.price.mul(SIM_PROGRESS.grandeReserveShare));
}

/**
 * Faut-il secouer cette poupée (nœud R3) ? Le gain de savoir si elle est vide atteint le temps du geste
 * (`SIM_PROGRESS.shakeGainThreshold`, fiche arbre-de-competences.md §4.1), et elle n'a pas été regardée à la loupe.
 */
export function wantsShake(game: Game, slot: Slot, ctx: ToolContext): boolean {
  if (ctx.useShake !== true || !canShake(game) || game.peekedKey !== null) return false;
  // Objectif de R4 (vendre 3 poupées que la secousse disait vides) : tant qu'il n'est pas rempli, on secoue toute poupée possible.
  const ear = nodeById(EAR_ID);
  if (ear !== undefined && nodeState(game, ear) === 'objective') return true;
  const { layer, note } = slot.doll;
  const table = currentTable(game, slot);
  // Avec « Oreille fine » (R4) le geste apprend quatre choses au lieu de deux : son gain est celui de la table à quatre bruits.
  const gain = owns(game, EAR_ID)
    ? shakeGainEar(table, layer, note, game.painted ? paintFactorOf(game) : 1)
    : shakeGain(table[layer - 1]![note - 1]!, layer);
  return gain.gte(SIM_PROGRESS.shakeGainThreshold);
}

/**
 * Faut-il regarder à la loupe une poupée que la secousse (R4) vient de dire « cliquetis » ou « toc » ? Le gain de la charge n'est
 * plus que celui de choisir entre le prix et ce qu'il y a vraiment (`peekGainAfterShake`), même seuil que pour une charge ordinaire.
 */
export function wantsPeekAfterShake(game: Game, slot: Slot, result: ShakeResult): boolean {
  if (!canPeekNow(game) || result === 'sound' || result === 'silence' || result === 'trap') {
    return false;
  }
  const { layer, note } = slot.doll;
  const factor = game.painted ? paintFactorOf(game) : 1;
  const gain = peekGainAfterShake(currentTable(game, slot), layer, note, result, factor);
  const full = game.loupe.charges >= loupeMax(game);
  return full ? gain.gt(0) : gain.gte(PEEK_THRESHOLD);
}

/** La loupe est achetée, a une charge et la poupée visée n'a pas été regardée (le jeu refuse sinon). */
function canPeekNow(game: Game): boolean {
  return owns(game, LOUPE_ID) && game.loupe.charges > 0 && game.peekedKey === null;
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
        tableFor(null, game.painted, paintFactorOf(game)),
        layer,
        note,
        game.painted ? paintFactorOf(game) : 1,
        slot.scale,
        slot.outerPrice !== undefined && layer === 1 ? slot.outerPrice : undefined,
      )
    : gainsFor(game.painted ? paintFactorOf(game) : 1, slot.curse !== undefined)[layer - 1]![
        note - 1
      ]!;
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
  const choice = new Uint8Array(Math.floor(total / TICKS_PER_SECOND) + 1);
  const choiceTicks = ticksFor(SIM_PROGRESS.ch1.windowMinutes * 60);
  const countedChains = new Set<string>();
  const shakeTicks = ticksFor(SHAKE.seconds);
  let shakes = 0;
  let kept = 0;
  let keptDelivered = 0;
  const secondSocleIds = new Set<number>();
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
  const vitrineSeries = new Uint8Array(total + 1);
  const loupeFullSeries = new Uint32Array(total + 1);
  const seenCurses = new Set<string>();
  const seenSuperbes = new Set<string>();
  const superbeSeen = [0, 0, 0, 0, 0];
  const deliverTicks: number[] = [];
  const paintTicks: number[] = [];
  const curseTicks: number[] = [];
  let lastDeliver = 0;
  let lastPaint = 0;
  let lastCurse = 0;
  const keptAt = new Map<number, number>();
  const keepWaits: number[] = [];
  let deliveryGain: Num = num(0);
  let tailoredGain: Num = num(0);
  const checkpoints: { minute: number; money: number; saving: boolean; rate: number }[] = [];
  const checkpointAt = new Map(
    SIM_PROGRESS.checkpointMinutes.map((m) => [ticksFor(m * 60), m] as const),
  );
  let forkTick: number | null = null;
  let probeOrder: 'none' | 'order' | 'golden' | null = null;
  let frozen = false;
  let postShakePeek = false;

  /** Grandes lues sur le socle, par numéro d'index (-n) ; `active` = celle qui est sur le socle. */
  const tracks = new Map<number, GrandeTrack>();
  let active: GrandeTrack | null = null;
  /** Σ (net espéré − net réel) des Grandes finies, en Decimal ; `adjustNumber` = même valeur pour la série par tick. */
  let adjust: Num = num(0);
  let adjustNumber = 0;
  const reserveOn = !exclude.has(GRANDE_ID) && options.noBuy !== true;

  let lastKey = '';
  let decided = true;
  let looked = false;
  let extra = 0;

  /** Prix du moins cher des nœuds pas encore possédés (borne basse : inutile de chercher à acheter avec moins). */
  const closed = (node: TreeNode): boolean =>
    node.exclusiveWith !== undefined && owns(game, node.exclusiveWith);
  const cheapestLeft = (): Num => {
    let min = Infinity;
    for (const node of TREE) {
      if (!owns(game, node.id) && !exclude.has(node.id) && !closed(node)) {
        min = Math.min(min, node.price);
      }
    }
    return num(min);
  };
  /**
   * Carrefours (Ch2) : sans choix forcé (l'autre version dans `exclude`), les graines paires prennent la 1re version (C3a, A5a)
   * et les graines impaires la 2e (C3b, A5b).
   */
  const picksSide = (node: TreeNode): boolean => {
    if (node.exclusiveWith === undefined || exclude.has(node.exclusiveWith)) return true;
    const [first, second] = [node.id, node.exclusiveWith].sort();
    return node.id === (options.seed % 2 === 0 ? first : second);
  };
  let cheapest = cheapestLeft();

  /**
   * Achète le nœud choisi par la politique d'achat parmi les nœuds achetables (parents et objectif en règle, pas exclus)
   * dès qu'on peut le payer ; sinon on attend de l'avoir (le joueur qui économise). Puis la Grande offerte dès qu'elle est
   * débloquée et payable (tous les profils).
   */
  const buyAll = (): void => {
    if (options.noBuy === true || frozen) return;
    if (game.money.lt(cheapest)) return;
    for (;;) {
      const candidates = offeredNodes(game).filter(
        (node) => !exclude.has(node.id) && nodeState(game, node) !== 'objective' && picksSide(node),
      );
      const node = pickNode(candidates, options.buyPolicy);
      if (node === null || !game.money.gte(node.price)) break;
      if (options.fork?.id === node.id) {
        // Partie dédoublée : c'est ici que les deux parties se séparent, puis plus aucun achat.
        forkTick = game.tick;
        frozen = true;
        if (options.fork.buy && buyNode(game, node.id)) {
          spent = spent.add(node.price);
          spentNumber = spent.toNumber();
          buys.push({ id: node.id, tick: game.tick, dolls: game.dollsPlaced });
        }
        return;
      }
      if (!buyNode(game, node.id)) return;
      // Le prix de la 1re Grande (nœud A3) est une mise, comme les suivantes (voir ci-dessous).
      spent = spent.add(node.price);
      spentNumber = spent.toNumber();
      buys.push({ id: node.id, tick: game.tick, dolls: game.dollsPlaced });
      cheapest = cheapestLeft();
    }
    // Filtre peu coûteux avant le calcul de l'offre : aucune Grande ne coûte moins que la première.
    if (
      !exclude.has(GRANDE_ID) &&
      owns(game, GRANDE_ID) &&
      game.money.gte(GRANDE.firstPrice) &&
      canBuyGrande(game)
    ) {
      // Le prix de la Grande est une mise : il entre dans `spent` à l'achat (les pièces gagnées ne bougent pas) et en sort à
      // la fin de sa chaîne, qui rapporte alors son résultat net (une Grande en cours à la fin compte pour zéro).
      const price = grandeOffer(game).price;
      if (buyGrande(game)) {
        spent = spent.add(price);
        spentNumber = spent.toNumber();
        buys.push({ id: 'grande', tick: game.tick, dolls: game.dollsPlaced });
      }
    }
  };

  /** Note le tick où chaque nœud devient proposé (ses parents sont possédés), au moment où il change. */
  let unlockSignature = '';
  const trackUnlocks = (): void => {
    const signature = `${game.purchased.length}`;
    if (signature === unlockSignature) return;
    unlockSignature = signature;
    for (const node of TREE) {
      if (unlocks[node.id] === undefined && (owns(game, node.id) || isOffered(game, node))) {
        unlocks[node.id] = game.tick;
      }
    }
  };
  trackUnlocks();

  /**
   * Relevé de Ch1 au tick `t` : les nœuds proposés dont l'objectif est rempli et dont le prix tient dans l'argent en banque
   * plus `windowMinutes` minutes de revenu (le revenu des `windowMinutes` dernières minutes), dans au moins `minBranches`
   * branches ; sans objet s'il reste moins de `minNodes` nœuds à posséder.
   */
  const choiceSample = (t: number): number => {
    const left = TREE.filter(
      (node) => !owns(game, node.id) && !exclude.has(node.id) && !closed(node),
    );
    if (left.length < SIM_PROGRESS.ch1.minNodes) return 2;
    const from = Math.max(0, t - choiceTicks);
    const rate = (earned[t]! - earned[from]!) / Math.max(1, t - from);
    const reach = game.money.toNumber() + rate * choiceTicks;
    const reachable = offeredNodes(game).filter(
      (node) =>
        !exclude.has(node.id) && nodeState(game, node) !== 'objective' && node.price <= reach,
    );
    const branches = new Set(reachable.map((node) => node.branch));
    return reachable.length >= SIM_PROGRESS.ch1.minNodes &&
      branches.size >= SIM_PROGRESS.ch1.minBranches
      ? 1
      : 0;
  };

  for (let t = 1; t <= total; t++) {
    const wasPainted = game.painted;
    const before = game.phase;
    const closedBefore = closedAhead(game);
    const before2 = game.phase2;
    step(game);
    if (options.probe !== undefined && game.tick === options.probe.tick) {
      const active = game.orders.active?.order;
      probeOrder = active === undefined ? 'none' : active.painted ? 'golden' : 'order';
      applyMalus(game, options.probe.kind);
    }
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
    for (const [was, now] of [
      [before, game.phase],
      [before2, game.phase2],
    ] as const) {
      if (was.kind === 'selling' && now !== was && was.delivery !== null) {
        deliveryGain = deliveryGain.add(was.gain);
        if (was.delivery.tailored === true) tailoredGain = tailoredGain.add(was.gain);
      }
    }
    // Collectionneur (C4) : il demande une Superbe ; on la cède si 3 × son prix dépasse ce que vaut la garder jusqu'au recul.
    const offer = game.collector.offer;
    if (offer !== null && canCede(game) && wantsCede(offer.layer, game.tick)) cede(game);
    // Vitrine (V1) : toute Superbe dont la case est vide est rangée, avant de la vendre, de la livrer ou de l'ouvrir.
    if (owns(game, VITRINE_ID)) storeSuperbes(game);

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
    loupeFullSeries[t] = loupeFullTicks;
    vitrineSeries[t] = game.events.vitrine;
    for (; lastDeliver < game.events.deliver; lastDeliver++) deliverTicks.push(t);
    for (; lastPaint < game.events.paint; lastPaint++) paintTicks.push(t);
    for (; lastCurse < game.cursesOpened; lastCurse++) curseTicks.push(t);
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
    // Poupée gardée qui remplit la commande : la touche C la livre si c'est au moins ce qu'elle rapporterait en continuant.
    if (options.keep === true && handFree(game)) {
      const best = bestDelivery(game);
      if (
        best !== null &&
        best.kept &&
        best.gain.gte(continueValue(best.placed.slot, null)) &&
        deliver(game) === 'executed'
      ) {
        keptDelivered++;
        keepWaits.push(game.tick - (keptAt.get(best.placed.id) ?? game.tick));
        if (looked && !decided) extra += toolTicks;
      }
    }
    for (const p of game.table) if (atSocle2(p)) secondSocleIds.add(p.id);
    const slot = readableSlot(game);
    if (slot !== null) {
      const key = slotKey(slot);
      if (key !== lastKey) {
        lastKey = key;
        decided = pressTicks > 0; // le marteleur ne décide jamais lui-même
        looked = false;
        postShakePeek = false;
        extra = 0;
        if (slot.curse?.outer === true && !seenCurses.has(key)) seenCurses.add(key);
        if (slot.doll.note === SUPERBE_NOTE && !isGrande(slot) && !seenSuperbes.has(key)) {
          seenSuperbes.add(key);
          superbeSeen[slot.doll.layer - 1]!++;
        }
        if (readRng !== null) {
          decisionTicks = Math.max(
            readLow + Math.floor(readRng.next() * (readHigh - readLow + 1)),
            readTicks,
          );
          readDraws.push(decisionTicks);
        }
        if (slot.doll.layer === 1 && !countedChains.has(key)) {
          countedChains.add(key);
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
            useShake: options.policy === 'optimale+',
          };
          let peeked = false;
          // Avec « Oreille fine » (R4) on secoue d'abord, puis on regarde seulement si le bruit laisse un doute (voir plus bas).
          const shakeWanted = wantsShake(game, slot, ctx);
          if (!(owns(game, EAR_ID) && shakeWanted) && wantsPeek(game, slot, ctx) && peek(game)) {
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
          // Secouer (nœud R3) : le geste prend du temps, sauf si une autre main s'anime déjà (Deux mains).
          if (shakeWanted && shake(game)) {
            if (activePhases(game).length === 0) extra += shakeTicks;
            shakes++;
            postShakePeek = owns(game, EAR_ID);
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
        const readable = targetPlaced(game)!;
        // « Oreille fine » : la secousse a dit cliquetis ou toc ; la loupe ne sert plus qu'à choisir entre le prix et ce contenu.
        const heard = shakeResult(game);
        if (postShakePeek && heard !== null && !isShaking(game, readable)) {
          postShakePeek = false;
          if (wantsPeekAfterShake(game, slot, heard) && peek(game)) {
            extra += toolTicks;
            peeks++;
          }
        }
        // Un geste de secousse en cours finit avant la décision ; le temps est gratuit si une main s'anime déjà (Deux mains).
        if (age >= decisionTicks + extra && !isShaking(game, readable) && !postShakePeek) {
          const seen = peekedContent(game);
          const action = decide(game, options.policy, slot, seen, shakeResult(game));
          // Garder (nœud M1) : la poupée reste au coin pour une commande à venir (la touche R, aucun déplacement).
          if (wantsObjectiveKeep(game, slot, readable.emerging) && keep(game)) {
            // Objectif de V1 : la 1re Superbe vue se garde au coin, elle sera rangée dès que la vitrine est achetée.
            decided = true;
            kept++;
          } else if (
            options.keep === true &&
            readable.emerging === false &&
            wantsKeep(game, slot, action, seen) &&
            keep(game)
          ) {
            decided = true;
            kept++;
            keptAt.set(readable.id, game.tick);
          } else if (act(game, action) !== 'busy') {
            // Deux mains : la poupée du socle ou du 2e socle s'ouvre là où elle est, sans rien déplacer. Les deux mains prises :
            // on réessaie au tick suivant, sans compter deux fois la décision.
            decided = true;
            if (slot.outerPrice !== undefined && slot.doll.layer === 1) {
              if (action === 'sell') grandeSold++;
              else grandeOpened++;
            }
            if (slot.doll.content.kind === 'trap' && action === 'sell' && seen !== null)
              trapsAvoided++;
          }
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
    if (t % TICKS_PER_SECOND === 0) choice[t / TICKS_PER_SECOND] = choiceSample(t);
    const minute = checkpointAt.get(t);
    if (minute !== undefined) {
      // P8' : tant qu'il reste un nœud à acheter, un nœud visible coûte-t-il plus que la banque ?
      const left = TREE.filter(
        (node) => !owns(game, node.id) && !exclude.has(node.id) && !closed(node),
      );
      if (left.length > 0) {
        const from = Math.max(0, t - ticksFor(SIM_PROGRESS.rateWindowMinutes * 60));
        const visible = left.filter((node) => nodeVisibility(game, node) === 'full');
        checkpoints.push({
          minute,
          money: game.money.toNumber(),
          saving: visible.some((node) => game.money.lt(node.price)),
          rate: ((earned[t]! - earned[from]!) / (t - from)) * TICKS_PER_SECOND * 60,
        });
      }
    }
  }

  return {
    ticks: total,
    buys,
    unlocks,
    choice,
    shakes,
    secondSocle: secondSocleIds.size,
    kept,
    keptDelivered,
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
    forkTick,
    probeOrder,
    vitrineSeries,
    vitrineFinal: [...game.vitrine],
    copeaux: copeaux(game),
    earnedWorld: game.earnedThisWorld.toNumber(),
    loupeFullSeries,
    cursesSeen: seenCurses.size,
    cursesOpened: game.cursesOpened,
    offers: game.collector.count,
    ceded: game.collector.ceded,
    deliverTicks,
    paintTicks,
    curseTicks,
    superbeSeen,
    keepWaits,
    deliveryGain,
    tailoredGain,
    checkpoints,
  };
}

/**
 * Le collectionneur (C4) demande une Superbe de la couche `layer` à ce tick : on la cède si `(mult − 1) × prix` (elle sera
 * remplacée : on revend la remplaçante en moins) dépasse la valeur de la garder pour le recul, `K_c × e^(−r × τ)` (fiche
 * etape-09.md §1.6 et V1'a ; `τ` = minutes restantes jusqu'au recul supposé).
 */
export function wantsCede(layer: number, tick: number): boolean {
  const tau = Math.max(0, SIM_PROGRESS.reculMinute - tick / (TICKS_PER_SECOND * 60));
  return cedeRule(layer, tau, SIM_PROGRESS.superbeRates[layer - 1]!);
}

/** La règle de cession, pour une couche, des minutes restantes `tau` et un taux r (Superbes vues par minute). */
export function cedeRule(layer: number, tau: number, rate: number): boolean {
  const gain = salePrice(layer, SUPERBE_NOTE).mul(COLLECTOR.mult - 1);
  return gain.toNumber() >= SIM_PROGRESS.copeauCoinValue * Math.exp(-rate * tau);
}

/**
 * Objectif de V1 : tant que la vitrine est proposée et que son objectif (garder une Superbe) n'est pas rempli, la 1re Superbe
 * vue se garde au coin quand il y en a un libre.
 */
export function wantsObjectiveKeep(game: Game, slot: Slot, emerging: boolean): boolean {
  if (emerging || isGrande(slot) || slot.doll.note !== SUPERBE_NOTE || !canKeep(game)) return false;
  const node = nodeById(VITRINE_ID);
  return node !== undefined && nodeState(game, node) === 'objective' && game.events.keepSuperbe < 1;
}

/** Objectif de A4 : la Grande se joue ouverte tant que les poupées maudites sont proposées et que l'objectif (ouvrir une Grande) n'est pas rempli. */
export function wantsObjectiveOpen(game: Game): boolean {
  const node = nodeById(CURSE_ID);
  return (
    node !== undefined && nodeState(game, node) === 'objective' && game.events.grandeOpened < 1
  );
}

/** Range (touche E) toute Superbe posée dont la case est vide : celle de l'établi, celles gardées au coin. */
export function storeSuperbes(game: Game): void {
  if (game.grab !== null) return;
  const wait = ticksFor(INPUT.minReadSeconds);
  for (const p of [...game.table]) {
    if (p.emerging || p.slot.doll.note !== SUPERBE_NOTE || isGrande(p.slot)) continue;
    if (game.vitrine[p.slot.doll.layer - 1] === true || game.tick - p.readTick < wait) continue;
    if (isShaking(game, p)) continue;
    const was = game.selected;
    select(game, p.id);
    if (!store(game)) game.selected = was;
  }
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
