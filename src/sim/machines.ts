// Machines fixes évaluées par le simulateur (données de simulation, pas d'équilibrage). Le robot qui joue
// une partie complète viendra à l'étape 24.
// Étage de côté n : l'entrée est la case (mid, n−1) côté S, la sortie (mid, 0) côté N, mid = ⌊n/2⌋.
import type { MechanismId } from '../data/mechanisms.ts';
import type { Floor, Rotation } from '../core/state.ts';

export interface FixedMachine {
  readonly name: string;
  readonly floors: readonly Floor[];
}

type Spec = readonly [id: MechanismId, x: number, y: number, rotation?: Rotation, mirror?: boolean];

function floorOf(size: number, specs: readonly Spec[]): Floor {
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

/** Colonne de mécanismes de l'entrée (bas) à la sortie (haut), dans la colonne centrale. */
function column(size: number, ids: readonly MechanismId[]): Floor {
  const x = Math.floor(size / 2);
  return floorOf(
    size,
    ids.map((id, i) => [id, x, size - 1 - i] as const),
  );
}

export const FIXED_MACHINES: readonly FixedMachine[] = [
  { name: 'courte (3 dominos)', floors: [column(3, ['domino', 'domino', 'domino'])] },
  {
    name: 'longue (2 étages, 2 types, 10 mécanismes)',
    floors: [
      column(5, ['domino', 'rampe', 'domino', 'rampe', 'domino']),
      column(5, ['rampe', 'domino', 'rampe', 'domino', 'rampe']),
    ],
  },
  {
    name: 'six mécanismes (9 mécanismes, 6 types)',
    floors: [
      floorOf(5, [
        ['domino', 2, 4],
        ['levier', 2, 3],
        ['seau', 3, 3, 1],
        ['levier', 4, 3, 1, true],
        ['ballon', 4, 2],
        ['cloche', 4, 1],
        ['levier', 4, 0, 0, true],
        ['rampe', 3, 0, 3],
        ['levier', 2, 0, 3],
      ]),
    ],
  },
  {
    name: 'fourche + porte ET (10 mécanismes, 5 types)',
    floors: [
      floorOf(5, [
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
      ]),
    ],
  },
  {
    name: 'grande (3 étages, 15 mécanismes rapides)',
    floors: [
      column(5, ['rampe', 'cloche', 'domino', 'rampe', 'cloche']),
      column(5, ['cloche', 'rampe', 'domino', 'cloche', 'rampe']),
      column(5, ['domino', 'rampe', 'cloche', 'rampe', 'domino']),
    ],
  },
];
