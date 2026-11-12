// L'établi (étape 7) : règle d'arrivée, une ouverture à la fois, gestes (souris, clavier, manette), sélection, comptoir.
import { describe, expect, it } from 'vitest';
import { clampToFelt, inCounter, keyStep, snapToTargets, spotAt } from '../src/core/bench.ts';
import {
  act,
  atSocle,
  closedAhead,
  createGame,
  departWait,
  grabPlaced,
  heldByFelt,
  kindOf,
  perform,
  readableSlot,
  selectables,
  step,
  targetPlaced,
  ticksFor,
  type Command,
  type Game,
} from '../src/core/game.ts';
import { DELIVERY } from '../src/data/balance.ts';
import { DURATIONS } from '../src/data/feel.ts';
import { COUNTER, FELT, GESTURES, PAD, SOCLE } from '../src/data/workbench.ts';
import { commandForKey } from '../src/input/controls.ts';
import {
  deadZone,
  EMPTY_PAD,
  padCommands,
  PAD_PRESS,
  type PadFrame,
} from '../src/input/gamepad.ts';
import { createGestures } from '../src/input/gestures.ts';
import { enqueue } from '../src/input/queue.ts';
import { UI_HINT } from '../src/data/ui.ts';
import { GUARD, putAt, putAtSocle, readyToAct, run } from './helpers.ts';

const A = ticksFor(DELIVERY.intervalSeconds);

/** Un joueur : à chaque tick, `play` agit ; on relève chaque départ (poupées fermées avant lui, écart avec le précédent). */
function watch(
  game: Game,
  ticks: number,
  play: (g: Game) => void,
): { maxBefore: number; maxNow: number; minGap: number; departs: number } {
  let last = game.nextIndex;
  let lastDepart = game.lastDepartTick;
  let maxBefore = 0;
  let maxNow = 0;
  let minGap = Infinity;
  let departs = 0;
  for (let i = 0; i < ticks; i++) {
    play(game);
    const before = closedAhead(game);
    step(game);
    maxNow = Math.max(maxNow, closedAhead(game));
    if (game.nextIndex !== last) {
      last = game.nextIndex;
      departs++;
      maxBefore = Math.max(maxBefore, before);
      minGap = Math.min(minGap, game.lastDepartTick - lastDepart);
      lastDepart = game.lastDepartTick;
    }
  }
  return { maxBefore, maxNow, minGap, departs };
}

const seller = (g: Game): void => {
  if (g.tick % 4 === 0) act(g, 'sell');
};
const hammer = (g: Game): void => {
  if (g.tick % 3 === 0) act(g, 'open');
};
const idler = (): void => undefined;

