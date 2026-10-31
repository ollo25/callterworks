// Constructeur commun des robots du simulateur : la machine est posée le long d'un chemin valide par
// étage, de l'entrée (sud) à la sortie (nord). Tant que le levier n'est pas débloqué, le chemin est la
// colonne centrale (tout droit). Une fois le levier débloqué, c'est un serpentin qui utilise toute la
// grille, avec un levier (et son miroir) à chaque virage. Les robots ne choisissent que des décisions
// d'achat : débloquer, poser le type X (sur les cases libres du prochain étage incomplet), remplacer la
// case k par le type Y, acheter un niveau de réarmement, agrandir la grille, ajouter un étage.
// Un serpentin n'est complet que d'un bout à l'autre : débloquer le levier et agrandir la grille
// reconstruisent l'étage d'un coup (les mécanismes déjà posés gardent leur type, mais perdent leur niveau).
import { GRID_MAX_SIZE, SAVE_LIMITS } from '../data/balance.ts';
import type { Dir, MechanismId } from '../data/mechanisms.ts';
import { MECHANISMS } from '../data/mechanisms.ts';
import { incomePerSecond, isUnlocked, mechanismCost, unlockCost } from '../core/economy.ts';
import { removeMechanism } from '../core/edit.ts';
import { midOf, OPPOSITE, orientDir } from '../core/grid.ts';
import { num, type Num } from '../core/numbers.ts';
import { buy, cloneState } from '../core/shop.ts';
import type { GameState, Rotation } from '../core/state.ts';

export interface Slot {
  floor: number;
  x: number;
  y: number;
}

export type Action =
  | { kind: 'unlock' }
  | { kind: 'place'; id: MechanismId }
  | { kind: 'replace'; slot: Slot; id: MechanismId }
  | { kind: 'rearm' }
  | { kind: 'grid' }
  | { kind: 'floor' };

/** Types « tout droit » posables par le constructeur. */
export const STRAIGHT: readonly MechanismId[] = ['domino', 'rampe', 'ballon', 'seau', 'cloche'];

/** Une case du chemin : sa position, et son virage éventuel (le levier tourne à droite, son miroir à gauche). */
export interface PathCell {
  x: number;
  y: number;
  /** Direction de la réaction en entrant dans la case, et en sortant. */
  dirIn: Dir;
  dirOut: Dir;
}

/** Chemin de l'entrée à la sortie d'un étage de côté `size`. `snake` faux : la colonne centrale. */
export function pathOf(size: number, snake: boolean): PathCell[] {
  const mid = midOf(size);
  const coords: { x: number; y: number }[] = [];
  if (!snake) {
    for (let y = size - 1; y >= 0; y--) coords.push({ x: mid, y });
  } else {
    // Rangée du bas : de la colonne centrale vers l'ouest ; puis chaque rangée en sens inverse ; la
    // dernière (rangée 0) s'arrête sur la colonne centrale, d'où la réaction sort au nord.
    for (let row = size - 1; row >= 0; row--) {
      const west = (size - 1 - row) % 2 === 0;
      if (row === size - 1) {
        for (let x = mid; x >= 0; x--) coords.push({ x, y: row });
      } else if (row === 0) {
        if (west) for (let x = size - 1; x >= mid; x--) coords.push({ x, y: row });
        else for (let x = 0; x <= mid; x++) coords.push({ x, y: row });
      } else if (west) {
        for (let x = size - 1; x >= 0; x--) coords.push({ x, y: row });
      } else {
        for (let x = 0; x < size; x++) coords.push({ x, y: row });
      }
    }
  }
  const direction = (a: { x: number; y: number }, b: { x: number; y: number }): Dir => {
    if (b.x > a.x) return 'E';
    if (b.x < a.x) return 'W';
    return b.y > a.y ? 'S' : 'N';
  };
  return coords.map((c, i) => {
    const prev = coords[i - 1];
    const next = coords[i + 1];
    return {
      ...c,
      dirIn: prev === undefined ? 'N' : direction(prev, c),
      dirOut: next === undefined ? 'N' : direction(c, next),
    };
  });
}

function isTurn(cell: PathCell): boolean {
  return cell.dirIn !== cell.dirOut;
}

