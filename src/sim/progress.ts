// Mode progression du simulateur (fiche docs/mecaniques/progression-15-min.md §6) : un joueur simulé joue 15 minutes
// avec le même core que le jeu (tapis, file, animations, boutique, loupe, commandes, peinture), selon un profil et une politique.
// N'importe jamais render/ ni ui/.
import {
  act,
  buy,
  canAfford,
  canPaint,
  createGame,
  forgone,
  isRushable,
  loupeMax,
  owns,
  paint,
  paintMax,
  peek,
  peekedContent,
  readableSlot,
  slotKey,
  step,
  ticksFor,
  visibleShop,
  type Game,
} from '../core/game.ts';
import { num } from '../core/numbers.ts';
import { createRng, deriveSeed } from '../core/rng.ts';
import {
  DELIVERY,
  LOUPE,
  NOTES,
  PAINT,
  PLAYER_PROFILES,
  SIM_PROGRESS,
  type PlayerProfile,
} from '../data/balance.ts';
import { INPUT } from '../data/feel.ts';
import { LOUPE_ID, PAINT_ID } from '../data/shop.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import type { Action } from '../core/game.ts';
import {
  bestValue,
  contentValue,
  optimalTable,
  peekGainTable,
  tableFor,
  type OptimalEntry,
} from './strategies.ts';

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
  /** Option de mesure : livraison immédiate si le socle et la file sont vides. */
  readonly instantWhenEmpty?: boolean;
  /** Articles possédés dès le départ (critère D1 : la peinture sans passer par la boutique). */
  readonly owned?: readonly string[];
  /** Aucun achat en boutique (critère D1). */
  readonly noBuy?: boolean;
  readonly paintRule?: PaintRule;
}

export interface ProgressReport {
  readonly ticks: number;
  /** Achats : identifiant et tick. */
  readonly buys: readonly { readonly id: string; readonly tick: number }[];
  /** Tick où le premier piège a été ouvert (null si aucun). */
  readonly firstTrapTick: number | null;
  /** Pièces gagnées (argent + dépenses) après chaque tick ; l'indice 0 = début. */
  readonly earned: Float64Array;
  /** Nombre de ticks de socle vide jusqu'à chaque tick (somme cumulée). */
  readonly idle: Uint32Array;
  /** Plus longue attente continue du socle vide (ticks). */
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
  /** Trésors ouverts, amendes de piège réellement payées (nombre et total en pièces), ticks passés avec la file pleine. */
  readonly treasures: number;
  readonly finesPaid: number;
  readonly finesTotal: number;
  readonly queueFullTicks: number;
  /** « Renoncé » cumulé : somme des prix de vente renoncés (`forgone`) à la fin des ouvertures, et leur nombre. */
  readonly forgoneTotal: number;
  readonly forgoneCount: number;
  /** Peinture : pots utilisés, ticks passés avec le pot plein, chaînes peintes, gain de leurs chaînes, issues. */
  readonly paintUses: number;
  readonly paintFullTicks: number;
  readonly paintedGain: number;
  readonly paintedOutcomes: Readonly<Record<string, number>>;
  /** Commandes remplies / parties (total, par identifiant), dont dorées remplies. */
  readonly ordersFilled: number;
  readonly ordersLeft: number;
  readonly ordersById: Readonly<Record<string, { filled: number; left: number }>>;
}