describe('règle d’arrivée', () => {
  it('au plus 1 poupée fermée devant soi hors celle qui arrive, quel que soit le joueur', () => {
    for (const play of [seller, hammer, idler]) {
      const game = createGame(3);
      const r = watch(game, 20 * 180, play);
      expect(r.maxBefore).toBeLessThanOrEqual(DELIVERY.maxClosedAhead);
      // En comptant celle qui arrive : au plus 1 de plus.
      expect(r.maxNow).toBeLessThanOrEqual(DELIVERY.maxClosedAhead + 1);
      expect(r.departs).toBeGreaterThan(0);
    }
  });

  it('écart entre deux départs ≥ A, même quand le joueur va plus vite que le tapis', () => {
    for (const play of [seller, hammer]) {
      const game = createGame(4);
      const r = watch(game, 20 * 180, play);
      expect(r.minGap).toBeGreaterThanOrEqual(A);
    }
    expect(A).toBe(80);
  });

  it('marteleur au socle : une poupée toutes les A secondes, sans file', () => {
    const game = createGame(5);
    const r = watch(game, 20 * 120, hammer);
    // 120 s / 4 s = 30 poupées, la 1re arrive plus tôt.
    expect(game.dollsPlaced).toBeGreaterThanOrEqual(29);
    expect(game.dollsPlaced).toBeLessThanOrEqual(31);
    expect(r.minGap).toBe(A);
  });

  it('une poupée fermée laissée sur le feutre retient la suivante, et l’établi le dit', () => {
    const game = createGame(6);
    readyToAct(game);
    // On la déplace sur le feutre sans l'ouvrir, puis on attend : la suivante arrive, on la joue, mais la 3e attend.
    const first = targetPlaced(game)!;
    grabPlaced(game, first.id);
    perform(game, { kind: 'move', x: 1.0, z: 2.0 });
    perform(game, 'drop');
    expect(first.x).toBeCloseTo(1.0);
    expect(atSocle(first)).toBe(false);
    run(game, A + 2 * ticksFor(DURATIONS.deliver));
    // Une poupée fermée sur le feutre + une au socle = 2 devant soi : plus aucun départ.
    expect(game.table.length).toBe(2);
    expect(closedAhead(game)).toBe(2);
    const departed = game.nextIndex;
    run(game, A * 3);
    expect(game.nextIndex).toBe(departed);
    expect(heldByFelt(game)).toBe(true);
    // On vend celle du socle : il reste 1 poupée fermée (celle du feutre), la suivante part aussitôt.
    perform(game, { kind: 'select', id: game.table.find((p) => atSocle(p))!.id });
    act(game, 'sell');
    expect(game.table.some((p) => atSocle(p))).toBe(false);
    run(game, 1);
    expect(game.nextIndex).toBe(departed + 1);
    expect(heldByFelt(game)).toBe(false);
  });

  it('sans poupée laissée, aucun message de retenue ; le départ attend A après le précédent', () => {
    const game = createGame(7);
    run(game, ticksFor(DURATIONS.startDeliver) + 1);
    expect(heldByFelt(game)).toBe(false);
    expect(departWait(game)).toBeGreaterThan(0);
  });

  it('si le socle est occupé, la poupée arrivée attend derrière et glisse en g dès qu’il se libère', () => {
    const game = createGame(8);
    readyToAct(game);
    // Le joueur ne fait rien : la 2e poupée arrive au bout du tapis et attend.
    run(game, A + 2);
    const waiting = game.belt[0]!;
    expect(waiting.waited).toBe(true);
    expect(waiting.glide).toBe(0);
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    // Le socle vient de se libérer : elle glisse (g = 0,3 s) puis se pose.
    expect(game.belt[0]!.glide).toBeGreaterThan(0);
    run(game, ticksFor(DELIVERY.glideSeconds));
    expect(game.belt.length).toBeLessThanOrEqual(1);
    expect(readableSlot(game)!.index).toBe(1);
  });

  it('la Grande ne compte pas parmi les poupées fermées devant soi', () => {
    const game = createGame(9);
    readyToAct(game);
    const before = closedAhead(game);
    game.belt.unshift({
      slot: { ...game.belt[0]!.slot, index: -1, scale: game.money },
      duration: 0,
      ticks: 0,
      waited: true,
      glide: 0,
      glideTotal: 12,
    });
    expect(closedAhead(game)).toBe(before);
  });

  it('20 ouvertures de suite au socle, sans jamais déplacer une poupée', () => {
    const game = createGame(11);
    let chains = 0;
    let moved = false;
    while (chains < 20 && game.tick < 20 * 600) {
      step(game);
      const target = targetPlaced(game);
      if (game.phase.kind === 'idle' && target !== null && !target.emerging) {
        if (!atSocle(target)) moved = true;
        if (act(game, 'open') === 'executed' && target.slot.doll.layer === 1) chains++;
      }
      if (game.grab !== null) moved = true;
    }
    expect(chains).toBe(20);
    expect(moved).toBe(false);
  });
});