/** Rotation et miroir qui font entrer la réaction par le côté opposé à `dirIn` et sortir par `dirOut`. */
export function orientationFor(
  id: MechanismId,
  cell: PathCell,
): { rotation: Rotation; mirror: boolean } {
  const type = MECHANISMS[id];
  for (const mirror of [false, true]) {
    for (const rotation of [0, 1, 2, 3] as const) {
      const input = orientDir(type.inputs[0] as Dir, rotation, mirror);
      const output = orientDir(type.outputs[0] as Dir, rotation, mirror);
      if (input === OPPOSITE[cell.dirIn] && output === cell.dirOut) return { rotation, mirror };
    }
  }
  throw new Error(`aucune orientation de ${id} pour ${cell.dirIn} → ${cell.dirOut}`);
}

const snakeMode = (state: GameState): boolean => state.unlocks >= 1;

/** Types posés sur les cases tout droit du chemin, de l'entrée à la sortie (cases vides ignorées). */
function straightIds(state: GameState, f: number, snake: boolean): MechanismId[] {
  const floor = state.floors[f];
  if (floor === undefined) return [];
  const ids: MechanismId[] = [];
  for (const cell of pathOf(floor.size, snake)) {
    if (isTurn(cell)) continue;
    const m = floor.mechanisms.find((p) => p.x === cell.x && p.y === cell.y);
    if (m !== undefined) ids.push(m.id);
  }
  return ids;
}

/** Pose un mécanisme sur la case du chemin (paiement sans contrôle : voir simulate). */
function put(state: GameState, f: number, cell: PathCell, id: MechanismId): void {
  const floor = state.floors[f];
  if (floor === undefined) return;
  state.coins = state.coins.sub(mechanismCost(state, id));
  floor.mechanisms.push({ id, x: cell.x, y: cell.y, uses: 0, ...orientationFor(id, cell) });
}

/** Reconstruit l'étage f sur le chemin du mode courant : les types déjà posés (`kept`) reprennent les
 * premières cases tout droit, les suivantes reçoivent `fill`, les virages reçoivent un levier. */
function relayout(state: GameState, f: number, kept: MechanismId[], fill: MechanismId): void {
  const floor = state.floors[f];
  if (floor === undefined) return;
  for (const m of [...floor.mechanisms]) removeMechanism(state, f, m.x, m.y);
  const queue = [...kept];
  for (const cell of pathOf(floor.size, snakeMode(state))) {
    put(state, f, cell, isTurn(cell) ? 'levier' : (queue.shift() ?? fill));
  }
}

/** Cases libres du chemin de l'étage f. */
function emptyCells(state: GameState, f: number): PathCell[] {
  const floor = state.floors[f];
  if (floor === undefined) return [];
  return pathOf(floor.size, snakeMode(state)).filter(
    (c) => !floor.mechanisms.some((m) => m.x === c.x && m.y === c.y),
  );
}

/** Premier étage dont le chemin n'est pas complet. */
export function nextIncompleteFloor(state: GameState): number {
  return state.floors.findIndex((_, f) => emptyCells(state, f).length > 0);
}

/** Cases tout droit occupées (candidates au remplacement). */
export function replaceableSlots(state: GameState): Slot[] {
  const slots: Slot[] = [];
  state.floors.forEach((floor, f) => {
    for (const cell of pathOf(floor.size, snakeMode(state))) {
      if (isTurn(cell)) continue;
      if (floor.mechanisms.some((m) => m.x === cell.x && m.y === cell.y)) {
        slots.push({ floor: f, x: cell.x, y: cell.y });
      }
    }
  });
  return slots;
}

function growable(state: GameState): number {
  return state.floors.findIndex((f) => f.size < GRID_MAX_SIZE);
}

/** Actions possibles dans l'état courant (sans tenir compte de l'argent). */
export function actionsOf(state: GameState, replacements: boolean): Action[] {
  const actions: Action[] = [];
  if (unlockCost(state) !== null) actions.push({ kind: 'unlock' });
  if (nextIncompleteFloor(state) >= 0) {
    for (const id of STRAIGHT) if (isUnlocked(state, id)) actions.push({ kind: 'place', id });
  }
  if (replacements) {
    for (const slot of replaceableSlots(state)) {
      const current = state.floors[slot.floor]?.mechanisms.find(
        (m) => m.x === slot.x && m.y === slot.y,
      );
      for (const id of STRAIGHT) {
        if (isUnlocked(state, id) && current !== undefined && current.id !== id) {
          actions.push({ kind: 'replace', slot, id });
        }
      }
    }
  }
  if (state.rearmLevel < SAVE_LIMITS.maxRearmLevel) actions.push({ kind: 'rearm' });
  if (growable(state) >= 0) actions.push({ kind: 'grid' });
  actions.push({ kind: 'floor' });
  return actions;
}

