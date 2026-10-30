// Outils de test : étages et états construits à la main.
import type { MechanismId } from '../src/data/mechanisms.ts';
import { num } from '../src/core/numbers.ts';
import type { Floor, GameState, Rotation } from '../src/core/state.ts';

export type Spec = [id: MechanismId, x: number, y: number, rotation?: Rotation];

export function floor(size: number, specs: Spec[]): Floor {
  return {
    size,
    mechanisms: specs.map(([id, x, y, rotation]) => ({ id, x, y, rotation: rotation ?? 0 })),
  };
}

export function stateOf(floors: Floor[], coins = 0): GameState {
  return { coins: num(coins), floors };
}

/** Colonne de n mécanismes `id` du bas (entrée) au haut (sortie) d'un étage de côté 3. */
export function column3(id: MechanismId = 'domino'): Spec[] {
  return [
    [id, 1, 2],
    [id, 1, 1],
    [id, 1, 0],
  ];
}

/**
 * Étage de côté 5 avec fourche et porte ET (entrée (2,4), sortie (2,0)) :
 * dominos (2,4), (2,3) → fourche (2,2) ; branche ouest : levier (1,2), rampe (1,1), levier (1,0) ;
 * branche est : levierG (3,2), domino (3,1), levierG (3,0) ; porte ET (2,0).
 */
export function forkAndFloor(): Floor {
  return floor(5, [
    ['domino', 2, 4],
    ['domino', 2, 3],
    ['fourche', 2, 2],
    ['levier', 1, 2, 3],
    ['rampe', 1, 1],
    ['levier', 1, 0],
    ['levierG', 3, 2, 1],
    ['domino', 3, 1],
    ['levierG', 3, 0],
    ['porteET', 2, 0],
  ]);
}