describe('une ouverture à la fois', () => {
  it('ordonner d’ouvrir une AUTRE poupée pendant une ouverture est refusé', () => {
    const game = createGame(12);
    readyToAct(game);
    const other = putAt(game, { index: 90, doll: game.table[0]!.slot.doll }, 1.0, 2.0);
    expect(act(game, 'open')).toBe('executed'); // la poupée du socle
    expect(game.phase.kind).toBe('opening');
    const phase = game.phase;
    perform(game, { kind: 'select', id: other.id });
    expect(act(game, 'open')).toBe('busy');
    expect(act(game, 'sell')).toBe('busy');
    expect(game.lastRefusal?.id).toBe(other.id);
    expect(game.phase).toBe(phase); // rien n'a changé
    expect(game.table.includes(other)).toBe(true);
  });

  it('sur la poupée intérieure de la chaîne en cours, l’appui est retenu', () => {
    const game = createGame(13);
    readyToAct(game);
    putAt(game, { index: 91, doll: game.table[0]!.slot.doll }, 1.0, 2.0);
    // Une poupée qui en contient une.
    game.table[0]!.slot = {
      index: 0,
      doll: {
        layer: 1,
        note: 3,
        content: { kind: 'doll', doll: { layer: 2, note: 3, content: { kind: 'empty' } } },
      },
    };
    act(game, 'open');
    while (readableSlot(game) === null || targetPlaced(game)!.slot.index !== 0) step(game);
    run(game, GUARD);
    expect(act(game, 'sell')).toBe('held');
    expect(game.lastRefusal).toBeNull();
  });

  it('une ouverture n’empêche pas de sélectionner, de regarder ni de déplacer les autres poupées', () => {
    const game = createGame(14);
    readyToAct(game);
    const other = putAt(game, { index: 92, doll: game.table[0]!.slot.doll }, 1.0, 2.0);
    act(game, 'open');
    perform(game, { kind: 'select', id: other.id });
    expect(game.selected).toBe(other.id);
    expect(grabPlaced(game, other.id)).toBe(true);
    perform(game, { kind: 'move', x: 0.5, z: -1.0 });
    perform(game, 'drop');
    expect(other.z).toBeCloseTo(-1.0);
  });
});

describe('sélection', () => {
  it('par défaut la poupée du socle ; Tab et Maj+Tab font le tour ; elle revient au socle en fin de chaîne', () => {
    const game = createGame(15);
    readyToAct(game);
    const socle = game.table[0]!;
    const a = putAt(game, socle.slot, 1.0, 1.0);
    const b = putAt(game, socle.slot, 2.0, 2.0);
    expect(targetPlaced(game)).toBe(socle);
    perform(game, 'selectNext');
    expect(targetPlaced(game)).toBe(a);
    perform(game, 'selectNext');
    expect(targetPlaced(game)).toBe(b);
    perform(game, 'selectNext');
    expect(targetPlaced(game)).toBe(socle);
    perform(game, 'selectPrev');
    expect(targetPlaced(game)).toBe(b);
    // Vendre la poupée choisie : la sélection revient au socle à la fin de la chaîne.
    act(game, 'sell');
    run(game, ticksFor(DURATIONS.sell));
    expect(game.selected).toBeNull();
    expect(targetPlaced(game)).toBe(socle);
    expect(selectables(game).map((p) => p.id)).toEqual([socle.id, a.id]);
  });

  it('vendre, ouvrir, loupe et peinture visent la poupée sélectionnée', () => {
    const game = createGame(16);
    readyToAct(game);
    const socle = game.table[0]!;
    const other = putAt(game, { index: 77, doll: socle.slot.doll }, 1.0, 1.0);
    perform(game, { kind: 'select', id: other.id });
    act(game, 'sell');
    expect(game.phase.kind === 'selling' && game.phase.slot.index).toBe(77);
    expect(game.table.includes(socle)).toBe(true);
  });
});

