// Sauvegarde versionnée avec migration (règle d'or 9). Pur : aucun accès au stockage (voir platform/saveStore.ts).
// Une sauvegarde est un instantané de la progression (argent, nœuds, compteurs). Les poupées en route (tapis, établi, mains)
// ne sont pas gardées : elles reviennent au chargement (la poupée tirée est la même, `drawDoll(graine, index)`), et la mise
// d'une Grande pas encore finie est rendue (rien n'est perdu, rien n'est gagné : le contenu est fixé par la graine).
import { SAVE_VERSION, LEGACY_GRANDE_NODE, LEGACY_SHOP } from '../data/save.ts';
import { TREE, nodeById, type ObjectiveEvent } from '../data/tree.ts';
import { drawDoll, grandePrice } from './doll.ts';
import { createGame, loupeMax, paintMax, type Game, type ReplayEntry } from './game.ts';
import { numFromString, numToString, num, type Num } from './numbers.ts';
import type { OrdersState } from './orders.ts';

/** Ce qu'une sauvegarde de la version courante contient. */
export interface SaveData {
  readonly seed: number;
  /** Argent, en chaîne (Decimal). */
  readonly money: string;
  /** Numéro de la prochaine poupée neuve à tirer (celles déjà parties du tapis sont dans `replay`). */
  readonly nextIndex: number;
  /** Poupées qui étaient en route (tapis, socle, feutre, mains) : elles reviennent ; `counted` = leur pose est déjà comptée. */
  readonly replay: readonly ReplayEntry[];
  /** Nœuds de l'arbre possédés, dans l'ordre d'achat. */
  readonly purchased: readonly string[];
  readonly events: Readonly<Record<ObjectiveEvent, number>>;
  readonly loupe: { readonly charges: number; readonly counter: number };
  readonly paint: { readonly pots: number; readonly counter: number; readonly uses: number };
  readonly orders: OrdersState;
  readonly dollsPlaced: number;
  readonly opens: number;
  readonly seenTrap: boolean;
  /** Grandes dont la chaîne est finie (`bought` = `finished` : une Grande en cours est rendue). */
  readonly grande: { readonly bought: number; readonly finished: number };
  readonly tick: number;
}

/** Enveloppe écrite sur disque : version, somme de contrôle de `data`, données. */
export interface SaveEnvelope {
  readonly version: number;
  readonly checksum: string;
  readonly data: unknown;
}

/** Somme de contrôle FNV-1a 32 bits (hexadécimal) : détecte un fichier tronqué ou modifié, pas une attaque. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Instantané de la progression de la partie. */
export function snapshot(game: Game): SaveData {
  // Poupées en route (une par numéro) : leur chaîne repart du début ; `counted` si leur pose a déjà fait avancer les compteurs.
  const inFlight = new Map<number, boolean>();
  const note = (index: number, counted: boolean): void => {
    if (index >= 0) inFlight.set(index, (inFlight.get(index) ?? false) || counted || index === 0);
  };
  for (const p of game.table) note(p.slot.index, true);
  for (const b of game.belt) note(b.slot.index, b.uncounted === true);
  let money: Num = game.money;
  let finishedGrandes = game.grande.finished;
  for (const phase of [game.phase, game.phase2]) {
    if (phase.kind === 'selling') {
      // Vente en cours : le gain est connu et la commande est déjà livrée, on termine la vente ici (elle n'est pas rejouée).
      money = money.add(phase.gain);
      if (phase.slot.index < 0) finishedGrandes++;
    } else if (phase.kind === 'opening') {
      note(phase.slot.index, true);
      // Piège : l'amende déjà retirée est rendue, la poupée sera rouverte.
      if (phase.loss !== undefined) money = money.add(phase.loss);
    }
  }
  // Grandes pas finies : leur mise est rendue.
  for (let n = finishedGrandes + 1; n <= game.grande.bought; n++) {
    money = money.add(grandePrice(n));
  }
  const replay = [...inFlight]
    .sort((a, b) => a[0] - b[0])
    .map(([index, counted]) => ({ index, counted }));
  return {
    seed: game.seed,
    money: numToString(money),
    nextIndex: game.nextIndex,
    replay,
    purchased: [...game.purchased],
    events: { ...game.events },
    loupe: { ...game.loupe },
    paint: { ...game.paint },
    orders: JSON.parse(JSON.stringify(game.orders)) as OrdersState,
    dollsPlaced: game.dollsPlaced,
    opens: game.opens,
    seenTrap: game.seenTrap,
    grande: { bought: finishedGrandes, finished: finishedGrandes },
    tick: game.tick,
  };
}

