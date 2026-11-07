import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { drawDoll, salePrice, type Doll } from '../src/core/doll.ts';
import {
  act,
  approachingDoll,
  createGame,
  openingTimeline,
  step,
  ticksFor,
  type Game,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { DELIVERY } from '../src/data/balance.ts';
import { DURATIONS } from '../src/data/feel.ts';

function run(game: Game, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game);
}

/** Première graine dont la poupée n°0 vérifie `ok`. */
function seedWhere(ok: (d: Doll) => boolean): number {
  for (let s = 1; s < 100000; s++) if (ok(drawDoll(s, 0))) return s;
  throw new Error('aucune graine trouvée');
}

/** Partie dont la première poupée est posée et prête (phase choice). */
function ready(seed: number): Game {
  const game = createGame(seed);
  run(game, ticksFor(DURATIONS.startDeliver));
  expect(game.phase.kind).toBe('choice');
  return game;
}

const withDoll = seedWhere((d) => d.content.kind === 'doll');
const withCoins = seedWhere((d) => d.content.kind === 'coins');
const withEmpty = seedWhere((d) => d.content.kind === 'empty');

describe('départ', () => {
  it('argent Decimal à 0, 2 poupées dans la file, une arrive sur le socle', () => {
    const game = createGame(1);
    expect(game.money instanceof Decimal).toBe(true);
    expect(game.money.eq(0)).toBe(true);
    expect(game.queue.length).toBe(DELIVERY.startQueue);
    expect(game.phase.kind).toBe('arriving');
    expect(game.beltTicks).toBe(0);
  });

  it('la première poupée est posée en moins d’1 s : l’action est alors possible (< 2 s)', () => {
    const game = createGame(1);
    run(game, ticksFor(DURATIONS.startDeliver));
    expect(ticksFor(DURATIONS.startDeliver) / 20).toBeLessThan(1);
    expect(game.phase.kind).toBe('choice');
    expect(act(game, 'sell')).toBe(true);
  });

  it('la même graine rejoue la même partie', () => {
    const play = (): string => {
      const g = ready(5);
      for (let i = 0; i < 40; i++) {
        act(g, i % 3 === 0 ? 'sell' : 'open');
        run(g, 15);
      }
      return `${g.money.toString()}|${g.nextIndex}|${g.tick}|${JSON.stringify(g.phase)}`;
    };
    expect(play()).toBe(play());
  });
});

describe('actions', () => {
  it('pendant l’arrivée de la poupée, les actions sont ignorées', () => {
    const game = createGame(1);
    expect(act(game, 'sell')).toBe(false);
    expect(act(game, 'open')).toBe(false);
    expect(game.phase.kind).toBe('arriving');
  });

  it('vendre : l’argent reçoit le prix (à la fin de l’animation), puis la poupée suivante arrive', () => {
    const game = ready(1);
    const first = drawDoll(1, 0);
    expect(act(game, 'sell')).toBe(true);
    expect(game.phase.kind).toBe('selling');
    // Actions ignorées pendant la vente.
    expect(act(game, 'sell')).toBe(false);
    expect(act(game, 'open')).toBe(false);
    run(game, ticksFor(DURATIONS.sell));
    expect(game.money.eq(salePrice(first.layer, first.note))).toBe(true);
    expect(game.money instanceof Decimal).toBe(true);
    // Livraison suivante : poupée n°1.
    expect(game.phase.kind).toBe('arriving');
    run(game, ticksFor(DURATIONS.deliver));
    expect(game.phase.kind).toBe('choice');
    if (game.phase.kind === 'choice') expect(game.phase.slot.index).toBe(1);
  });

  it('ouvrir une poupée qui en contient une : nouveau choix sur la couche suivante, en 1,0 s, sans argent', () => {
    const game = ready(withDoll);
    const outer = drawDoll(withDoll, 0);
    expect(act(game, 'open')).toBe(true);
    expect(game.phase.kind).toBe('opening');
    const total = openingTimeline('doll').total;
    expect(total).toBe(20); // 1,0 s à 20 ticks/s
    run(game, total - 1);
    expect(game.phase.kind).toBe('opening');
    expect(act(game, 'sell')).toBe(false);
    expect(act(game, 'open')).toBe(false);
    step(game);
    expect(game.phase.kind).toBe('choice');
    if (game.phase.kind === 'choice' && outer.content.kind === 'doll') {
      expect(game.phase.slot.doll).toEqual(outer.content.doll);
      expect(game.phase.slot.doll.layer).toBe(2);
      expect(game.phase.slot.index).toBe(0);
    }
    expect(game.money.eq(0)).toBe(true);
  });

  it('ouvrir donne des pièces : le montant tiré est crédité, puis la poupée suivante arrive', () => {
    const game = ready(withCoins);
    const outer = drawDoll(withCoins, 0);
    expect(act(game, 'open')).toBe(true);
    const total = openingTimeline('coins').total;
    run(game, total - 1);
    expect(game.money.eq(0)).toBe(true);
    step(game);
    if (outer.content.kind === 'coins') expect(game.money.eq(outer.content.amount)).toBe(true);
    expect(game.phase.kind).toBe('arriving');
    run(game, ticksFor(DURATIONS.deliver));
    expect(game.phase.kind).toBe('choice');
  });

  it('ouvrir une poupée vide : rien n’est crédité, la suivante arrive', () => {
    const game = ready(withEmpty);
    expect(act(game, 'open')).toBe(true);
    run(game, openingTimeline('empty').total);
    expect(game.money.eq(0)).toBe(true);
    expect(game.phase.kind).toBe('arriving');
  });

  it('ouvrir ne crédite jamais le prix de la poupée ouverte', () => {
    for (let i = 0; i < 30; i++) {
      const game = ready(1000 + i);
      act(game, 'open');
      run(game, openingTimeline('coins').total);
      const doll = drawDoll(1000 + i, 0);
      if (doll.content.kind !== 'coins') expect(game.money.eq(0)).toBe(true);
    }
  });

  it('socle vide (file vide) : l’action est sans effet', () => {
    const game = ready(1);
    game.queue.length = 0;
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    expect(game.phase.kind).toBe('idle');
    expect(act(game, 'sell')).toBe(false);
    expect(act(game, 'open')).toBe(false);
  });
});

