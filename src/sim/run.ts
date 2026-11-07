// Joue une stratégie avec le même core que le jeu (tapis, file, animations comptées en ticks).
import { act, createGame, slotPrice, step, ticksFor } from '../core/game.ts';
import { DELIVERY, MAX_LAYER } from '../data/balance.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { num, type Num } from '../core/numbers.ts';
import type { Phase } from '../core/game.ts';
import type { Strategy } from './strategies.ts';

export interface RunOptions {
  readonly seed: number;
  /** Nombre de poupées livrées (chaînes terminées) à jouer. */
  readonly dolls: number;
  /** Temps de décision du joueur par choix (s). */
  readonly decisionSeconds: number;
}

export interface RunReport {
  readonly dolls: number;
  /** Argent final de la partie. */
  readonly money: Num;
  /** Somme des gains de chaque chaîne, comptée par le simulateur (doit égaler `money`). */
  readonly chainTotal: Num;
  readonly ticks: number;
  /** Moyenne et écart type du gain par poupée livrée. */
  readonly mean: number;
  readonly std: number;
  /** Poupées dont la chaîne ne rapporte rien. */
  readonly zero: number;
  /** Trésors du cœur trouvés. */
  readonly treasures: number;
  /** Nombre de poupées qui atteignent chaque couche (position 0 = couche 1). */
  readonly reach: readonly number[];
  readonly fullTicks: number;
  readonly waitTicks: number;
}

export function runStrategy(strategy: Strategy, options: RunOptions): RunReport {
  const game = createGame(options.seed);
  const decisionTicks = ticksFor(options.decisionSeconds);
  const reach = new Array<number>(MAX_LAYER).fill(0);
  let chains = 0;
  let chainTotal = num(0);
  let sum = 0;
  let sumSquares = 0;
  let zero = 0;
  let treasures = 0;
  let fullTicks = 0;
  let waitTicks = 0;
  let waited = 0;
  let lastChoice: Phase | null = null;

  const endChain = (gain: Num): void => {
    chains++;
    chainTotal = chainTotal.add(gain);
    const g = gain.toNumber();
    sum += g;
    sumSquares += g * g;
    if (g === 0) zero++;
  };

  // On joue jusqu'à `dolls` chaînes terminées, puis jusqu'à ce que le dernier gain soit crédité.
  while (chains < options.dolls || (game.phase.kind !== 'arriving' && game.phase.kind !== 'idle')) {
    step(game);
    if (game.queue.length >= DELIVERY.queueSize) fullTicks++;
    if (game.phase.kind === 'idle') waitTicks++;
    const phase = game.phase;
    if (chains >= options.dolls || phase.kind !== 'choice') continue;
    if (phase !== lastChoice) {
      lastChoice = phase;
      waited = 0;
      reach[phase.slot.doll.layer - 1]!++;
    }
    waited++;
    if (waited < decisionTicks) continue;
    const slot = phase.slot;
    const action = strategy.decide(slot.doll);
    act(game, action);
    if (action === 'sell') endChain(slotPrice(slot));
    else if (slot.doll.content.kind === 'coins') endChain(slot.doll.content.amount);
    else if (slot.doll.content.kind === 'treasure') {
      treasures++;
      endChain(slot.doll.content.amount);
    } else if (slot.doll.content.kind === 'empty') endChain(num(0));
  }

  const mean = sum / options.dolls;
  return {
    dolls: options.dolls,
    money: game.money,
    chainTotal,
    ticks: game.tick,
    mean,
    std: Math.sqrt(Math.max(0, sumSquares / options.dolls - mean * mean)),
    zero,
    treasures,
    reach,
    fullTicks,
    waitTicks,
  };
}

/** Pièces par minute de jeu. */
export function perMinute(report: RunReport): number {
  const minutes = report.ticks / TICKS_PER_SECOND / 60;
  return report.money.toNumber() / minutes;
}

/** Secondes par poupée livrée. */
export function secondsPerDoll(report: RunReport): number {
  return report.ticks / TICKS_PER_SECOND / report.dolls;
}
