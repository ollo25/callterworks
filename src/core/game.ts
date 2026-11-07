// État de la partie et règles : file, tapis, vendre / ouvrir, animations comptées en ticks.
// Pur : aucune dépendance au rendu. L'état est un objet simple (sérialisable), modifié par `step` et `act`.
import { DELIVERY } from '../data/balance.ts';
import { DURATIONS } from '../data/feel.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { drawDoll, salePrice, type Content, type Doll } from './doll.ts';
import { num, type Num } from './numbers.ts';

export type Action = 'sell' | 'open';

/** Une poupée livrée : son numéro de livraison et sa chaîne (la poupée de la couche courante). */
export interface Slot {
  readonly index: number;
  readonly doll: Doll;
}

/**
 * Ce que fait le socle. Un nouvel objet est créé à chaque changement de phase ; `elapsed` (ticks) avance
 * dans le même objet. Le rendu et l'interface lisent ces champs pour animer.
 */
export type Phase =
  | { kind: 'idle' }
  | { kind: 'arriving'; slot: Slot; elapsed: number; duration: number }
  | { kind: 'choice'; slot: Slot }
  | { kind: 'selling'; slot: Slot; gain: Num; elapsed: number; duration: number }
  | { kind: 'opening'; slot: Slot; elapsed: number; duration: number };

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
        : kind === 'empty'
          ? ticksFor(DURATIONS.emptyHold)
          : 0;
  return { shake, split, reveal, tail, total: shake + split + reveal + tail };
}

export function createGame(seed: number): Game {
  const first: Slot = { index: 0, doll: drawDoll(seed, 0) };
  const queue: Slot[] = [];
  for (let i = 1; i <= DELIVERY.startQueue; i++) queue.push({ index: i, doll: drawDoll(seed, i) });
  return {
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
  };
}

/** Prix de vente de la poupée posée. */
export function slotPrice(slot: Slot): Num {
  return salePrice(slot.doll.layer, slot.doll.note);
}

/**
 * Exécute une action du joueur. Renvoie false (sans aucun effet, rien n'est mémorisé) si le socle
 * n'est pas en phase de choix : animation en cours ou socle vide.
 */
export function act(game: Game, action: Action): boolean {
  const phase = game.phase;
  if (phase.kind !== 'choice') return false;
  const slot = phase.slot;
  if (action === 'sell') {
    game.phase = {
      kind: 'selling',
      slot,
      gain: slotPrice(slot),
      elapsed: 0,
      duration: ticksFor(DURATIONS.sell),
    };
  } else {
    game.phase = {
      kind: 'opening',
      slot,
      elapsed: 0,
      duration: openingTimeline(slot.doll.content.kind).total,
    };
  }
  return true;
}

function finishPhase(game: Game, phase: Exclude<Phase, { kind: 'idle' | 'choice' }>): void {
  switch (phase.kind) {
    case 'arriving':
      game.phase = { kind: 'choice', slot: phase.slot };
      return;
    case 'selling':
      game.money = game.money.add(phase.gain);
      game.phase = { kind: 'idle' };
      return;
    case 'opening': {
      const content = phase.slot.doll.content;
      if (content.kind === 'doll') {
        game.phase = { kind: 'choice', slot: { index: phase.slot.index, doll: content.doll } };
        return;
      }
      if (content.kind === 'coins' || content.kind === 'treasure') {
        game.money = game.money.add(content.amount);
      }
      game.phase = { kind: 'idle' };
      return;
    }
  }
}

function runBelt(game: Game): void {
  if (game.queue.length >= DELIVERY.queueSize) return; // file pleine : le tapis s'arrête
  game.beltTicks++;
  if (game.beltTicks >= ticksFor(DELIVERY.intervalSeconds)) {
    game.beltTicks = 0;
    game.queue.push({ index: game.nextIndex, doll: drawDoll(game.seed, game.nextIndex) });
    game.nextIndex++;
  }
}

/** Un tick de logique (1 / TICKS_PER_SECOND seconde). */
export function step(game: Game): void {
  game.tick++;
  const phase = game.phase;
  if (phase.kind !== 'idle' && phase.kind !== 'choice') {
    phase.elapsed++;
    if (phase.elapsed >= phase.duration) finishPhase(game, phase);
  }
  runBelt(game);
  if (game.phase.kind === 'idle') {
    const next = game.queue.shift();
    if (next !== undefined) {
      game.phase = {
        kind: 'arriving',
        slot: next,
        elapsed: 0,
        duration: ticksFor(DURATIONS.deliver),
      };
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
  const interval = ticksFor(DELIVERY.intervalSeconds);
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
