// Voisinage visible dans l'éditeur (étape 23) : barre verte sur chaque liaison valide entre deux cases
// (la sortie d'un mécanisme atteint l'entrée du voisin), flèche d'entrée (laiton) et de sortie (verte) de
// l'étage. Reconstruit seulement quand l'étage édité ou la machine change.
import * as THREE from 'three';
import { LINKS } from '../data/graphics.ts';
import { DELTA } from '../core/grid.ts';
import { compileMachine } from '../core/machine.ts';
import type { Floor } from '../core/state.ts';
import { cellPoint, entryPoint, exitPoint, floorLevel, type Vec3 } from './path.ts';

const geo = {
  bar: new THREE.PlaneGeometry(LINKS.barWidth, LINKS.barLength).rotateX(-Math.PI / 2),
  arrow: new THREE.BufferGeometry(),
};
const a = LINKS.arrowSize;
geo.arrow.setAttribute(
  'position',
  new THREE.Float32BufferAttribute([0, 0, -a, -a, 0, a, a, 0, a], 3),
);
geo.arrow.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));

const overlayMaterial = (color: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: LINKS.opacity,
    depthTest: false,
    side: THREE.DoubleSide,
  });
const mat = {
  link: overlayMaterial(LINKS.linkColor),
  entry: overlayMaterial(LINKS.entryColor),
  exit: overlayMaterial(LINKS.exitColor),
};

export class LinkOverlay {
  readonly group = new THREE.Group();
  private key = '';

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  /** `floorIndex` : étage en cours d'édition (null = rien à montrer) ; `version` change à chaque
   * modification de la machine. */
  update(floors: readonly Floor[], floorIndex: number | null, version: number): void {
    const key = `${floorIndex}/${version}`;
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    const floor = floorIndex === null ? undefined : floors[floorIndex];
    if (floorIndex === null || floor === undefined) return;
    const level = floorLevel(floorIndex);
    const { size } = floor;

    // Liaisons valides : barre posée sur la frontière entre les deux cases.
    for (const node of compileMachine(floors).nodes) {
      if (node.floor !== floorIndex) continue;
      for (const edge of node.outputs) {
        if (edge.target.kind !== 'node' || edge.delay !== 0) continue;
        const d = DELTA[edge.side];
        const from = cellPoint(floorIndex, size, node.x, node.y);
        const at = cellPoint(floorIndex, size, node.x, node.y, { dx: d.dx / 2, dz: d.dy / 2 });
        this.place(geo.bar, mat.link, at, Math.atan2(at.x - from.x, at.z - from.z), level);
      }
    }
    // Entrée (dans la grille) et sortie (hors de la grille) de l'étage.
    this.arrow(entryPoint(floorIndex, size), floorIndex, size, 'entry', level);
    this.arrow(exitPoint(floorIndex, size), floorIndex, size, 'exit', level);
  }

  private arrow(
    edge: Vec3,
    floorIndex: number,
    size: number,
    kind: 'entry' | 'exit',
    level: number,
  ): void {
    const mid = Math.floor(size / 2);
    const y = kind === 'entry' ? size - 1 : 0;
    const center = cellPoint(floorIndex, size, mid, y);
    // Direction du centre de la case vers le bord ; l'entrée pointe vers l'intérieur de la grille.
    let vx = edge.x - center.x;
    let vz = edge.z - center.z;
    const out = Math.hypot(vx, vz) || 1;
    vx /= out;
    vz /= out;
    const sign = kind === 'entry' ? -1 : 1;
    const at = {
      x: edge.x + vx * LINKS.markerOffset,
      y: edge.y,
      z: edge.z + vz * LINKS.markerOffset,
    };
    this.place(geo.arrow, mat[kind], at, Math.atan2(-sign * vx, -sign * vz), level);
  }

  private place(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    at: Vec3,
    angle: number,
    level: number,
  ): void {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(at.x, level + LINKS.lift, at.z);
    mesh.rotation.y = angle;
    mesh.renderOrder = 2;
    this.group.add(mesh);
  }
}