/** Recrée une partie depuis un instantané valide. */
export function restore(data: SaveData): Game {
  const game = createGame(data.seed);
  game.money = numFromString(data.money) ?? num(0);
  game.purchased = [...data.purchased];
  game.events = { ...data.events };
  game.loupe = { ...data.loupe };
  game.paint = { ...data.paint };
  game.orders = JSON.parse(JSON.stringify(data.orders)) as OrdersState;
  game.dollsPlaced = data.dollsPlaced;
  game.opens = data.opens;
  game.seenTrap = data.seenTrap;
  game.grande = { ...data.grande };
  game.tick = data.tick;
  // Les poupées qui étaient en route reviennent d'abord, la plus ancienne en tête du tapis ; leur pose déjà comptée ne l'est
  // pas une 2e fois. Ensuite viennent les poupées neuves.
  game.nextIndex = data.nextIndex;
  game.replay = data.replay.map((entry) => ({ ...entry }));
  const queued = game.replay.shift();
  const index = queued === undefined ? game.nextIndex++ : queued.index;
  game.belt[0] = {
    ...game.belt[0]!,
    slot: { index, doll: drawDoll(data.seed, index) },
    uncounted: queued?.counted === true,
  };
  // Les outils perdus par la migration ne laissent ni charges ni pots en trop.
  game.loupe.charges = Math.min(game.loupe.charges, loupeMax(game));
  game.paint.pots = Math.min(game.paint.pots, paintMax(game));
  return game;
}

/** Texte écrit sur disque pour la partie `game` (enveloppe de la version courante). */
export function encodeSave(game: Game): string {
  const data = snapshot(game);
  const envelope: SaveEnvelope = {
    version: SAVE_VERSION,
    checksum: checksum(JSON.stringify(data)),
    data,
  };
  return JSON.stringify(envelope);
}

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
/** Entier sûr ≥ 0 (numéros de poupées, compteurs). */
const isIndex = (x: unknown): x is number =>
  typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;

/** Carnet de commandes lisible : sans cela une commande à moitié écrite ferait tomber le jeu plus tard. */
function validOrders(o: unknown): o is OrdersState {
  if (!isRecord(o) || !isCount(o['gap']) || !isCount(o['count'])) return false;
  if (!isCount(o['filled']) || !isCount(o['left']) || !isRecord(o['stats'])) return false;
  for (const stat of Object.values(o['stats'])) {
    if (!isRecord(stat) || !isCount(stat['filled']) || !isCount(stat['left'])) return false;
  }
  const active = o['active'];
  if (active === null) return true;
  if (!isRecord(active) || !isCount(active['remaining']) || !isRecord(active['order']))
    return false;
  const order = active['order'];
  return (
    typeof order['id'] === 'string' &&
    isCount(order['layer']) &&
    isCount(order['minNote']) &&
    isCount(order['mult']) &&
    isCount(order['delay']) &&
    typeof order['painted'] === 'boolean'
  );
}

/** Valide les champs communs aux versions 1 et 2 ; null si quelque chose manque ou est faux. */
function readCommon(raw: unknown): {
  seed: number;
  money: string;
  nextIndex: number;
  purchased: string[];
  loupe: { charges: number; counter: number };
  paint: { pots: number; counter: number; uses: number };
  orders: OrdersState;
  dollsPlaced: number;
  opens: number;
  seenTrap: boolean;
  tick: number;
} | null {
  if (!isRecord(raw)) return null;
  const { seed, money, nextIndex, purchased, loupe, paint, orders, dollsPlaced, opens, seenTrap } =
    raw;
  if (typeof seed !== 'number' || !Number.isFinite(seed)) return null;
  const amount = typeof money === 'string' ? numFromString(money) : null;
  if (amount === null || !amount.isFinite() || amount.lt(0)) return null;
  if (!isIndex(nextIndex) || !isCount(dollsPlaced) || !isCount(opens)) return null;
  if (!Array.isArray(purchased) || !purchased.every((id) => typeof id === 'string')) return null;
  if (!isRecord(loupe) || !isCount(loupe['charges']) || !isCount(loupe['counter'])) return null;
  if (
    !isRecord(paint) ||
    !isCount(paint['pots']) ||
    !isCount(paint['counter']) ||
    !isCount(paint['uses'])
  ) {
    return null;
  }
  if (!validOrders(orders)) return null;
  if (typeof seenTrap !== 'boolean') return null;
  const tick = isCount(raw['tick']) ? raw['tick'] : 0;
  return {
    seed,
    money: money as string,
    nextIndex,
    purchased: purchased as string[],
    loupe: { charges: loupe['charges'], counter: loupe['counter'] },
    paint: { pots: paint['pots'], counter: paint['counter'], uses: paint['uses'] },
    orders: orders as unknown as OrdersState,
    dollsPlaced,
    opens,
    seenTrap,
    tick,
  };
}

