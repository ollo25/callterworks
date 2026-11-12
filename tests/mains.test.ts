// Coin de garde (M1, M2), Deux mains (M3) et Secouer (R3) : règles du core (fiche arbre-de-competences.md §2.2 ter, §4.1, §4.2).
import { describe, expect, it } from 'vitest';
import {
  guardIndexOf,
  guardPoint,
  guardSlotAt,
  inCounter,
  snapToTargets,
  spotAt,
} from '../src/core/bench.ts';
import {
  act,
  activePhases,
  atSocle,
  benchEmpty,
  canShake,
  closedAhead,
  createGame,
  dropGrab,
  grabPlaced,
  guardSlots,
  handFree,
  hasTwoHands,
  heldByFelt,
  isGuarded,
  isShaking,
  maxClosedAhead,
  moveGrab,
  openingTimeline,
  perform,
  readableSlot,
  selectables,
  shake,
  shakeResult,
  step,
  targetPlaced,
  ticksFor,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { DELIVERY, SHAKE } from '../src/data/balance.ts';
import { DURATIONS } from '../src/data/feel.ts';
import { GUARD_ID, SECOND_GUARD_ID, SHAKE_ID, TWO_HANDS_ID } from '../src/data/tree.ts';
import { COUNTER, FELT, GUARD as GUARD_ZONES, PAD, SOCLE } from '../src/data/workbench.ts';
import { commandForKey } from '../src/input/controls.ts';
import { PAD_PRESS } from '../src/input/gamepad.ts';
import { clearBench, GUARD as READ_GUARD, putAt, putAtSocle, run } from './helpers.ts';

const empty = (index: number, layer = 1, note = 3): Slot => ({
  index,
  doll: { layer, note, content: { kind: 'empty' } },
});
const coins = (index: number, amount = 10, layer = 1): Slot => ({
  index,
  doll: { layer, note: 3, content: { kind: 'coins', amount: num(amount) } },
});

/** Partie dont l'établi est vide (le tapis continue de livrer). */
function bench(owned: string[] = []): Game {
  const game = createGame(1, { owned });
  clearBench(game);
  game.belt.length = 0;
  game.lastDepartTick = 1e9; // aucune poupée ne part du tapis, sauf si le test le décide
  return game;
}

describe('coins de garde : géométrie', () => {
  it('les zones sont dans le feutre, hors du socle et du comptoir, et ne se touchent pas', () => {
    for (const [i, slot] of GUARD_ZONES.slots.entries()) {
      expect(slot.x - GUARD_ZONES.radius).toBeGreaterThanOrEqual(FELT.xMin);
      expect(slot.x + GUARD_ZONES.radius).toBeLessThanOrEqual(FELT.xMax);
      expect(slot.z - GUARD_ZONES.radius).toBeGreaterThanOrEqual(FELT.zMin);
      expect(slot.z + GUARD_ZONES.radius).toBeLessThanOrEqual(FELT.zMax);
      expect(Math.hypot(slot.x - SOCLE.x, slot.z - SOCLE.z)).toBeGreaterThan(
        SOCLE.radius + GUARD_ZONES.radius,
      );
      expect(inCounter(slot)).toBe(false);
      for (const other of GUARD_ZONES.slots.slice(i + 1)) {
        expect(Math.hypot(slot.x - other.x, slot.z - other.z)).toBeGreaterThan(
          2 * GUARD_ZONES.radius,
        );
      }
    }
    expect(GUARD_ZONES.magnetRadius).toBeGreaterThan(GUARD_ZONES.radius);
  });

  it('sans le nœud, la zone n’existe pas ; M1 ouvre la 1re, M2 la 2e', () => {
    const first = guardPoint(0);
    const second = guardPoint(1);
    expect(spotAt(first, 0)).toBe('felt');
    expect(spotAt(first, 1)).toBe('guard');
    expect(spotAt(second, 1)).toBe('felt');
    expect(spotAt(second, 2)).toBe('guard');
    expect(guardSlotAt(second, 2)).toBe(1);
    expect(guardSlotAt({ x: 0.2, z: 0.1 }, 2)).toBe(-1);
    expect(snapToTargets({ x: first.x + 0.5, z: first.z }, 0)).toEqual({
      x: first.x + 0.5,
      z: first.z,
    });
    expect(snapToTargets({ x: first.x + 0.5, z: first.z }, 1)).toEqual(first);
    expect(guardIndexOf(first, 1)).toBe(0);
    expect(guardIndexOf({ x: first.x + 0.01, z: first.z }, 1)).toBe(-1);
  });
});

describe('coin de garde (M1) : garder une poupée', () => {
  it('nombre de places : 0 sans M1, 1 avec M1, 2 avec M2', () => {
    expect(guardSlots(createGame(1))).toBe(0);
    expect(guardSlots(createGame(1, { owned: [GUARD_ID] }))).toBe(1);
    expect(guardSlots(createGame(1, { owned: [GUARD_ID, SECOND_GUARD_ID] }))).toBe(2);
  });

  it('poser la poupée au coin la centre, la sélection revient au socle, elle ne compte plus devant soi', () => {
    const game = bench([GUARD_ID]);
    const kept = putAt(game, empty(1), 1.0, 1.2);
    putAtSocle(game, empty(2));
    // putAtSocle vide l'établi : on remet la poupée à garder.
    const k = putAt(game, empty(3), 1.0, 1.2);
    expect(closedAhead(game)).toBe(2);
    expect(grabPlaced(game, k.id)).toBe(true);
    const corner = guardPoint(0);
    moveGrab(game, corner.x + 0.3, corner.z - 0.2);
    expect(dropGrab(game)).toBe(true);
    expect({ x: k.x, z: k.z }).toEqual(corner);
    expect(isGuarded(game, k)).toBe(true);
    expect(game.selected).toBeNull();
    expect(closedAhead(game)).toBe(1); // seule la poupée du socle compte
    expect(kept.id).not.toBe(k.id);
  });

  it('sans M1, la même poupée posée là reste sur le feutre et retient la suivante', () => {
    const game = bench();
    const d = putAt(game, empty(1), 1, 1);
    expect(grabPlaced(game, d.id)).toBe(true);
    const corner = guardPoint(0);
    moveGrab(game, corner.x, corner.z);
    expect(dropGrab(game)).toBe(true);
    expect(isGuarded(game, d)).toBe(false);
    expect(closedAhead(game)).toBe(1);
  });

  it('un coin pris refuse une 2e poupée : elle revient d’où elle vient', () => {
    const game = bench([GUARD_ID]);
    const a = putAt(game, empty(1), 1, 1);
    grabPlaced(game, a.id);
    moveGrab(game, guardPoint(0).x, guardPoint(0).z);
    dropGrab(game);
    const b = putAt(game, empty(2), 1.5, 1.5);
    grabPlaced(game, b.id);
    moveGrab(game, guardPoint(0).x, guardPoint(0).z);
    expect(dropGrab(game)).toBe(false);
    expect({ x: b.x, z: b.z }).toEqual({ x: 1.5, z: 1.5 });
    expect(closedAhead(game)).toBe(1); // b compte, a est gardée
  });

  it('la poupée gardée n’est pas visée par défaut ; on la reprend en la sélectionnant (Tab), elle se vend alors', () => {
    const game = bench([GUARD_ID]);
    const kept = putAt(game, empty(1), 1, 1);
    expect(perform(game, 'keep')).toBeUndefined();
    expect({ x: kept.x, z: kept.z }).toEqual(guardPoint(0));
    expect(targetPlaced(game)).toBeNull(); // rien d'autre à viser
    expect(readableSlot(game)).toBeNull();
    expect(selectables(game).map((p) => p.id)).toEqual([kept.id]);
    perform(game, 'selectNext');
    expect(targetPlaced(game)).toBe(kept);
    expect(act(game, 'sell')).toBe('executed');
  });

  it('« garder » (R) : va au coin libre le plus proche ; plus de coin libre : rien ; sans M1 : rien', () => {
    const game = bench([GUARD_ID, SECOND_GUARD_ID]);
    const near = guardPoint(1);
    const a = putAt(game, empty(1), near.x + 0.3, near.z - 0.3);
    perform(game, 'selectNext');
    perform(game, 'keep');
    expect({ x: a.x, z: a.z }).toEqual(near);
    const b = putAt(game, empty(2), near.x + 0.3, near.z - 0.3);
    game.selected = b.id;
    perform(game, 'keep');
    expect({ x: b.x, z: b.z }).toEqual(guardPoint(0)); // le coin le plus proche est pris
    const c = putAt(game, empty(3), 1, 0);
    game.selected = c.id;
    perform(game, 'keep');
    expect({ x: c.x, z: c.z }).toEqual({ x: 1, z: 0 }); // plus de place
    const without = bench();
    const d = putAt(without, empty(1), 1, 1);
    perform(without, 'selectNext');
    perform(without, 'keep');
    expect({ x: d.x, z: d.z }).toEqual({ x: 1, z: 1 });
  });

  it('règle d’arrivée : une poupée gardée ne retient plus la suivante (fiche §2.2 ter)', () => {
    const game = bench([GUARD_ID]);
    const onFelt = putAt(game, empty(3), 1, 1.2); // sur le feutre, hors coin
    const atSocleDoll = putAt(game, empty(4), SOCLE.x, SOCLE.z);
    game.lastDepartTick = game.tick - ticksFor(DELIVERY.intervalSeconds) - 5;
    expect(closedAhead(game)).toBe(2);
    expect(heldByFelt(game)).toBe(true);
    game.selected = onFelt.id;
    perform(game, 'keep');
    expect(closedAhead(game)).toBe(1);
    expect(heldByFelt(game)).toBe(false);
    const next = game.nextIndex;
    step(game);
    expect(game.nextIndex).toBe(next + 1); // la suivante part
    expect(atSocle(atSocleDoll)).toBe(true);
  });
});

describe('Deux mains (M3)', () => {
  it('2 poupées fermées devant soi au lieu de 1 ; la 2e main n’existe qu’avec M3', () => {
    const base = createGame(1);
    const hands = createGame(1, { owned: [GUARD_ID, TWO_HANDS_ID] });
    expect(hasTwoHands(base)).toBe(false);
    expect(hasTwoHands(hands)).toBe(true);
    expect(maxClosedAhead(base)).toBe(DELIVERY.maxClosedAhead);
    expect(maxClosedAhead(hands)).toBe(DELIVERY.twoHandsClosedAhead);
    expect(DELIVERY.twoHandsClosedAhead).toBe(2);
  });

  it('avec deux poupées fermées, la suivante part (M3) ; sans M3 elle attend', () => {
    for (const [owned, departs] of [
      [[], false],
      [[GUARD_ID, TWO_HANDS_ID], true],
    ] as const) {
      const game = bench([...owned]);
      putAt(game, empty(1), SOCLE.x, SOCLE.z);
      putAt(game, empty(2), 1, 1.2);
      game.lastDepartTick = game.tick - ticksFor(DELIVERY.intervalSeconds) - 5;
      const next = game.nextIndex;
      run(game, 3);
      expect(game.nextIndex !== next).toBe(departs);
    }
  });

  it('deux ouvertures s’animent en même temps ; sans M3 la 2e est refusée ; une 3e est refusée aussi', () => {
    const solo = bench();
    const a0 = putAt(solo, coins(1), SOCLE.x, SOCLE.z);
    const b0 = putAt(solo, coins(2), 1, 1.2);
    solo.selected = a0.id;
    expect(act(solo, 'open')).toBe('executed');
    solo.selected = b0.id;
    expect(act(solo, 'open')).toBe('busy');
    expect(activePhases(solo)).toHaveLength(1);

    const game = bench([GUARD_ID, TWO_HANDS_ID]);
    const a = putAt(game, coins(1), SOCLE.x, SOCLE.z);
    const b = putAt(game, coins(2), 1, 1.2);
    const c = putAt(game, coins(3), 1.5, -1);
    game.selected = a.id;
    expect(act(game, 'open')).toBe('executed');
    expect(handFree(game)).toBe(true);
    game.selected = b.id;
    expect(act(game, 'open')).toBe('executed');
    expect(activePhases(game)).toHaveLength(2);
    expect(game.phase.kind).toBe('opening');
    expect(game.phase2.kind).toBe('opening');
    expect(handFree(game)).toBe(false);
    game.selected = c.id;
    expect(act(game, 'open')).toBe('busy');
    expect(game.lastRefusal?.id).toBe(c.id);
    expect(benchEmpty(game)).toBe(false);
  });

  it('chaque main finit seule et crédite sa chaîne ; la main libérée accepte une nouvelle poupée', () => {
    const game = bench([GUARD_ID, TWO_HANDS_ID]);
    const a = putAt(game, coins(1, 10), SOCLE.x, SOCLE.z);
    const b = putAt(game, coins(2, 25), 1, 1.2);
    game.selected = a.id;
    act(game, 'open');
    run(game, 10);
    game.selected = b.id;
    act(game, 'open');
    const total = openingTimeline('coins').total;
    run(game, total - 10); // la 1re finit, pas la 2e
    expect(game.money.toNumber()).toBe(10);
    expect(game.phase.kind).toBe('idle');
    expect(game.phase2.kind).toBe('opening');
    expect(handFree(game)).toBe(true);
    run(game, 10);
    expect(game.money.toNumber()).toBe(35);
    expect(activePhases(game)).toHaveLength(0);
    expect(benchEmpty(game)).toBe(true);
  });

  it('deux chaînes en même temps : chaque poupée intérieure sort à sa place, l’appui retenu va à la bonne', () => {
    const game = bench([GUARD_ID, TWO_HANDS_ID]);
    const inner = (index: number, amount: number): Slot => ({
      index,
      doll: {
        layer: 1,
        note: 3,
        content: {
          kind: 'doll',
          doll: { layer: 2, note: 3, content: { kind: 'coins', amount: num(amount) } },
        },
      },
    });
    const a = putAt(game, inner(1, 10), SOCLE.x, SOCLE.z);
    const b = putAt(game, inner(2, 20), 1, 1.2);
    const tl = openingTimeline('doll');
    const reveal = tl.shake + tl.split; // la poupée intérieure sort à ce tick de la chaîne
    game.selected = a.id;
    act(game, 'open');
    run(game, 1);
    game.selected = b.id;
    act(game, 'open'); // B part un tick après A
    run(game, reveal - 1);
    expect(game.table.filter((p) => p.emerging).map((p) => p.slot.index)).toEqual([1]); // A révélée, B pas encore
    run(game, 1);
    expect(game.table.filter((p) => p.emerging).map((p) => p.slot.index)).toEqual([1, 2]);
    // On retient « vendre » pour la poupée intérieure de B ; la fin de la chaîne A ne la consomme pas.
    const bInner = game.table.find((p) => p.emerging && p.slot.index === 2)!;
    game.selected = bInner.id;
    run(game, READ_GUARD);
    expect(act(game, 'sell')).toBe('held');
    expect(game.pending).toBe('sell');
    expect(game.pendingFor).toBe(bInner.id);
    run(game, tl.total - reveal - READ_GUARD - 1); // la chaîne A finit
    expect(game.table.some((p) => p.slot.index === 1 && !p.emerging)).toBe(true);
    expect(game.pending).toBe('sell'); // destiné à B : A ne le prend pas
    run(game, 1); // la chaîne B finit : l'appui retenu est joué sur SA poupée
    expect(game.pending).toBeNull();
    expect(game.pendingFor).toBeNull();
    const selling = activePhases(game).find((phase) => phase.kind === 'selling');
    expect(selling?.slot.index).toBe(2);
  });

  it('la poupée à ouvrir posée hors du socle libère le socle : la suivante peut y glisser pendant qu’elle s’anime', () => {
    const game = createGame(1, { owned: [GUARD_ID, TWO_HANDS_ID] });
    clearBench(game);
    const a = putAtSocle(game, coins(1));
    grabPlaced(game, a.id);
    moveGrab(game, 1, 1.4);
    dropGrab(game);
    game.selected = a.id;
    expect(act(game, 'open')).toBe('executed');
    expect(game.phase.kind === 'opening' && game.phase.x === 1).toBe(true);
    // Le socle est libre : la poupée qui arrive s'y pose pendant l'ouverture.
    run(game, ticksFor(DURATIONS.startDeliver) + 2);
    expect(game.table.some((p) => atSocle(p))).toBe(true);
    expect(game.phase.kind).toBe('opening');
  });
});

describe('Secouer (R3)', () => {
  const owned = (): Game => {
    const game = bench([SHAKE_ID]);
    return game;
  };

  it('sans R3 : sans effet', () => {
    const game = bench();
    putAtSocle(game, coins(1, 10, 2));
    expect(canShake(game)).toBe(false);
    expect(shake(game)).toBe(false);
  });

  it('dure SHAKE.seconds ; pendant le geste, ni vendre ni ouvrir ; ensuite « ça sonne » ou « silence »', () => {
    const cases: [Slot, 'sound' | 'silence'][] = [
      [coins(1, 10, 2), 'sound'],
      [empty(2, 2), 'silence'],
      [
        { index: 3, doll: { layer: 2, note: 3, content: { kind: 'trap', amount: num(5) } } },
        'sound',
      ],
      [
        {
          index: 4,
          doll: {
            layer: 2,
            note: 3,
            content: { kind: 'doll', doll: { layer: 3, note: 3, content: { kind: 'empty' } } },
          },
        },
        'sound',
      ],
    ];
    for (const [slot, expected] of cases) {
      const game = owned();
      const placed = putAtSocle(game, slot);
      expect(canShake(game)).toBe(true);
      expect(shake(game)).toBe(true);
      expect(isShaking(game, placed)).toBe(true);
      expect(shakeResult(game)).toBeNull();
      expect(canShake(game)).toBe(false); // déjà en cours
      expect(act(game, 'sell')).toBe('ignored'); // la poupée est dans les mains
      run(game, ticksFor(SHAKE.seconds) - 1);
      expect(shakeResult(game)).toBeNull();
      step(game);
      expect(isShaking(game, placed)).toBe(false);
      expect(shakeResult(game)).toBe(expected);
      expect(canShake(game)).toBe(false); // une fois suffit
      expect(act(game, 'sell')).toBe('executed');
    }
  });

  it('jamais le cœur, jamais une Grande, jamais avant 0,25 s de lecture', () => {
    const game = owned();
    putAtSocle(game, coins(1, 10, 5));
    expect(canShake(game)).toBe(false); // le cœur ne se secoue pas
    const grande = putAtSocle(game, { ...coins(-1, 10, 2), scale: num(96) });
    expect(grande.slot.scale).toBeDefined();
    expect(canShake(game)).toBe(false);
    putAtSocle(game, coins(2, 10, 2), 0);
    expect(canShake(game)).toBe(false);
    run(game, READ_GUARD);
    expect(canShake(game)).toBe(true);
  });

  it('on peut secouer pendant qu’une autre poupée s’anime (aucune phase ne change)', () => {
    const game = owned();
    const a = putAt(game, coins(1), SOCLE.x, SOCLE.z);
    const b = putAt(game, coins(2, 10, 3), 1, 1.2);
    game.selected = a.id;
    act(game, 'open');
    const phase = game.phase;
    game.selected = b.id;
    expect(canShake(game)).toBe(true);
    expect(shake(game)).toBe(true);
    expect(game.phase).toBe(phase);
  });

  it('commandes : la touche S secoue, R garde ; manette : gâchette gauche secoue, Y garde', () => {
    expect(commandForKey('KeyS', false)).toBe('shake');
    expect(commandForKey('KeyR', false)).toBe('keep');
    expect(PAD_PRESS.get(PAD.buttons.shake)).toBe('shake');
    expect(PAD_PRESS.get(PAD.buttons.keep)).toBe('keep');
    const game = owned();
    putAtSocle(game, coins(1, 10, 2));
    perform(game, 'shake');
    expect(isShaking(game, game.table[0]!)).toBe(true);
    expect(COUNTER.x).toBeGreaterThan(0);
  });
});