describe('geste, touche et bouton de manette donnent le même état', () => {
  /** Une partie où la poupée du socle est prête, avec ses commandes jouées une par une. */
  const fresh = (): Game => {
    const game = createGame(20);
    readyToAct(game);
    return game;
  };
  const play = (game: Game, commands: Command[], ticksBetween = 1): void => {
    for (const c of commands) {
      perform(game, c);
      run(game, ticksBetween);
    }
  };
  const snapshot = (game: Game): string =>
    JSON.stringify({
      phase: game.phase.kind,
      slot: game.phase.kind === 'idle' ? null : game.phase.slot.index,
      x: game.phase.kind === 'idle' ? null : game.phase.x,
      z: game.phase.kind === 'idle' ? null : game.phase.z,
      table: game.table.map((p) => [p.slot.index, p.x, p.z]),
      money: game.money.toString(),
    });

  /** Une souris fictive : la poupée n°1 du socle est sous le curseur à (100, 100), le feutre = pixels / 100. */
  const mouse = (game: Game): ReturnType<typeof createGestures> =>
    createGestures({
      pick: (px, py) => {
        const p = game.table.find(
          (d) => Math.abs(d.x * 100 - px) < 40 && Math.abs(d.z * 100 - py) < 40,
        );
        return p === undefined ? null : { id: p.id, x: p.x, z: p.z };
      },
      toFelt: (px, py) => ({ x: px / 100, z: py / 100 }),
      dispatch: (c) => perform(game, c),
    });

  it('ouvrir : double-clic, Espace, bouton A', () => {
    const viaMouse = fresh();
    const m = mouse(viaMouse);
    m.down(0, 0, 1000);
    m.up();
    m.down(0, 0, 1000 + GESTURES.doubleClickMs - 1);
    m.up();
    const viaKey = fresh();
    perform(viaKey, commandForKey('Space', false)!);
    const viaPad = fresh();
    for (const c of padCommands(EMPTY_PAD, pad({ [PAD.buttons.open]: true }))) perform(viaPad, c);
    expect(viaKey.phase.kind).toBe('opening');
    expect(snapshot(viaMouse)).toBe(snapshot(viaKey));
    expect(snapshot(viaPad)).toBe(snapshot(viaKey));
  });

  it('un double-clic trop lent est deux clics : rien ne s’ouvre', () => {
    const game = fresh();
    const m = mouse(game);
    m.down(0, 0, 1000);
    m.up();
    m.down(0, 0, 1000 + GESTURES.doubleClickMs + 1);
    m.up();
    expect(game.phase.kind).toBe('idle');
    expect(game.selected).not.toBeNull();
  });

  it('vendre : glisser sur le comptoir, V, bouton X', () => {
    const viaMouse = fresh();
    const m = mouse(viaMouse);
    m.down(0, 0, 1);
    m.move(100, 0);
    m.move(COUNTER.x * 100, COUNTER.z * 100);
    m.up();
    const viaKey = fresh();
    perform(viaKey, commandForKey('KeyV', false)!);
    const viaPad = fresh();
    for (const c of padCommands(EMPTY_PAD, pad({ [PAD.buttons.sell]: true }))) perform(viaPad, c);
    expect(viaMouse.phase.kind).toBe('selling');
    expect(viaKey.phase.kind).toBe('selling');
    // Même vente (même poupée, même gain) ; seul l'endroit change : au comptoir pour la souris.
    const gain = (g: Game): string => (g.phase.kind === 'selling' ? g.phase.gain.toString() : '');
    expect(gain(viaMouse)).toBe(gain(viaKey));
    expect(gain(viaPad)).toBe(gain(viaKey));
    run(viaMouse, ticksFor(DURATIONS.sell));
    run(viaKey, ticksFor(DURATIONS.sell));
    expect(viaMouse.money.toString()).toBe(viaKey.money.toString());
  });

  it('vendre au comptoir : souris, Entrée + flèches + Entrée, gâchette + stick', () => {
    const viaMouse = fresh();
    const m = mouse(viaMouse);
    m.down(0, 0, 1);
    m.move(150, 0);
    m.move(COUNTER.x * 100, COUNTER.z * 100);
    m.up();
    const viaKey = fresh();
    const enter = commandForKey('Enter', false)!;
    const right = commandForKey('ArrowRight', false)!;
    play(viaKey, [enter, right, right, enter]);
    const viaPad = fresh();
    for (const c of padCommands(EMPTY_PAD, pad({ [PAD.buttons.grab]: true }))) perform(viaPad, c);
    perform(viaPad, { kind: 'push', x: 1, z: 0 });
    run(viaPad, 14);
    for (const c of padCommands(pad({ [PAD.buttons.grab]: true }), EMPTY_PAD)) perform(viaPad, c);
    for (const g of [viaMouse, viaKey, viaPad]) {
      expect(g.phase.kind).toBe('selling');
      expect(g.phase.kind === 'selling' && g.phase.x).toBe(COUNTER.x);
      expect(g.phase.kind === 'selling' && g.phase.z).toBe(COUNTER.z);
    }
    expect(snapshot(viaMouse)).toBe(snapshot(viaKey));
    expect(snapshot(viaPad)).toBe(snapshot(viaKey));
  });

  it('déplacer sur le feutre : la poupée reste exactement là où on la lâche', () => {
    const viaMouse = fresh();
    const m = mouse(viaMouse);
    m.down(0, 0, 1);
    m.move(0, 10); // sous le seuil de 6 px ? non : 10 px
    m.move(80, 200);
    m.up();
    expect(viaMouse.table[0]!.x).toBeCloseTo(0.8);
    expect(viaMouse.table[0]!.z).toBeCloseTo(2.0);
    expect(viaMouse.phase.kind).toBe('idle');
  });

  it('en dessous de 6 px c’est un clic, pas un déplacement', () => {
    const game = fresh();
    const m = mouse(game);
    m.down(0, 0, 1);
    m.move(GESTURES.dragThresholdPx - 1, 0);
    m.up();
    expect(game.grab).toBeNull();
    expect(game.table[0]!.x).toBe(SOCLE.x);
  });

  it('hors de l’établi, ou Échap : la poupée revient', () => {
    const game = fresh();
    const m = mouse(game);
    m.down(0, 0, 1);
    m.move(100, 100);
    m.move(5000, 5000);
    m.up();
    expect(atSocle(game.table[0]!)).toBe(true);
    // Échap pendant la saisie au clavier.
    perform(game, 'grabToggle');
    perform(game, 'right');
    perform(game, 'right');
    expect(game.table[0]!.x).toBeGreaterThan(1);
    perform(game, commandForKey('Escape', false)!);
    expect(game.grab).toBeNull();
    expect(atSocle(game.table[0]!)).toBe(true);
  });

  it('en mode saisie, les flèches ne vendent ni n’ouvrent', () => {
    const game = fresh();
    perform(game, 'grabToggle');
    perform(game, 'left');
    perform(game, 'right');
    expect(game.phase.kind).toBe('idle');
    expect(game.grab).not.toBeNull();
    // Hors saisie, ← vend et → ouvre.
    perform(game, 'cancel');
    perform(game, 'right');
    expect(game.phase.kind).toBe('opening');
  });

  it('lâcher sur le socle occupé annule ; vente refusée (main occupée) annule', () => {
    const game = fresh();
    const other = putAt(game, game.table[0]!.slot, 1.5, 1.5);
    grabPlaced(game, other.id);
    perform(game, { kind: 'move', x: 0.2, z: 0.1 }); // dans le rayon du socle, occupé
    perform(game, 'drop');
    expect(other.x).toBe(1.5);
    expect(other.z).toBe(1.5);
    // Main occupée : vendre au comptoir est refusé, la poupée revient.
    const socle = game.table[0]!;
    perform(game, { kind: 'select', id: socle.id });
    act(game, 'open');
    expect(game.phase.kind).toBe('opening');
    grabPlaced(game, other.id);
    perform(game, { kind: 'move', x: COUNTER.x, z: COUNTER.z });
    perform(game, 'drop');
    expect(other.x).toBe(1.5);
    expect(game.lastRefusal).not.toBeNull();
  });
});