/** Version 2 (arbre) : valide les données ; null si elles sont fausses. */
function readV2(raw: unknown): SaveData | null {
  const common = readCommon(raw);
  if (common === null || !isRecord(raw)) return null;
  const { events, grande } = raw;
  if (!isRecord(events) || !isCount(events['peek']) || !isCount(events['deliver'])) return null;
  if (!isRecord(grande) || !isIndex(grande['bought']) || !isIndex(grande['finished'])) return null;
  if (grande['finished'] > grande['bought']) return null;
  if (!common.purchased.every((id) => nodeById(id) !== undefined)) return null;
  const replay = raw['replay'];
  if (!Array.isArray(replay)) return null;
  const entries: ReplayEntry[] = [];
  for (const entry of replay) {
    if (!isRecord(entry) || !isIndex(entry['index']) || typeof entry['counted'] !== 'boolean') {
      return null;
    }
    // Les poupées à rejouer sont déjà parties du tapis : leur numéro est inférieur au prochain, sans doublon, dans l'ordre.
    const last = entries[entries.length - 1];
    if (
      entry['index'] >= common.nextIndex ||
      (last !== undefined && entry['index'] <= last.index)
    ) {
      return null;
    }
    entries.push({ index: entry['index'], counted: entry['counted'] });
  }
  return {
    ...common,
    replay: entries,
    events: { peek: events['peek'], deliver: events['deliver'] },
    grande: { bought: grande['bought'], finished: grande['finished'] },
  };
}

/**
 * Version 1 (boutique, étapes 1 à 7) vers la version 2 (arbre) : les articles qui ont un équivalent exact sont convertis
 * (`LEGACY_SHOP`), les autres remboursés au prix payé ; un nœud converti dont un parent manque reçoit ce parent gratuitement ;
 * la Grande déjà achetée devient le nœud A3 ; les commandes livrées comptent pour l'objectif de C2.
 */
export function migrateV1(raw: unknown): SaveData | null {
  const common = readCommon(raw);
  if (common === null || !isRecord(raw)) return null;
  const grande = raw['grande'];
  const bought = isRecord(grande) && isCount(grande['bought']) ? grande['bought'] : 0;
  const owned = new Set<string>();
  let refund: Num = num(0);
  const legacy = [...new Set(common.purchased)]; // un article en double ne compte qu'une fois
  const has = (legacyId: string): boolean => legacy.includes(legacyId);
  for (const legacyId of legacy) {
    // Object.hasOwn : « constructor » ou « toString » ne sont pas des articles (notation d'objet : propriétés héritées).
    if (!Object.hasOwn(LEGACY_SHOP, legacyId)) return null; // article inconnu : sauvegarde illisible
    const entry = LEGACY_SHOP[legacyId]!;
    if (entry.node !== undefined) {
      owned.add(entry.node);
    } else if (legacyId === 'loupe-grande' && has('loupe-recharge')) {
      // R2 réunit la recharge et la grande loupe : rien à rembourser.
    } else {
      refund = refund.add(entry.price);
    }
  }
  if (bought > 0) owned.add(LEGACY_GRANDE_NODE);
  // Les parents manquants sont donnés (un ordre d'achat plus libre qu'avant n'est pas puni).
  for (let changed = true; changed;) {
    changed = false;
    for (const node of TREE) {
      if (!owned.has(node.id)) continue;
      for (const parent of node.parents) {
        if (!owned.has(parent)) {
          owned.add(parent);
          changed = true;
        }
      }
    }
  }
  const orders = common.orders;
  return {
    ...common,
    replay: [],
    money: numToString((numFromString(common.money) ?? num(0)).add(refund)),
    purchased: TREE.filter((node) => owned.has(node.id)).map((node) => node.id),
    events: { peek: 0, deliver: isCount(orders.filled) ? orders.filled : 0 },
    grande: { bought, finished: bought },
  };
}

/** Données lues d'une enveloppe de cette version, migrées jusqu'à la version courante ; null si illisibles. */
export function migrate(version: number, data: unknown): SaveData | null {
  try {
    if (version === 1) return migrateV1(data);
    if (version === SAVE_VERSION) return readV2(data);
  } catch {
    return null; // données de forme inattendue : illisibles, jamais d'exception
  }
  return null; // version inconnue (plus récente que le jeu) : on ne devine pas
}

/**
 * Relit un texte de sauvegarde : null s'il est illisible, tronqué (somme de contrôle fausse) ou d'une version inconnue.
 * Les sauvegardes anciennes sont migrées en mémoire ; le fichier n'est réécrit qu'à la prochaine sauvegarde.
 */
export function decodeSave(text: string): Game | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!isRecord(parsed)) return null;
    const { version, checksum: sum, data } = parsed;
    if (typeof version !== 'number' || typeof sum !== 'string' || data === undefined) return null;
    if (checksum(JSON.stringify(data)) !== sum) return null;
    const migrated = migrate(version, data);
    return migrated === null ? null : restore(migrated);
  } catch {
    return null; // texte illisible ou données de forme inattendue : on ne plante jamais
  }
}