/** Pièces gagnées entre deux ticks. */
export function earnedBetween(r: ProgressReport, from: number, to: number): number {
  return r.earned[Math.min(to, r.ticks)]! - r.earned[Math.min(from, r.ticks)]!;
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

/** La table de la chaîne en cours : peinte ou non, avec la commande active si elle peut être remplie. */
function currentTable(game: Game): OptimalEntry[][] {
  return tableFor(game.orders.active?.order ?? null, game.painted);
}

function decide(
  game: Game,
  policy: Policy,
  layer: number,
  note: number,
  seen: ReturnType<typeof peekedContent>,
): Action {
  if (policy === 'ouvrir') return 'open';
  const table = currentTable(game);
  const entry = table[layer - 1]![note - 1]!;
  if (seen !== null) {
    // Contenu connu : ouvrir seulement si sa valeur dépasse ce que rapporte la vente (livraison comprise).
    const factor = game.painted ? PAINT.factor : 1;
    return contentValue(table, layer, seen, factor).gt(entry.sellValue) ? 'open' : 'sell';
  }
  if (policy === 'belles+' && !game.painted) {
    // Livre une commande quand c'est au moins aussi bon qu'ouvrir ; sinon vend les belles, ouvre le reste.
    if (entry.deliver && entry.sellValue.gte(entry.openValue)) return 'sell';
    return note >= BELLES_NOTE ? 'sell' : 'open';
  }
  return entry.open ? 'open' : 'sell';
}

/**
 * Gain de peindre cette poupée maintenant (fiche peinture-doree.md §4) : valeur de la chaîne peinte moins valeur de la
 * chaîne non peinte, avec la commande active des deux côtés et, si la poupée a été regardée, son contenu connu.
 */
function paintGain(
  game: Game,
  layer: number,
  note: number,
  seen: ReturnType<typeof peekedContent>,
) {
  const order = game.orders.active?.order ?? null;
  const plain = tableFor(order, false);
  const gilded = tableFor(order, true);
  const ep = plain[layer - 1]![note - 1]!;
  const eg = gilded[layer - 1]![note - 1]!;
  if (seen === null) return bestValue(eg).sub(bestValue(ep));
  const valuePlain = contentValue(plain, layer, seen);
  const valueGilded = contentValue(gilded, layer, seen, PAINT.factor);
  const a = ep.sellValue.gt(valuePlain) ? ep.sellValue : valuePlain;
  const b = eg.sellValue.gt(valueGilded) ? eg.sellValue : valueGilded;
  return b.sub(a);
}

export function runProgress(options: ProgressOptions): ProgressReport {
  const profile: PlayerProfile = PLAYER_PROFILES[options.profile];
  const total = ticksFor((options.minutes ?? SIM_PROGRESS.minutes) * 60);
  const game: Game = createGame(options.seed, {
    instantWhenEmpty: options.instantWhenEmpty,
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
  const idle = new Uint32Array(total + 1);
  const buys: { id: string; tick: number }[] = [];
  let spent = 0;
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
  let finesTotal = 0;
  let queueFullTicks = 0;
  let forgoneTotal = 0;
  let forgoneCount = 0;
  let trapCounted: Game['phase'] | null = null;
  let paintFullTicks = 0;
  let paintedGain = 0;
  let paintStartEarned = 0;
  let fullDolls = 0;
  const paintedOutcomes: Record<string, number> = {};

  let lastKey = '';
  let decided = true;
  let looked = false;
  let extra = 0;

  /** Achète le premier article achetable parmi les visibles (hors exclus), tant qu'il y en a. */
  const buyAll = (): void => {
    if (options.noBuy === true) return;
    for (;;) {
      const shown = visibleShop(game);
      const position = shown.findIndex((item) => !exclude.has(item.id) && canAfford(game, item));
      if (position < 0) return;
      const item = shown[position]!;
      if (!buy(game, position)) return;
      spent += item.price;
      buys.push({ id: item.id, tick: game.tick });
    }
  };

  /** Faut-il regarder cette poupée ? Gain de la charge au-dessus du seuil (0 si la loupe est pleine, sinon celui de la fiche). */
  const wantsPeek = (layer: number, note: number): boolean => {
    if (!useTools || !owns(game, LOUPE_ID) || game.loupe.charges <= 0) return false;
    if (layer > LOUPE.lastPeekLayer) return false;
    const gain = (game.painted ? GAINS_PAINTED : GAINS)[layer - 1]![note - 1]!;
    const full = game.loupe.charges >= loupeMax(game);
    return full ? gain.gt(0) : gain.gte(PEEK_THRESHOLD);
  };

  /** Faut-il peindre cette poupée ? Le gain de peindre atteint le seuil (fiche peinture-doree.md §5). */
  const wantsPaint = (layer: number, note: number): boolean => {
    if (!useTools || !canPaint(game)) return false;
    const gain = paintGain(game, layer, note, peekedContent(game));
    if (paintRule === 'coeur') return layer === 5 && gain.gte(SIM_PROGRESS.paintHeartThreshold);
    if (paintRule === 'c4') return layer === 4 && gain.gte(SIM_PROGRESS.paintGainThreshold);
    const golden = game.orders.active?.order.painted === true;
    const threshold = golden
      ? SIM_PROGRESS.paintGainThresholdGolden
      : fullDolls >= SIM_PROGRESS.paintFullDolls
        ? SIM_PROGRESS.paintGainThresholdFull
        : SIM_PROGRESS.paintGainThreshold;
    return gain.gte(threshold);
  };

  for (let t = 1; t <= total; t++) {
    const wasPainted = game.painted;
    const before = game.phase;
    step(game);
    buyAll();

    if (before.kind === 'opening' && before.slot.doll.content.kind !== 'doll') {
      // Amende payée (une fois par piège, dès la révélation) ; fin de l'ouverture : trésor, « renoncé ».
      if (before.loss !== undefined && trapCounted !== before) {
        trapCounted = before;
        trapsOpened++;
        if (before.loss.gt(0)) {
          finesPaid++;
          finesTotal += before.loss.toNumber();
        }
      }
      if (game.phase !== before) {
        if (before.slot.doll.content.kind === 'treasure') treasures++;
        const renounced = forgone(before);
        if (renounced !== null) {
          forgoneCount++;
          forgoneTotal += renounced.toNumber();
        }
      }
    }
    if (game.queue.length >= DELIVERY.queueSize) queueFullTicks++;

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
      paintedGain += game.money.toNumber() + spent - paintStartEarned;
    }

    if (game.phase.kind === 'idle') {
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
      const age = game.tick - game.readTick;
      if (!decided) {
        // Outils : dès que la poupée est lisible depuis le délai minimal ; lire le résultat prend du temps.
        if (!looked && age >= readTicks) {
          looked = true;
          if (wantsPeek(slot.doll.layer, slot.doll.note) && peek(game)) {
            extra += toolTicks;
            peeks++;
          }
          if (wantsPaint(slot.doll.layer, slot.doll.note) && paint(game)) {
            extra += toolTicks;
            paintStartEarned = game.money.toNumber() + spent;
          }
        }
        if (age >= decisionTicks + extra) {
          decided = true;
          const seen = peekedContent(game);
          const action = decide(game, options.policy, slot.doll.layer, slot.doll.note, seen);
          if (slot.doll.content.kind === 'trap' && action === 'sell' && seen !== null)
            trapsAvoided++;
          act(game, action);
        }
      }
    }

    earned[t] = game.money.toNumber() + spent;
    idle[t] = idle[t - 1]! + (game.phase.kind === 'idle' ? 1 : 0);
  }

  return {
    ticks: total,
    buys,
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
    queueFullTicks,
    forgoneTotal,
    forgoneCount,
    paintUses: game.paint.uses,
    paintFullTicks,
    paintedGain,
    paintedOutcomes,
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