describe('table des actions de la manette', () => {
  it('chaque bouton de la table envoie sa commande, une seule fois par appui', () => {
    expect(PAD_PRESS.get(PAD.buttons.open)).toBe('open');
    expect(PAD_PRESS.get(PAD.buttons.sell)).toBe('sell');
    expect(PAD_PRESS.get(PAD.buttons.cancel)).toBe('cancel');
    expect(PAD_PRESS.get(PAD.buttons.selectPrev)).toBe('selectPrev');
    expect(PAD_PRESS.get(PAD.buttons.selectNext)).toBe('selectNext');
    expect(PAD_PRESS.get(PAD.buttons.peek)).toBe('peek');
    expect(PAD_PRESS.get(PAD.buttons.paint)).toBe('paint');
    expect(PAD_PRESS.get(PAD.buttons.grande)).toBe('buyGrande');
    for (const [index, command] of PAD_PRESS) {
      const down = pad({ [index]: true });
      expect(padCommands(EMPTY_PAD, down)).toEqual([command]);
      expect(padCommands(down, down)).toEqual([]); // maintenu : rien de plus
      expect(padCommands(down, EMPTY_PAD)).toEqual([]); // relâché : rien
    }
  });

  it('gâchette droite : saisit à l’appui, déplace avec le stick, pose au relâchement', () => {
    const held = pad({ [PAD.buttons.grab]: true });
    expect(padCommands(EMPTY_PAD, held)).toEqual(['grabSelected', { kind: 'push', x: 0, z: 0 }]);
    const tilted = { ...held, stickX: 1, stickY: -1 };
    expect(padCommands(held, tilted)).toEqual([{ kind: 'push', x: 1, z: -1 }]);
    expect(padCommands(tilted, tilted)).toEqual([]);
    expect(padCommands(tilted, EMPTY_PAD)).toEqual(['drop']);
    // Sans la gâchette, le stick ne fait rien.
    expect(padCommands(EMPTY_PAD, { ...EMPTY_PAD, stickX: 1 })).toEqual([]);
  });

  it('zone morte du stick', () => {
    expect(deadZone(PAD.deadZone - 0.01)).toBe(0);
    expect(deadZone(1)).toBe(1);
    expect(deadZone(-1)).toBe(-1);
    expect(deadZone(0.6)).toBeGreaterThan(0);
  });
});