/** Argent de référence des copies de calcul (les coûts s'y lisent par différence). */
const BIG = num(1e12);

/** Exécute l'action sur `state` sans contrôler l'argent (le paiement est retiré de state.coins). */
function run(state: GameState, action: Action): boolean {
  switch (action.kind) {
    case 'unlock': {
      const first = state.unlocks === 0;
      const kept = first ? state.floors.map((_, f) => straightIds(state, f, false)) : [];
      const cost = unlockCost(state);
      if (cost === null) return false;
      state.coins = state.coins.sub(cost);
      state.unlocks += 1;
      // Le levier ouvre la grille : chaque étage construit est reposé sur le serpentin.
      if (first) {
        state.floors.forEach((floor, f) => {
          const ids = kept[f] ?? [];
          if (floor.mechanisms.length > 0) relayout(state, f, ids, ids[0] ?? 'domino');
        });
      }
      return true;
    }
    case 'place': {
      const f = nextIncompleteFloor(state);
      if (f < 0) return false;
      for (const cell of emptyCells(state, f))
        put(state, f, cell, isTurn(cell) ? 'levier' : action.id);
      return true;
    }
    case 'replace': {
      const removed = removeMechanism(state, action.slot.floor, action.slot.x, action.slot.y);
      if (removed !== 'ok') return false;
      const cell = pathOf(state.floors[action.slot.floor]?.size ?? 0, snakeMode(state)).find(
        (c) => c.x === action.slot.x && c.y === action.slot.y,
      );
      if (cell === undefined) return false;
      put(state, action.slot.floor, cell, action.id);
      return true;
    }
    case 'grid': {
      const f = growable(state);
      if (f < 0) return false;
      const ids = straightIds(state, f, snakeMode(state));
      const counts = new Map<MechanismId, number>();
      for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
      const fill = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'domino';
      if (buy(state, { kind: 'grid', floor: f }) !== 'ok') return false;
      relayout(state, f, ids, fill);
      return true;
    }
    default:
      return buy(state, action.kind === 'rearm' ? { kind: 'rearm' } : { kind: 'floor' }) === 'ok';
  }
}

/** État après l'action (sur une copie) et son coût net ; null si elle ne s'applique pas. */
function simulate(state: GameState, action: Action): { next: GameState; cost: Num } | null {
  const next = cloneState({ ...state, coins: BIG });
  if (!run(next, action)) return null;
  return { next, cost: BIG.sub(next.coins) };
}

/** Coût net de l'action (un remplacement ou une reconstruction rembourse l'ancien). Infini si impossible. */
export function costOf(state: GameState, action: Action): Num {
  const result = simulate(state, action);
  return result === null ? num(Infinity) : result.cost;
}

/** Applique l'action : paie et modifie `state`. Faux si impossible (argent, case…). */
export function apply(state: GameState, action: Action): boolean {
  const result = simulate(state, action);
  if (result === null || state.coins.lt(result.cost)) return false;
  state.floors = result.next.floors;
  state.unlocks = result.next.unlocks;
  state.rearmLevel = result.next.rearmLevel;
  state.coins = state.coins.sub(result.cost);
  return true;
}

/** Revenu/s après l'action (sans tenir compte de l'argent) ; null si elle ne s'applique pas. */
export function incomeAfter(state: GameState, action: Action): Num | null {
  const result = simulate(state, action);
  return result === null ? null : incomePerSecond(result.next);
}

/** État après l'action, sans tenir compte de l'argent (anticipation des robots). */
export function stateAfter(state: GameState, action: Action): GameState | null {
  return simulate(state, action)?.next ?? null;
}

export function describe(action: Action): string {
  switch (action.kind) {
    case 'place':
      return `pose ${action.id}`;
    case 'replace':
      return `remplace par ${action.id}`;
    default:
      return action.kind;
  }
}