describe('trésor du cœur', () => {
  it('ouvrir un trésor : montant crédité à la fin de la longue ouverture (2,4 s), puis la suivante arrive', () => {
    const game = ready(1);
    game.phase = {
      kind: 'choice',
      slot: {
        index: 0,
        doll: { layer: 5, note: 1, content: { kind: 'treasure', amount: num(400) } },
      },
    };
    expect(act(game, 'open')).toBe(true);
    const total = openingTimeline('treasure').total;
    expect(total).toBe(
      ticksFor(DURATIONS.shake + DURATIONS.split + DURATIONS.reveal + DURATIONS.treasureTail),
    );
    expect(total).toBe(48);
    run(game, total - 1);
    expect(game.money.eq(0)).toBe(true);
    expect(act(game, 'sell')).toBe(false);
    step(game);
    expect(game.money.eq(400)).toBe(true);
    expect(game.money instanceof Decimal).toBe(true);
    expect(game.phase.kind).toBe('arriving');
  });

  it('vendre le cœur ne crédite que son prix, jamais le trésor caché dedans', () => {
    const game = ready(1);
    game.phase = {
      kind: 'choice',
      slot: {
        index: 0,
        doll: { layer: 5, note: 3, content: { kind: 'treasure', amount: num(500) } },
      },
    };
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    expect(game.money.eq(salePrice(5, 3))).toBe(true);
  });
});

describe('poupée en approche', () => {
  it('est la prochaine poupée du tapis : celle qui entrera ensuite dans la file', () => {
    const game = createGame(9);
    const before = approachingDoll(game);
    expect(before.index).toBe(game.nextIndex);
    expect(before.doll).toEqual(drawDoll(9, game.nextIndex));
    expect(before.stopped).toBe(false);
    const queued = game.nextIndex;
    run(game, ticksFor(DELIVERY.intervalSeconds));
    const entered = game.queue.find((s) => s.index === queued);
    expect(entered?.doll).toEqual(before.doll);
    expect(approachingDoll(game).index).toBe(queued + 1);
  });

  it('la progression va de 0 à 1 puis repart de 0', () => {
    const game = createGame(9);
    expect(approachingDoll(game).progress).toBe(0);
    let last = 0;
    const interval = ticksFor(DELIVERY.intervalSeconds);
    for (let i = 1; i < interval; i++) {
      step(game);
      const p = approachingDoll(game).progress;
      expect(p).toBeGreaterThan(last);
      expect(p).toBeLessThan(1);
      last = p;
    }
    step(game);
    expect(approachingDoll(game).progress).toBe(0);
  });

  it('file pleine : tapis arrêté, progression immobile', () => {
    const game = ready(1);
    run(game, 4000);
    const a = approachingDoll(game);
    expect(a.stopped).toBe(true);
    run(game, 100);
    const b = approachingDoll(game);
    expect(b.progress).toBe(a.progress);
    expect(b.index).toBe(a.index);
  });
});

describe('file et tapis', () => {
  it('une poupée est livrée toutes les 4,5 s (file non pleine)', () => {
    const game = createGame(1);
    const interval = ticksFor(DELIVERY.intervalSeconds);
    expect(interval).toBe(90);
    const start = game.nextIndex;
    run(game, interval - 1);
    expect(game.nextIndex).toBe(start);
    step(game);
    expect(game.nextIndex).toBe(start + 1);
  });

  it('la file ne dépasse jamais 3 et le tapis s’arrête quand elle est pleine', () => {
    const game = ready(1); // le joueur ne fait rien
    for (let i = 0; i < 4000; i++) {
      step(game);
      expect(game.queue.length).toBeLessThanOrEqual(DELIVERY.queueSize);
    }
    expect(game.queue.length).toBe(DELIVERY.queueSize);
    const frozen = game.nextIndex;
    expect(game.beltTicks).toBe(0);
    run(game, 1000);
    expect(game.nextIndex).toBe(frozen);
    expect(game.beltTicks).toBe(0);
  });

  it('une place libérée : le minuteur repart de 0 et une poupée arrive 4,5 s plus tard', () => {
    const game = ready(1);
    run(game, 4000);
    const frozen = game.nextIndex;
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell)); // une poupée quitte la file (arrivée sur le socle)
    expect(game.queue.length).toBe(DELIVERY.queueSize - 1);
    const interval = ticksFor(DELIVERY.intervalSeconds);
    const beforeLoop = game.beltTicks;
    run(game, interval - beforeLoop - 1);
    expect(game.nextIndex).toBe(frozen);
    step(game);
    expect(game.nextIndex).toBe(frozen + 1);
    expect(game.queue.length).toBe(DELIVERY.queueSize);
  });

  it('les poupées passent dans l’ordre de livraison', () => {
    const game = ready(3);
    const seen: number[] = [];
    for (let k = 0; k < 6; k++) {
      if (game.phase.kind === 'choice') seen.push(game.phase.slot.index);
      act(game, 'sell');
      run(game, 100);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
