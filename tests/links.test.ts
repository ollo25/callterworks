import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LinkOverlay } from '../src/render/links.ts';
import { column3, floor, sixFloor } from './helpers.ts';

describe('voisinage visible (éditeur)', () => {
  it('une barre par liaison valide plus les flèches d’entrée et de sortie', () => {
    const overlay = new LinkOverlay(new THREE.Scene());
    overlay.update([sixFloor()], 0, 1);
    // 9 mécanismes en chaîne : 8 liaisons, plus 2 flèches.
    expect(overlay.group.children).toHaveLength(10);
    overlay.update([floor(3, column3())], 0, 2);
    expect(overlay.group.children).toHaveLength(4);
  });

  it('une chaîne cassée n’a pas de barre à l’endroit de la cassure', () => {
    const overlay = new LinkOverlay(new THREE.Scene());
    overlay.update(
      [
        floor(3, [
          ['domino', 1, 2],
          ['domino', 1, 0],
        ]),
      ],
      0,
      1,
    );
    expect(overlay.group.children).toHaveLength(2);
  });

  it('rien en vue 3D (aucun étage édité), et rien de reconstruit sans changement', () => {
    const overlay = new LinkOverlay(new THREE.Scene());
    overlay.update([sixFloor()], null, 1);
    expect(overlay.group.children).toHaveLength(0);
    overlay.update([sixFloor()], 0, 1);
    const first = overlay.group.children[0];
    overlay.update([sixFloor()], 0, 1);
    expect(overlay.group.children[0]).toBe(first);
  });
});