describe('géométrie de l’établi', () => {
  it('comptoir collé à droite du socle, dans le feutre ; l’aimant n’agit que près du comptoir', () => {
    expect(COUNTER.x - COUNTER.radius).toBeGreaterThan(SOCLE.x + SOCLE.radius);
    expect(COUNTER.x).toBeLessThan(FELT.xMax);
    expect(snapToTargets({ x: COUNTER.x + 1.0, z: 0.3 })).toEqual({ x: COUNTER.x, z: COUNTER.z });
    const far = { x: FELT.xMax, z: FELT.zMax };
    expect(snapToTargets(far)).toEqual(far);
    expect(spotAt({ x: COUNTER.x, z: COUNTER.z })).toBe('counter');
    expect(spotAt({ x: 0.2, z: 0.1 })).toBe('socle');
    expect(spotAt({ x: 1.0, z: FELT.zMax - 0.2 })).toBe('felt');
    expect(spotAt({ x: 99, z: 0 })).toBe('outside');
    expect(inCounter({ x: COUNTER.x + COUNTER.radius + 0.01, z: 0 })).toBe(false);
    expect(clampToFelt({ x: 99, z: -99 })).toEqual({ x: FELT.xMax, z: FELT.zMin });
  });

  it('le pas de flèche vaut 1/8 du feutre', () => {
    const step8 = keyStep();
    expect(step8.x * GESTURES.keyStepDivisions).toBeCloseTo(FELT.xMax - FELT.xMin);
    expect(step8.z * GESTURES.keyStepDivisions).toBeCloseTo(FELT.zMax - FELT.zMin);
  });

  it('une poupée posée reste où elle est : aucun poste, aucun aimant hors du comptoir', () => {
    const game = createGame(21);
    readyToAct(game);
    const p = game.table[0]!;
    grabPlaced(game, p.id);
    perform(game, { kind: 'move', x: FELT.xMax - 0.4, z: FELT.zMin + 0.3 });
    perform(game, 'drop');
    expect([p.x, p.z]).toEqual([FELT.xMax - 0.4, FELT.zMin + 0.3]);
    expect(kindOf(game)).toBe('choice');
  });
});

/** Une image de manette : les boutons appuyés (par indice). */
function pad(buttons: Record<number, boolean>): PadFrame {
  const pressed: boolean[] = [];
  for (const [index, value] of Object.entries(buttons)) pressed[Number(index)] = value;
  return { pressed, stickX: 0, stickY: 0 };
}

