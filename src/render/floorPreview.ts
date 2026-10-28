// Surlignage de l'étage visé par « Agrandir » : dalle teintée + contour, visibles à travers la tour.
// Un seul jeu d'objets réutilisé ; position/échelle recalculées seulement quand l'étage ou sa taille change.
import * as THREE from 'three';
import { GRID_PREVIEW } from '../data/graphics.ts';
import { floorLevel, slabCenterX } from './path.ts';

const THICKNESS = 0.3;

export class FloorPreview {
  private readonly group = new THREE.Group();
  private key = '';

  constructor(scene: THREE.Scene) {
    const fill = new THREE.Mesh(
      new THREE.BoxGeometry(1, THICKNESS, 1),
      new THREE.MeshBasicMaterial({
        color: GRID_PREVIEW.color,
        transparent: true,
        opacity: GRID_PREVIEW.opacity,
        depthTest: false,
        depthWrite: false,
      }),
    );
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, THICKNESS, 1)),
      new THREE.LineBasicMaterial({ color: GRID_PREVIEW.color, depthTest: false }),
    );
    fill.renderOrder = 10;
    edges.renderOrder = 11;
    this.group.add(fill, edges);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** `floor` : index de l'étage à surligner, ou null ; `size` : son côté actuel. */
  update(floor: number | null, size: number): void {
    if (floor === null) {
      this.group.visible = false;
      this.key = '';
      return;
    }
    this.group.visible = true;
    const key = `${floor}:${size}`;
    if (key === this.key) return;
    this.key = key;
    const side = size + GRID_PREVIEW.margin;
    this.group.scale.set(side, 1, side);
    this.group.position.set(slabCenterX(floor, size), floorLevel(floor) - THICKNESS / 2 + 0.05, 0);
  }
}
