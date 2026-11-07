// Mode progression du simulateur (fiche docs/mecaniques/progression-15-min.md §6) : un joueur simulé joue 15 minutes
// avec le même core que le jeu (tapis, file, animations, boutique, loupe), selon un profil et une politique.
// N'importe jamais render/ ni ui/.
import {
  act,
  buy,
  canAfford,
  createGame,
  isRushable,
  loupeMax,
  owns,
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
import { LOUPE, NOTES, PLAYER_PROFILES, SIM_PROGRESS } from '../data/balance.ts';
import { INPUT } from '../data/feel.ts';
import { LOUPE_ID } from '../data/shop.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import type { Action } from '../core/game.ts';
import { contentValue, optimalTable, peekGainTable } from './strategies.ts';

export type ProfileName = keyof typeof PLAYER_PROFILES;

/** Politique de décision : table optimale ou « belles » (note ≥ 4), avec les mêmes politiques d'outil ; `ouvrir` = marteleur. */
export type Policy = 'optimale+' | 'belles+' | 'ouvrir';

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
/** Note (≥) à partir de laquelle `belles+` vend sans regarder. */
const BELLES_NOTE = NOTES.length - 1;

function decide(
  policy: Policy,
  layer: number,
  note: number,
  seen: ReturnType<typeof peekedContent>,
): Action {
  if (policy === 'ouvrir') return 'open';
  if (seen !== null) {
    // Contenu connu : ouvrir seulement si sa valeur dépasse le prix de vente.
    const price = TABLE[layer - 1]![note - 1]!.price;
    return contentValue(TABLE, layer, seen).gt(price) ? 'open' : 'sell';
  }
  if (policy === 'belles+') return note >= BELLES_NOTE ? 'sell' : 'open';
  return TABLE[layer - 1]![note - 1]!.open ? 'open' : 'sell';
}

export function runProgress(options: ProgressOptions): ProgressReport {
  const profile = PLAYER_PROFILES[options.profile];
  const total = ticksFor((options.minutes ?? SIM_PROGRESS.minutes) * 60);
  const game: Game = createGame(options.seed, { instantWhenEmpty: options.instantWhenEmpty });
  const exclude = new Set(options.exclude ?? []);
  const readTicks = ticksFor(INPUT.minReadSeconds);
  const decisionTicks = Math.max(ticksFor(profile.decisionSeconds), readTicks);
  const toolTicks = ticksFor(SIM_PROGRESS.toolReadSeconds);
  const useTools = options.policy !== 'ouvrir';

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

  let lastKey = '';
  let decided = true;
  let looked = false;
  let extra = 0;

  /** Achète le premier article achetable parmi les visibles (hors exclus), tant qu'il y en a. */
  const buyAll = (): void => {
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
    const gain = GAINS[layer - 1]![note - 1]!;
    const full = game.loupe.charges >= loupeMax(game);
    return full ? gain.gt(0) : gain.gte(PEEK_THRESHOLD);
  };

  for (let t = 1; t <= total; t++) {
    step(game);
    buyAll();

    if (game.phase.kind === 'idle') {
      idleRun++;
      longestIdle = Math.max(longestIdle, idleRun);
    } else idleRun = 0;
    if (owns(game, LOUPE_ID) && game.loupe.charges >= loupeMax(game)) loupeFullTicks++;
    if (firstTrapTick === null && game.seenTrap) firstTrapTick = game.tick;

    // Profil qui écourte : un tick après le début de chaque phase écourtable, par le même `act`.
    const phase = game.phase;
    if (
      profile.rushes &&
      (phase.kind === 'selling' || phase.kind === 'opening') &&
      !phase.rushed &&
      phase.elapsed >= 1 &&
      isRushable(phase)
    ) {
      act(game, 'sell');
    }

    const slot = readableSlot(game);
    if (slot !== null) {
      const key = slotKey(slot);
      if (key !== lastKey) {
        lastKey = key;
        decided = false;
        looked = false;
        extra = 0;
      }
      const age = game.tick - game.readTick;
      if (!decided) {
        // Regarder : dès que la poupée est lisible depuis le délai minimal ; lire le résultat prend du temps.
        if (!looked && age >= readTicks) {
          looked = true;
          if (wantsPeek(slot.doll.layer, slot.doll.note) && peek(game)) {
            extra = toolTicks;
            peeks++;
          }
        }
        if (age >= decisionTicks + extra) {
          decided = true;
          const seen = peekedContent(game);
          const action = decide(options.policy, slot.doll.layer, slot.doll.note, seen);
          if (slot.doll.content.kind === 'trap') {
            if (action === 'open') trapsOpened++;
            else if (seen !== null) trapsAvoided++;
          }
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
