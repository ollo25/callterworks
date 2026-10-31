// Outils de test : étages et états construits à la main.
import type { MechanismId } from '../src/data/mechanisms.ts';
import { num } from '../src/core/numbers.ts';
import type { Floor, GameState, Rotation } from '../src/core/state.ts';

export type Spec = [id: MechanismId, x: number, y: number, rotation?: Rotation, mirror?: boolean];

export function floor(size: number, specs: Spec[]): Floor {
  return {
    size,
    mechanisms: specs.map(([id, x, y, rotation, mirror]) => ({
      id,
      x,
      y,
      rotation: rotation ?? 0,
      mirror: mirror ?? false,
      uses: 0,
    })),
  };
}

export function stateOf(floors: Floor[], coins = 0): GameState {
  return { coins: num(coins), unlocks: 4, rearmLevel: 0, floors };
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
 * branche est : levier miroir (3,2), domino (3,1), levier miroir (3,0) ; porte ET (2,0).
 */
export function forkAndFloor(): Floor {
  return floor(5, [
    ['domino', 2, 4],
    ['domino', 2, 3],
    ['fourche', 2, 2],
    ['levier', 1, 2, 3],
    ['rampe', 1, 1],
    ['levier', 1, 0],
    ['levier', 3, 2, 1, true],
    ['domino', 3, 1],
    ['levier', 3, 0, 0, true],
    ['porteET', 2, 0],
  ]);
}

/**
 * Étage de côté 5 avec les 6 mécanismes posables, entrée (2,4), sortie (2,0) :
 * domino (2,4), levier (2,3) → seau (3,3) → levier miroir (4,3) → ballon (4,2) → cloche (4,1) →
 * levier miroir (4,0) → rampe (3,0) → levier (2,0).
 */
export function sixFloor(): Floor {
  return floor(5, [
    ['domino', 2, 4],
    ['levier', 2, 3],
    ['seau', 3, 3, 1],
    ['levier', 4, 3, 1, true],
    ['ballon', 4, 2],
    ['cloche', 4, 1],
    ['levier', 4, 0, 0, true],
    ['rampe', 3, 0, 3],
    ['levier', 2, 0, 3],
  ]);
}
