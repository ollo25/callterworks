// Aides communes des tests du core : poser une poupée au socle, vider l'établi, faire arriver une poupée.
import {
  step,
  targetPlaced,
  ticksFor,
  type Game,
  type Placed,
  type Slot,
} from '../src/core/game.ts';
import { INPUT } from '../src/data/feel.ts';
import { SOCLE } from '../src/data/workbench.ts';

/** Joue `ticks` ticks. */
export function run(game: Game, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game);
}

/** Vide l'établi : plus de poupée posée, main libre, rien de retenu ni de saisi, aucune sélection. */
export function clearBench(game: Game): void {
  game.table.length = 0;
  game.phase = { kind: 'idle' };
  game.selected = null;
  game.grab = null;
  game.pending = null;
}

/**
 * Pose `slot` au socle (le tapis n'est pas touché), lisible depuis `age` ticks (par défaut : bien plus que le délai de
 * lecture, l'appui est exécuté tout de suite). Remplace tout ce qui était sur l'établi.
 */
export function putAtSocle(game: Game, slot: Slot, age = 100): Placed {
  clearBench(game);
  return putAt(game, slot, SOCLE.x, SOCLE.z, age);
}

/** Ajoute `slot` sur l'établi à la place (x, z), lisible depuis `age` ticks. */
export function putAt(game: Game, slot: Slot, x: number, z: number, age = 100): Placed {
  const placed: Placed = {
    id: game.nextId++,
    slot,
    x,
    z,
    readTick: game.tick - age,
    painted: false,
    peeked: false,
    emerging: false,
  };
  game.table.push(placed);
  return placed;
}

/** Rend la poupée visée lisible depuis `age` ticks. */
export function setReadAge(game: Game, age: number): void {
  const target = targetPlaced(game);
  if (target === null) throw new Error('aucune poupée visée');
  target.readTick = game.tick - age;
}

/** Fait arriver `slot` au bout du tapis : elle se pose au prochain tick si le socle est libre. */
export function deliverNext(game: Game, slot: Slot): void {
  game.belt.unshift({ slot, duration: 0, ticks: 0, waited: false, glide: 0, glideTotal: 0 });
}

/** Ticks du délai de lecture. */
export const GUARD = ticksFor(INPUT.minReadSeconds);

/** Joue jusqu'à ce qu'une poupée soit lisible, puis le délai de lecture : l'appui est exécuté tout de suite. */
export function readyToAct(game: Game): void {
  for (let i = 0; i < 10000 && targetPlaced(game) === null; i++) step(game);
  run(game, GUARD);
}