// Un test d'usage : putAtSocle sert aux autres fichiers de tests, on s'assure ici qu'il vide bien l'établi.
describe('aides de test', () => {
  it('putAtSocle remplace l’établi', () => {
    const game = createGame(22);
    readyToAct(game);
    const slot = game.table[0]!.slot;
    putAt(game, slot, 2, 2);
    putAtSocle(game, slot);
    expect(game.table.length).toBe(1);
    expect(atSocle(game.table[0]!)).toBe(true);
  });
});

describe('stick de la manette et socle comme cible', () => {
  it('perform push règle la vitesse de la poupée saisie ; sans saisie il ne fait rien', () => {
    const game = createGame(30);
    readyToAct(game);
    perform(game, { kind: 'push', x: 1, z: 0 });
    expect(game.grab).toBeNull();
    perform(game, 'grabSelected');
    perform(game, { kind: 'push', x: 0.5, z: -1 });
    expect(game.grab!.vx).toBe(0.5);
    expect(game.grab!.vz).toBe(-1);
  });

  it('advanceGrab : à chaque tick la poupée avance de vitesse × PAD.stickSpeed × largeur du feutre / 20', () => {
    const game = createGame(31);
    readyToAct(game);
    perform(game, 'grabSelected');
    perform(game, { kind: 'push', x: 1, z: 0 });
    const width = FELT.xMax - FELT.xMin;
    run(game, 4);
    expect(game.grab!.rawX).toBeCloseTo(SOCLE.x + (4 * PAD.stickSpeed * width) / 20, 6);
    expect(game.grab!.rawZ).toBeCloseTo(SOCLE.z, 6);
    // Stick au repos : la poupée ne bouge plus.
    perform(game, { kind: 'push', x: 0, z: 0 });
    const x = game.grab!.rawX;
    run(game, 3);
    expect(game.grab!.rawX).toBe(x);
    // Le stick vers le bas avance en profondeur (z), jusqu'au bord du feutre au plus.
    perform(game, { kind: 'push', x: 0, z: 1 });
    run(game, 400);
    expect(game.grab!.rawZ).toBe(FELT.zMax);
  });

  it('lâcher dans le rayon du socle libre : la poupée se pose au centre ; occupé : elle revient', () => {
    const game = createGame(32);
    readyToAct(game);
    const socle = game.table[0]!;
    // La poupée du socle va sur le feutre, puis revient près du socle (libre) : elle se pose au centre.
    grabPlaced(game, socle.id);
    perform(game, { kind: 'move', x: FELT.xMax - 0.5, z: FELT.zMax - 0.5 });
    perform(game, 'drop');
    expect(atSocle(socle)).toBe(false);
    grabPlaced(game, socle.id);
    perform(game, { kind: 'move', x: SOCLE.x + 0.4, z: SOCLE.z - 0.3 });
    perform(game, 'drop');
    expect([socle.x, socle.z]).toEqual([SOCLE.x, SOCLE.z]);
    // Une autre poupée lâchée sur le socle occupé revient où elle était.
    const other = putAt(game, socle.slot, FELT.xMax - 0.5, FELT.zMax - 0.5);
    grabPlaced(game, other.id);
    perform(game, { kind: 'move', x: SOCLE.x + 0.4, z: SOCLE.z });
    perform(game, 'drop');
    expect([other.x, other.z]).toEqual([FELT.xMax - 0.5, FELT.zMax - 0.5]);
  });
});

