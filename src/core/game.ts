// État de la partie et règles : file, tapis, vendre / ouvrir, animations comptées en ticks.
// Pur : aucune dépendance au rendu. L'état est un objet simple (sérialisable), modifié par `step` et `act`.
import { DELIVERY } from '../data/balance.ts';
import { DURATIONS, INPUT } from '../data/feel.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { drawDoll, salePrice, type Content, type Doll } from './doll.ts';
import { num, type Num } from './numbers.ts';

export type Action = 'sell' | 'open';

/**
 * Effet d'un appui : `executed` (le choix commence), `held` (retenu pendant la fenêtre de lecture, joué au début du
 * choix), `rushed` (le reste de la phase se joue plus vite), `ignored` (rien ne se passe, rien n'est mémorisé).
 */
export type ActResult = 'executed' | 'held' | 'rushed' | 'ignored';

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
  | { kind: 'selling'; slot: Slot; gain: Num; elapsed: number; duration: number; rushed: boolean }
  | { kind: 'opening'; slot: Slot; elapsed: number; duration: number; rushed: boolean };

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
    readTick: 0,
    pending: null,
  };
}

/** Prix de vente de la poupée posée. */
export function slotPrice(slot: Slot): Num {
  return salePrice(slot.doll.layer, slot.doll.note);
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
      return { index: phase.slot.index, doll: content.doll };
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
    game.phase = {
      kind: 'selling',
      slot,
      gain: slotPrice(slot),
      elapsed: 0,
      duration: ticksFor(DURATIONS.sell),
      rushed: false,
    };
  } else {
    game.phase = {
      kind: 'opening',
      slot,
      elapsed: 0,
      duration: openingTimeline(slot.doll.content.kind).total,
      rushed: false,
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

function finishPhase(game: Game, phase: Exclude<Phase, { kind: 'idle' | 'choice' }>): void {
  switch (phase.kind) {
    case 'arriving':
      startChoice(game, phase.slot);
      return;
    case 'selling':
      game.money = game.money.add(phase.gain);
      game.phase = { kind: 'idle' };
      return;
    case 'opening': {
      const content = phase.slot.doll.content;
      if (content.kind === 'doll') {
        startChoice(game, { index: phase.slot.index, doll: content.doll });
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
    const before = phase.elapsed;
    phase.elapsed += phaseRate(phase);
    // La poupée intérieure d'une ouverture devient lisible au début de la révélation.
    const reveal = revealStartTick();
    if (phase.kind === 'opening' && before < reveal && phase.elapsed >= reveal) {
      if (phase.slot.doll.content.kind === 'doll') game.readTick = game.tick;
    }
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
