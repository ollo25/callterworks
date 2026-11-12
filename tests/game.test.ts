import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { drawDoll, salePrice, type Doll } from '../src/core/doll.ts';
import {
  act,
  beltProgress,
  createGame,
  kindOf,
  openingTimeline,
  phaseRate,
  phaseTime,
  readableSlot,
  readAge,
  step,
  ticksFor,
  type Game,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { DELIVERY } from '../src/data/balance.ts';
import { DURATIONS, INPUT } from '../src/data/feel.ts';
import { GUARD, putAtSocle, readyToAct, run } from './helpers.ts';

/** Joue jusqu'à la prochaine poupée posée si l'établi est vide (au plus un tour de tapis). */
function awaitLanding(game: Game): void {
  for (let i = 0; i <= ticksFor(DELIVERY.intervalSeconds) * 2 && readableSlot(game) === null; i++) {
    step(game);
  }
}

/** Première graine dont la poupée n°0 vérifie `ok`. */
function seedWhere(ok: (d: Doll) => boolean): number {
  for (let s = 1; s < 100000; s++) if (ok(drawDoll(s, 0))) return s;
  throw new Error('aucune graine trouvée');
}

/** Partie dont la première poupée est posée au socle et prête (le délai de lecture est passé). */
function ready(seed: number): Game {
  const game = createGame(seed);
  readyToAct(game);
  expect(kindOf(game)).toBe('choice');
  return game;
}

const withDoll = seedWhere((d) => d.content.kind === 'doll');
const withCoins = seedWhere((d) => d.content.kind === 'coins');
const withEmpty = seedWhere((d) => d.content.kind === 'empty');

describe('départ', () => {
  it('argent Decimal à 0, aucune poupée en réserve : la première arrive vite sur le tapis', () => {
    const game = createGame(1);
    expect(game.money instanceof Decimal).toBe(true);
    expect(game.money.eq(0)).toBe(true);
    expect(game.table.length).toBe(0);
    expect(game.belt.length).toBe(1);
    expect(game.belt[0]!.slot.index).toBe(0);
    expect(game.phase.kind).toBe('idle');
  });

  it('la première poupée est posée en moins d’1 s : l’action est alors possible (< 2 s)', () => {
    const game = createGame(1);
    run(game, ticksFor(DURATIONS.startDeliver));
    expect(ticksFor(DURATIONS.startDeliver) / 20).toBeLessThan(1);
    expect(kindOf(game)).toBe('choice');
    run(game, GUARD);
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
    expect(act(game, 'sell')).toBe('ignored'); // rien n'est encore posé
    run(game, ticksFor(DURATIONS.startDeliver));
    expect(act(game, 'sell')).toBe('ignored');
    expect(act(game, 'open')).toBe('ignored');
    expect(game.pending).toBeNull();
    expect(kindOf(game)).toBe('choice');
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
    awaitLanding(game);
    expect(kindOf(game)).toBe('choice');
    expect(readableSlot(game)!.index).toBe(1);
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
    expect(game.phase.kind).toBe('idle');
    expect(kindOf(game)).toBe('choice');
    const inner = readableSlot(game)!;
    if (outer.content.kind === 'doll') expect(inner.doll).toEqual(outer.content.doll);
    expect(inner.doll.layer).toBe(2);
    expect(inner.index).toBe(0);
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
    awaitLanding(game);
    expect(kindOf(game)).toBe('choice');
  });

  it('ouvrir une poupée vide : rien n’est crédité, la suivante arrive', () => {
    const game = ready(withEmpty);
    expect(act(game, 'open')).toBe('executed');
    run(game, openingTimeline('empty').total);
    expect(game.money.eq(0)).toBe(true);
    awaitLanding(game);
    expect(kindOf(game)).toBe('choice');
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

  it('établi vide : l’action est sans effet', () => {
    const game = ready(1);
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    // La poupée suivante est encore sur le tapis : rien n'est posé.
    expect(game.table.length).toBe(0);
    expect(act(game, 'sell')).toBe('ignored');
    expect(act(game, 'open')).toBe('ignored');
    expect(game.pending).toBeNull();
  });
});

describe('trésor du cœur', () => {
  it('ouvrir un trésor : montant crédité à la fin de la longue ouverture (2,4 s), puis la suivante arrive', () => {
    const game = ready(1);
    putAtSocle(game, {
      index: 0,
      doll: { layer: 5, note: 1, content: { kind: 'treasure', amount: num(400) } },
    });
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
    awaitLanding(game);
    expect(kindOf(game)).toBe('choice');
  });

  it('vendre le cœur ne crédite que son prix, jamais le trésor caché dedans', () => {
    const game = ready(1);
    putAtSocle(game, {
      index: 0,
      doll: { layer: 5, note: 3, content: { kind: 'treasure', amount: num(500) } },
    });
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    expect(game.money.eq(salePrice(5, 3))).toBe(true);
  });
});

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
  expect(readAge(game)).toBe(0);
}

describe('appui retenu pendant la révélation de la poupée intérieure', () => {
  it('le délai de lecture est de 0,25 s : un appui plus tôt est ignoré, rien n’est retenu', () => {
    expect(GUARD).toBe(5);
    const game = createGame(1);
    run(game, ticksFor(DURATIONS.startDeliver)); // la poupée vient d'être posée, étiquette visible
    run(game, GUARD - 1);
    expect(readAge(game)).toBe(GUARD - 1);
    expect(act(game, 'sell')).toBe('ignored');
    expect(game.pending).toBeNull();
    step(game);
    expect(act(game, 'sell')).toBe('executed');
  });

  it('pendant la révélation d’une poupée intérieure : lisible, délai de 0,25 s, retenu, joué quand l’ouverture est finie', () => {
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

  it('un second appui remplace le premier', () => {
    const game = opening(withDoll);
    toReveal(game);
    run(game, GUARD);
    expect(act(game, 'open')).toBe('held');
    expect(act(game, 'sell')).toBe('held');
    expect(game.pending).toBe('sell');
    while (game.phase.kind === 'opening') step(game);
    expect(game.phase.kind).toBe('selling');
  });

  it('une poupée qui vient d’arriver après une vente : même délai', () => {
    const game = ready(1);
    act(game, 'sell');
    awaitLanding(game);
    expect(readAge(game)).toBe(0);
    run(game, GUARD - 1);
    expect(act(game, 'open')).toBe('ignored');
    step(game);
    expect(act(game, 'open')).toBe('executed');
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
    expect(kindOf(game)).toBe('choice'); // rien n’a été exécuté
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

  it('le tapis n’est jamais accéléré, même quand une phase l’est', () => {
    const game = ready(1);
    act(game, 'sell');
    act(game, 'sell'); // écourte la vente
    const belt = game.belt[0]!;
    const before = belt.ticks;
    run(game, 2);
    expect(belt.ticks).toBe(before + 2);
  });

  it('trésor : écourté jusqu’à la queue, puis la queue (1,4 s) se joue à vitesse normale', () => {
    const game = ready(1);
    putAtSocle(game, {
      index: 0,
      doll: { layer: 5, note: 1, content: { kind: 'treasure', amount: num(400) } },
    });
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
    expect(phaseTime({ kind: 'idle' }, 0.5)).toBe(0);
  });

  it('l’état reste sérialisable (poupées posées, appui retenu)', () => {
    const game = opening(withDoll);
    toReveal(game);
    run(game, GUARD);
    act(game, 'open');
    const copy = JSON.parse(
      JSON.stringify({ table: game.table.map((p) => p.id), pending: game.pending }),
    ) as { table: number[]; pending: string };
    expect(copy.pending).toBe('open');
    expect(copy.table.length).toBe(1);
  });
});

describe('poupée sur le tapis', () => {
  it('est la prochaine poupée du tirage : celle qui se posera ensuite', () => {
    const game = createGame(9);
    run(game, ticksFor(DURATIONS.startDeliver) + 1); // la 1re est posée, la 2e est partie
    const coming = game.belt[0]!;
    expect(coming.slot.index).toBe(1);
    expect(coming.slot.doll).toEqual(drawDoll(9, 1));
    expect(game.nextIndex).toBe(2);
  });

  it('la progression va de 0 à 1 le long du tapis', () => {
    const game = createGame(9);
    run(game, ticksFor(DURATIONS.startDeliver) + 1);
    const coming = game.belt[0]!;
    let last = -1;
    while (coming.ticks < coming.duration) {
      const p = beltProgress(coming);
      expect(p).toBeGreaterThan(last);
      expect(p).toBeLessThan(1);
      last = p;
      step(game);
    }
    expect(beltProgress(coming)).toBe(1);
  });

  it('les poupées passent dans l’ordre de livraison', () => {
    const game = ready(3);
    const seen: number[] = [];
    for (let k = 0; k < 6; k++) {
      awaitLanding(game);
      run(game, GUARD);
      seen.push(readableSlot(game)!.index);
      act(game, 'sell');
      run(game, ticksFor(DURATIONS.sell) + 2);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
