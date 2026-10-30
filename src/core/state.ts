import { GRID_START_SIZE, START } from '../data/balance.ts';
import type { MechanismId } from '../data/mechanisms.ts';
import { num, type Num } from './numbers.ts';

/** Quarts de tour horaires depuis l'orientation de base. */
export type Rotation = 0 | 1 | 2 | 3;

export interface PlacedMechanism {
  id: MechanismId;
  x: number;
  y: number;
  rotation: Rotation;
  /** Symétrie est ↔ ouest, appliquée avant la rotation (levier : virage à gauche). */
  mirror: boolean;
}

export interface Floor {
  /** Côté de la grille, en cases. */
  size: number;
  mechanisms: PlacedMechanism[];
}

export interface GameState {
  coins: Num;
  /** floors[0] = étage du haut, sous le déclencheur ; le dernier est au-dessus de la tâche finale. */
  floors: Floor[];
}

export function createInitialState(): GameState {
  const floors: Floor[] = Array.from({ length: START.floors }, () => ({
    size: GRID_START_SIZE,
    mechanisms: [],
  }));
  const first = floors[0];
  if (first !== undefined) first.mechanisms = START.machine.map((m) => ({ ...m }));
  return { coins: num(START.coins), floors };
}
