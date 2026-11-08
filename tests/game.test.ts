import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { drawDoll, salePrice, type Doll } from '../src/core/doll.ts';
import {
  act,
  approachingDoll,
  createGame,
  openingTimeline,
  phaseRate,
  phaseTime,
  readableSlot,
  step,
  ticksFor,
  type Game,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { DELIVERY } from '../src/data/balance.ts';
import { DURATIONS, INPUT } from '../src/data/feel.ts';

function run(game: Game, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game);
}

/** Joue jusqu’à la prochaine livraison du tapis si le socle est vide (au plus un intervalle). */
function awaitDelivery(game: Game): void {
  for (let i = 0; i <= ticksFor(DELIVERY.intervalSeconds) && game.phase.kind === 'idle'; i++)
    step(game);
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
  it('argent Decimal à 0, file de départ de DELIVERY.startQueue poupées, une arrive sur le socle', () => {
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
    expect(act(game, 'sell')).toBe('executed');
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
  it('juste après l’apparition de la poupée (délai de lecture), les actions sont ignorées', () => {
    const game = createGame(1);
    expect(act(game, 'sell')).toBe('ignored');
    expect(act(game, 'open')).toBe('ignored');
    expect(game.pending).toBeNull();
    expect(game.phase.kind).toBe('arriving');
  });

  it('vendre : l’argent reçoit le prix (à la fin de l’animation), puis la poupée suivante arrive', () => {
    const game = ready(1);
    const first = drawDoll(1, 0);
    expect(act(game, 'sell')).toBe('executed');
    expect(game.phase.kind).toBe('selling');
    // Pendant la vente : le 1er appui écourte, les suivants n’ont aucun effet.
    expect(act(game, 'sell')).toBe('rushed');
    expect(act(game, 'open')).toBe('ignored');
    expect(game.pending).toBeNull();
    run(game, ticksFor(DURATIONS.sell));
    expect(game.money.eq(salePrice(first.layer, first.note))).toBe(true);
    expect(game.money instanceof Decimal).toBe(true);
    // Livraison suivante : poupée n°1.
    awaitDelivery(game); // file de départ vide (DELIVERY.startQueue = 0) : la suivante arrive avec le tapis
    expect(game.phase.kind).toBe('arriving');
    run(game, ticksFor(DURATIONS.deliver));
    expect(game.phase.kind).toBe('choice');
    if (game.phase.kind === 'choice') expect(game.phase.slot.index).toBe(1);
  });

  it('ouvrir une poupée qui en contient une : nouveau choix sur la couche suivante, en 1,0 s, sans argent', () => {
    const game = ready(withDoll);
    const outer = drawDoll(withDoll, 0);
    expect(act(game, 'open')).toBe('executed');
    expect(game.phase.kind).toBe('opening');
    const total = openingTimeline('doll').total;
    expect(total).toBe(20); // 1,0 s à 20 ticks/s
    run(game, total - 1);
    expect(game.phase.kind).toBe('opening');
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
    expect(act(game, 'open')).toBe('executed');
    const total = openingTimeline('coins').total;
    run(game, total - 1);
    expect(game.money.eq(0)).toBe(true);
    step(game);
    if (outer.content.kind === 'coins') expect(game.money.eq(outer.content.amount)).toBe(true);
    awaitDelivery(game); // file de départ vide (DELIVERY.startQueue = 0) : la suivante arrive avec le tapis
    expect(game.phase.kind).toBe('arriving');
    run(game, ticksFor(DURATIONS.deliver));
    expect(game.phase.kind).toBe('choice');
  });

  it('ouvrir une poupée vide : rien n’est crédité, la suivante arrive', () => {
    const game = ready(withEmpty);
    expect(act(game, 'open')).toBe('executed');
    run(game, openingTimeline('empty').total);
    expect(game.money.eq(0)).toBe(true);
    awaitDelivery(game); // file de départ vide (DELIVERY.startQueue = 0) : la suivante arrive avec le tapis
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
    expect(act(game, 'sell')).toBe('ignored');
    expect(act(game, 'open')).toBe('ignored');
    expect(game.pending).toBeNull();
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
    expect(act(game, 'open')).toBe('executed');
    const total = openingTimeline('treasure').total;
    expect(total).toBe(
      ticksFor(DURATIONS.shake + DURATIONS.split + DURATIONS.reveal + DURATIONS.treasureTail),
    );
    expect(total).toBe(48);
    run(game, total - 1);
    expect(game.money.eq(0)).toBe(true);
    expect(act(game, 'sell')).toBe('ignored');
    step(game);
    expect(game.money.eq(400)).toBe(true);
    expect(game.money instanceof Decimal).toBe(true);
    awaitDelivery(game); // file de départ vide (DELIVERY.startQueue = 0) : la suivante arrive avec le tapis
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

const GUARD = ticksFor(INPUT.minReadSeconds); // 5 ticks
const RUSH = INPUT.rushRate; // 3

/** Partie dont la poupée n°0 contient une poupée, déjà en train de s'ouvrir (phase `opening`, elapsed 0). */
function opening(seed: number): Game {
  const game = ready(seed);
  act(game, 'open');
  expect(game.phase.kind).toBe('opening');
  return game;
}

/** Avance jusqu'au tick où la poupée intérieure devient lisible (début de la révélation). */
function toReveal(game: Game): void {
  const tl = openingTimeline('doll');
  while (readableSlot(game) === null) step(game);
  expect(game.phase.kind).toBe('opening');
  expect(game.phase.kind === 'opening' && game.phase.elapsed).toBe(tl.shake + tl.split);
  expect(game.readTick).toBe(game.tick);
}

describe('appui retenu pendant la fenêtre de lecture', () => {
  it('le délai de lecture est de 0,25 s : un appui plus tôt est ignoré, rien n’est retenu', () => {
    expect(GUARD).toBe(5);
    const game = createGame(1); // arrivée de la poupée, étiquette visible dès le tick 0
    run(game, GUARD - 1);
    expect(game.tick - game.readTick).toBe(GUARD - 1);
    expect(act(game, 'sell')).toBe('ignored');
    expect(game.pending).toBeNull();
    step(game);
    expect(act(game, 'sell')).toBe('held');
    expect(game.pending).toBe('sell');
  });

  it('pendant l’arrivée : l’appui est retenu puis exécuté dans le même tick que le début du choix', () => {
    const game = createGame(1);
    run(game, GUARD);
    expect(act(game, 'open')).toBe('held');
    run(game, ticksFor(DURATIONS.startDeliver) - GUARD - 1);
    expect(game.phase.kind).toBe('arriving');
    expect(game.pending).toBe('open');
    step(game); // fin de l'arrivée : le choix commence et pending est joué tout de suite
    expect(game.phase.kind).toBe('opening');
    expect(game.phase.kind === 'opening' && game.phase.elapsed).toBe(0);
    expect(game.pending).toBeNull();
  });

  it('un second appui remplace le premier', () => {
    const game = createGame(1);
    run(game, GUARD);
    act(game, 'open');
    expect(act(game, 'sell')).toBe('held');
    expect(game.pending).toBe('sell');
    run(game, ticksFor(DURATIONS.startDeliver) - GUARD);
    expect(game.phase.kind).toBe('selling');
  });

  it('pendant la révélation d’une poupée intérieure : lisible, délai de 0,25 s, retenu, joué au début du choix', () => {
    const game = opening(withDoll);
    const outer = drawDoll(withDoll, 0);
    expect(readableSlot(game)).toBeNull(); // tremblement : pas de fenêtre de lecture
    toReveal(game);
    const inner = readableSlot(game);
    expect(inner?.doll).toEqual(outer.content.kind === 'doll' ? outer.content.doll : null);
    run(game, GUARD - 1);
    expect(act(game, 'sell')).toBe('ignored'); // vue depuis moins de 0,25 s
    step(game);
    expect(act(game, 'sell')).toBe('held');
    while (game.phase.kind === 'opening') step(game);
    // Le choix est commencé et déjà joué : on vend la poupée INTÉRIEURE (couche 2).
    expect(game.phase.kind).toBe('selling');
    expect(game.phase.kind === 'selling' && game.phase.slot.doll.layer).toBe(2);
    expect(game.pending).toBeNull();
  });

  it('pendant le choix : exécution immédiate ; le délai de lecture court depuis l’apparition de la poupée', () => {
    const game = ready(1);
    expect(game.phase.kind).toBe('choice');
    expect(act(game, 'sell')).toBe('executed');
    // Révélation écourtée (× 3) : le choix commence à 3 ticks de la lecture, soit moins de 0,25 s.
    const fresh = opening(withDoll);
    act(fresh, 'open');
    toReveal(fresh);
    while (fresh.phase.kind === 'opening') step(fresh);
    expect(fresh.phase.kind).toBe('choice');
    expect(fresh.tick - fresh.readTick).toBeLessThan(GUARD);
    expect(act(fresh, 'sell')).toBe('ignored');
    run(fresh, GUARD - (fresh.tick - fresh.readTick));
    expect(act(fresh, 'sell')).toBe('executed');
  });

  it('une poupée qui vient d’arriver après une vente : même délai', () => {
    const game = ready(1);
    act(game, 'sell');
    while (game.phase.kind !== 'arriving') step(game);
    expect(game.readTick).toBe(game.tick);
    run(game, GUARD - 1);
    expect(act(game, 'open')).toBe('ignored');
    step(game);
    expect(act(game, 'open')).toBe('held');
  });

  it('socle vide : aucun effet', () => {
    const game = ready(1);
    game.queue.length = 0;
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    expect(game.phase.kind).toBe('idle');
    expect(act(game, 'open')).toBe('ignored');
    expect(game.pending).toBeNull();
  });
});

describe('appui qui écourte une phase', () => {
  it('tremblement : le reste se joue × 3 ; rien n’est exécuté ni retenu ; choix atteint en ≤ 0,45 s', () => {
    const game = opening(withDoll);
    step(game); // 0,05 s
    const total = openingTimeline('doll').total;
    const elapsed = game.phase.kind === 'opening' ? game.phase.elapsed : -1;
    expect(act(game, 'sell')).toBe('rushed');
    expect(game.pending).toBeNull();
    expect(game.phase.kind).toBe('opening');
    let ticks = 0;
    while (game.phase.kind === 'opening') {
      step(game);
      ticks++;
    }
    expect(game.phase.kind).toBe('choice'); // rien n’a été exécuté
    expect(ticks).toBe(Math.ceil((total - elapsed) / RUSH));
    expect(1 + ticks).toBeLessThanOrEqual(0.45 * 20);
    expect(game.money.eq(0)).toBe(true);
  });

  it('un second appui pendant la phase écourtée n’a aucun effet', () => {
    const game = opening(withDoll);
    expect(act(game, 'open')).toBe('rushed');
    expect(act(game, 'open')).toBe('ignored');
    expect(act(game, 'sell')).toBe('ignored');
    expect(game.pending).toBeNull();
    expect(phaseRate(game.phase)).toBe(RUSH);
  });

  it('vente : le reste de la vente est × 3, l’argent est crédité plus tôt', () => {
    const game = ready(1);
    act(game, 'sell');
    step(game);
    expect(act(game, 'open')).toBe('rushed');
    const left = ticksFor(DURATIONS.sell) - 1;
    run(game, Math.ceil(left / RUSH) - 1);
    expect(game.money.eq(0)).toBe(true);
    step(game);
    expect(game.money.gt(0)).toBe(true);
  });

  it('pièces : le vol est écourté aussi', () => {
    const game = ready(withCoins);
    act(game, 'open');
    expect(act(game, 'sell')).toBe('rushed');
    let ticks = 0;
    while (game.phase.kind === 'opening') {
      step(game);
      ticks++;
    }
    expect(ticks).toBe(Math.ceil(openingTimeline('coins').total / RUSH));
    expect(game.money.gt(0)).toBe(true);
  });

  it('la vitesse × 3 continue pendant la révélation de la poupée intérieure', () => {
    const game = opening(withDoll);
    act(game, 'open');
    toReveal(game);
    expect(phaseRate(game.phase)).toBe(RUSH);
    expect(act(game, 'sell')).toBe('ignored'); // dans la fenêtre mais moins de 0,25 s : règle 1
  });

  it('livraison : jamais écourtée (fenêtre de lecture), le tapis non plus', () => {
    const game = createGame(1);
    run(game, GUARD);
    act(game, 'open');
    const belt = game.beltTicks;
    expect(phaseRate(game.phase)).toBe(1);
    step(game);
    expect(game.phase.kind === 'arriving' && game.phase.elapsed).toBe(GUARD + 1);
    expect(game.beltTicks).toBe(belt + 1);
  });

  it('le tapis n’est jamais accéléré, même quand une phase l’est', () => {
    const game = ready(1);
    act(game, 'sell');
    act(game, 'sell'); // écourte la vente
    const belt = game.beltTicks;
    run(game, 2);
    expect(game.beltTicks).toBe(belt + 2);
  });

  it('trésor : écourté jusqu’à la queue, puis la queue (1,4 s) se joue à vitesse normale', () => {
    const game = ready(1);
    game.phase = {
      kind: 'choice',
      slot: {
        index: 0,
        doll: { layer: 5, note: 1, content: { kind: 'treasure', amount: num(400) } },
      },
    };
    act(game, 'open');
    step(game);
    expect(act(game, 'open')).toBe('rushed');
    const tl = openingTimeline('treasure');
    const tailStart = tl.shake + tl.split + tl.reveal;
    const now = (): Game['phase'] => game.phase; // évite le rétrécissement de type après l'affectation ci-dessus
    let ticks = 0;
    for (let p = now(); p.kind === 'opening' && p.elapsed < tailStart; p = now()) {
      step(game);
      ticks++;
    }
    const landed = now();
    expect(landed.kind === 'opening' && landed.elapsed).toBe(tailStart); // atterrit pile au début de la queue
    expect(phaseRate(game.phase)).toBe(1);
    expect(act(game, 'sell')).toBe('ignored'); // la queue n’est jamais écourtée
    run(game, tl.tail - 1);
    expect(game.money.eq(0)).toBe(true);
    step(game);
    expect(game.money.eq(400)).toBe(true);
    expect(ticks).toBeLessThan(tailStart);
  });

  it('phaseTime : progression de la phase, interpolée à la vitesse de la phase', () => {
    const game = opening(withDoll);
    expect(phaseTime(game.phase, 0.5)).toBeCloseTo(0.5, 10);
    act(game, 'open');
    step(game);
    const elapsed = game.phase.kind === 'opening' ? game.phase.elapsed : 0;
    expect(phaseTime(game.phase, 0.5)).toBeCloseTo(elapsed + 0.5 * RUSH, 10);
    expect(phaseTime({ kind: 'choice', slot: { index: 0, doll: drawDoll(1, 0) } }, 0.5)).toBe(0);
  });

  it('l’état reste sérialisable (readTick, pending)', () => {
    const game = createGame(1);
    run(game, GUARD);
    act(game, 'open');
    const copy = JSON.parse(JSON.stringify({ readTick: game.readTick, pending: game.pending }));
    expect(copy).toEqual({ readTick: 0, pending: 'open' });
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
  it('une poupée est livrée toutes les 3,6 s (file non pleine)', () => {
    const game = createGame(1);
    const interval = ticksFor(DELIVERY.intervalSeconds);
    expect(interval).toBe(72);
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

  it('une place libérée : le minuteur repart de 0 et une poupée arrive 3,65 s plus tard', () => {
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