describe('file des appuis', () => {
  it('une file pleine perd les appuis ordinaires mais jamais drop, cancel, grabSelected ni grabToggle', () => {
    const queue: Command[] = [];
    for (let i = 0; i < 8; i++) expect(enqueue(queue, 'open', 8)).toBe(true);
    expect(enqueue(queue, 'sell', 8)).toBe(false);
    expect(enqueue(queue, 'peek', 8)).toBe(false);
    for (const c of ['drop', 'cancel', 'grabSelected', 'grabToggle'] as const) {
      expect(enqueue(queue, c, 8)).toBe(true);
      expect(queue[queue.length - 1]).toBe(c);
    }
    expect(queue.length).toBe(12);
  });

  it('un déplacement ou un stick remplace le précédent au lieu de remplir la file', () => {
    const queue: Command[] = ['open'];
    enqueue(queue, { kind: 'move', x: 1, z: 1 }, 8);
    enqueue(queue, { kind: 'move', x: 2, z: 2 }, 8);
    enqueue(queue, { kind: 'push', x: 1, z: 0 }, 8);
    enqueue(queue, { kind: 'push', x: 0, z: 0 }, 8);
    expect(queue).toEqual(['open', { kind: 'move', x: 2, z: 2 }, { kind: 'push', x: 0, z: 0 }]);
    // Même file pleine, un déplacement remplace le dernier.
    const full: Command[] = Array.from({ length: 7 }, () => 'open' as Command);
    enqueue(full, { kind: 'move', x: 1, z: 1 }, 8);
    expect(enqueue(full, { kind: 'move', x: 5, z: 5 }, 8)).toBe(true);
    expect(full.length).toBe(8);
  });
});

describe('poupée qui sort de sa chaîne et aide à l’ouverture', () => {
  /** Partie dont la poupée du socle contient une poupée, ouverte jusqu'à ce que l'intérieure soit lisible depuis 0,25 s. */
  const emerging = (): Game => {
    const game = createGame(40);
    readyToAct(game);
    game.table[0]!.slot = {
      index: 0,
      doll: {
        layer: 1,
        note: 3,
        content: {
          kind: 'doll',
          doll: { layer: 2, note: 3, content: { kind: 'empty' } },
        },
      },
    };
    act(game, 'open');
    while (!game.table.some((p) => p.emerging)) step(game);
    run(game, GUARD);
    return game;
  };
  const finish = (game: Game): string => {
    while (game.phase.kind === 'opening') step(game);
    return JSON.stringify({
      phase: game.phase.kind,
      layer: game.phase.kind === 'idle' ? null : game.phase.slot.doll.layer,
      pending: game.pending,
    });
  };

  it('un double-clic sur la poupée qui sort la vise et donne le même état qu’Espace (appui retenu)', () => {
    const viaKey = emerging();
    perform(viaKey, commandForKey('Space', false)!);
    expect(viaKey.pending).toBe('open');
    const viaMouse = emerging();
    const out = viaMouse.table.find((p) => p.emerging)!;
    // Une autre poupée est sélectionnée : le clic doit quand même viser celle qui sort.
    const other = putAt(viaMouse, out.slot, 1.5, 1.5);
    perform(viaMouse, { kind: 'select', id: other.id });
    const m = createGestures({
      pick: (px, py) => {
        const hit = [...viaMouse.table]
          .reverse()
          .find((d) => Math.abs(d.x * 100 - px) < 40 && Math.abs(d.z * 100 - py) < 40);
        return hit === undefined ? null : { id: hit.id, x: hit.x, z: hit.z };
      },
      toFelt: (px, py) => ({ x: px / 100, z: py / 100 }),
      dispatch: (c) => perform(viaMouse, c),
    });
    m.down(0, 0, 1000);
    m.up();
    m.down(0, 0, 1100);
    m.up();
    expect(viaMouse.pending).toBe('open');
    expect(viaMouse.grab).toBeNull();
    expect(finish(viaMouse)).toBe(finish(viaKey));
  });

  it('une poupée qui sort se vise mais ne se saisit pas', () => {
    const game = emerging();
    const out = game.table.find((p) => p.emerging)!;
    expect(grabPlaced(game, out.id)).toBe(false);
    perform(game, { kind: 'select', id: out.id });
    expect(targetPlaced(game)).toBe(out);
  });

  it('game.opens compte les ouvertures, pas les ventes ; l’aide se masque à UI_HINT.maxOpenings', () => {
    const game = createGame(41);
    readyToAct(game);
    expect(game.opens).toBe(0);
    act(game, 'sell');
    expect(game.opens).toBe(0);
    expect(UI_HINT.maxOpenings).toBe(3);
    let opened = 0;
    while (opened < UI_HINT.maxOpenings && game.tick < 20 * 120) {
      step(game);
      if (act(game, 'open') === 'executed') opened++;
    }
    expect(game.opens).toBe(UI_HINT.maxOpenings);
  });
});
