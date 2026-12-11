// Corrections du critique, étape 9 : ranger et céder laissent une trace dans le journal des effets du core
// (`Game.showcaseLog`), d'où le rendu et le son tirent le glissé, l'impact, le « +1 copeau » et les pièces de la cession.
import { describe, expect, it } from 'vitest';
import { collectorGain, vitrineCopeaux } from '../src/core/collection.ts';
import {
  cede,
  createGame,
  dropGrab,
  grabPlaced,
  moveGrab,
  perform,
  SHOWCASE_LOG_MAX,
  store,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { NOTES, VITRINE } from '../src/data/balance.ts';
import { COLLECTOR_ID, VITRINE_ID } from '../src/data/tree.ts';
import { VITRINE_CASES } from '../src/data/workbench.ts';
import { clearBench, putAt, putAtSocle } from './helpers.ts';

const SUPERBE = NOTES.length;
const slot = (layer: number, note: number = SUPERBE): Slot => ({
  index: 1,
  doll: { layer, note, content: { kind: 'empty' } },
});

function bench(): Game {
  const game = createGame(1, { owned: [VITRINE_ID, COLLECTOR_ID] });
  clearBench(game);
  game.belt.length = 0;
  game.lastDepartTick = 1e9;
  return game;
}

describe('journal des effets de la vitrine : ranger', () => {
  it('une partie neuve n’a aucun événement', () => {
    const game = createGame(1);
    expect(game.showcaseLog).toEqual([]);
    expect(game.showcaseSeq).toBe(0);
  });

  it('ranger (touche E) note la couche, le tick, la place de la poupée et +1 copeau', () => {
    const game = bench();
    const placed = putAt(game, slot(3), 1.2, -0.7);
    game.tick = 40;
    expect(store(game)).toBe(true);
    expect(game.showcaseLog).toHaveLength(1);
    expect(game.showcaseLog[0]).toEqual({
      seq: 1,
      kind: 'store',
      layer: 3,
      tick: 40,
      fromX: placed.x,
      fromZ: placed.z,
      held: false,
      copeaux: VITRINE.perCase,
      gain: null,
      completed: false,
    });
    expect(game.showcaseSeq).toBe(1);
  });

  it('glisser sur la vitrine : le glissé part d’où la main a lâché la poupée, pas du socle', () => {
    const game = bench();
    const p = putAtSocle(game, slot(2));
    grabPlaced(game, p.id);
    const c = VITRINE_CASES[1]!;
    moveGrab(game, c.x, c.z);
    const held = { x: game.table[0]!.x, z: game.table[0]!.z };
    expect(held.x).not.toBe(0); // la poupée tenue a quitté le socle (collée au bord du feutre)
    expect(dropGrab(game)).toBe(true);
    const event = game.showcaseLog[0]!;
    expect(event.kind).toBe('store');
    expect(event.held).toBe(true);
    expect({ x: event.fromX, z: event.fromZ }).toEqual(held);
  });

  it('un rangement refusé n’écrit rien', () => {
    const game = bench();
    putAtSocle(game, slot(2, SUPERBE - 1)); // une Belle
    expect(store(game)).toBe(false);
    game.vitrine[1] = true;
    putAtSocle(game, slot(2)); // case déjà pleine
    expect(store(game)).toBe(false);
    expect(game.showcaseLog).toEqual([]);
    expect(game.showcaseSeq).toBe(0);
  });

  it('la 5e Superbe complète la vitrine : le bonus fait partie du gain en copeaux', () => {
    const game = bench();
    for (let layer = 1; layer <= 4; layer++) {
      putAtSocle(game, slot(layer));
      store(game);
    }
    expect(game.showcaseLog.every((e) => !e.completed && e.copeaux === VITRINE.perCase)).toBe(true);
    putAtSocle(game, slot(5));
    store(game);
    const last = game.showcaseLog.at(-1)!;
    expect(last.completed).toBe(true);
    expect(last.copeaux).toBe(VITRINE.perCase + VITRINE.fullBonus);
    expect(game.showcaseLog.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5]);
  });

  it('perform(store) passe par le même chemin', () => {
    const game = bench();
    putAtSocle(game, slot(4));
    perform(game, 'store');
    expect(game.showcaseLog[0]?.layer).toBe(4);
  });
});

describe('journal des effets de la vitrine : céder', () => {
  function withOffer(layer: number): Game {
    const game = bench();
    game.vitrine[layer - 1] = true;
    game.collector.offer = { layer, remaining: 8 };
    return game;
  }

  it('céder note la couche, le montant versé, la case vidée et −1 copeau', () => {
    const game = withOffer(3);
    game.tick = 77;
    expect(cede(game)).toBe(true);
    expect(game.showcaseLog).toHaveLength(1);
    const event = game.showcaseLog[0]!;
    expect(event.kind).toBe('cede');
    expect(event.layer).toBe(3);
    expect(event.tick).toBe(77);
    expect(event.gain?.toNumber()).toBe(collectorGain(3).toNumber());
    expect(event.copeaux).toBe(-VITRINE.perCase);
    expect({ x: event.fromX, z: event.fromZ }).toEqual(VITRINE_CASES[2]);
    expect(game.vitrine[2]).toBe(false);
  });

  it('céder dans une vitrine pleine rend aussi le bonus', () => {
    const game = withOffer(5);
    game.vitrine.fill(true);
    cede(game);
    expect(game.showcaseLog[0]!.copeaux).toBe(-(VITRINE.perCase + VITRINE.fullBonus));
    expect(vitrineCopeaux(game.vitrine)).toBe(4 * VITRINE.perCase);
  });

  it('une cession refusée n’écrit rien', () => {
    const game = bench();
    expect(cede(game)).toBe(false);
    game.collector.offer = { layer: 2, remaining: 4 };
    expect(cede(game)).toBe(false); // la case 2 est vide
    expect(game.showcaseLog).toEqual([]);
  });
});

describe('journal des effets de la vitrine : taille', () => {
  it('ne garde que les SHOWCASE_LOG_MAX plus récents, `seq` continue', () => {
    const game = bench();
    for (let i = 0; i < SHOWCASE_LOG_MAX + 3; i++) {
      game.vitrine[0] = false;
      putAtSocle(game, slot(1));
      store(game);
    }
    expect(game.showcaseLog).toHaveLength(SHOWCASE_LOG_MAX);
    expect(game.showcaseSeq).toBe(SHOWCASE_LOG_MAX + 3);
    expect(game.showcaseLog[0]!.seq).toBe(4);
    expect(game.showcaseLog.at(-1)!.seq).toBe(SHOWCASE_LOG_MAX + 3);
  });
});
