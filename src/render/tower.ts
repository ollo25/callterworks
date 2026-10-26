// Tour en formes simples : dalles, pièces, distributeur, collecteur, ascenseur.
// À reconstruire (buildTower) après toute modification d'étage.
import * as THREE from 'three';
import type { PieceId } from '../data/pieces.ts';
import type { Floor } from '../core/state.ts';
import { cellPoint, floorFlipped, floorLevel, type TowerPath, type Vec3 } from './path.ts';

const SLAB_THICKNESS = 0.1;
const TRACK_WIDTH = 0.3;
/** Décalage pour que les pistes ne scintillent pas sur la dalle. */
const LIFT_EPS = 0.003;

const mat = {
  slab: new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.9 }),
  track: new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: 0.5, metalness: 0.3 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a537, roughness: 0.3, metalness: 0.8 }),
  splitter: new THREE.MeshStandardMaterial({ color: 0x4a7fc1, roughness: 0.4, metalness: 0.4 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xa8843a, roughness: 0.4, metalness: 0.7 }),
  lift: new THREE.MeshStandardMaterial({
    color: 0x7a8494,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  }),
};

// Géométries partagées, orientation de base (entrée S = +z, sortie N = −z), centrées sur la case.
const flat = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2);
const geo = {
  rail: flat(new THREE.PlaneGeometry(TRACK_WIDTH, 1)).translate(0, LIFT_EPS, 0),
  // Arc de S (−x depuis le coin SE) à E (−z depuis le coin SE), rayon 0,5 autour du coin (0,5 ; 0,5).
  virage: flat(
    new THREE.RingGeometry(
      0.5 - TRACK_WIDTH / 2,
      0.5 + TRACK_WIDTH / 2,
      16,
      1,
      Math.PI / 2,
      Math.PI / 2,
    ),
  ).translate(0.5, LIFT_EPS, 0.5),
  // Anneau debout : la bille le traverse en allant vers le N.
  ring: new THREE.TorusGeometry(0.28, 0.05, 10, 32).translate(0, 0.2, 0),
  // Cadre carré du diviseur.
  splitter: new THREE.TorusGeometry(0.28, 0.06, 6, 4, Math.PI * 2)
    .rotateZ(Math.PI / 4)
    .translate(0, 0.2, 0),
  dispenser: new THREE.CylinderGeometry(0.25, 0.25, 0.4, 20),
  collector: new THREE.BoxGeometry(1, 0.3, 1),
};

function pieceMeshes(id: PieceId): THREE.Mesh[] {
  switch (id) {
    case 'rail':
      return [new THREE.Mesh(geo.rail, mat.track)];
    case 'virage':
      return [new THREE.Mesh(geo.virage, mat.track)];
    case 'anneau':
      return [new THREE.Mesh(geo.rail, mat.track), new THREE.Mesh(geo.ring, mat.gold)];
    case 'diviseur':
      return [new THREE.Mesh(geo.rail, mat.track), new THREE.Mesh(geo.splitter, mat.splitter)];
    case 'collecteur':
      return [new THREE.Mesh(geo.collector, mat.brass)];
  }
}

function at(obj: THREE.Object3D, p: Vec3): THREE.Object3D {
  obj.position.set(p.x, p.y, p.z);
  return obj;
}

export interface TowerView {
  group: THREE.Group;
  /** Bas de la colonne d'ascenseur : la file d'attente s'empile à partir d'ici. */
  liftBase: Vec3;
  /** Hauteur disponible pour la file. */
  liftHeight: number;
  /** Largeur max des étages (pour cadrer la caméra). */
  width: number;
}

export function buildTower(floors: readonly Floor[], path: TowerPath): TowerView {
  const group = new THREE.Group();
  let width = 1;

  floors.forEach((floor, f) => {
    const { size } = floor;
    width = Math.max(width, size);
    const level = floorLevel(f);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(size, SLAB_THICKNESS, size), mat.slab);
    slab.position.set(0, level - SLAB_THICKNESS / 2, 0);
    group.add(slab);
    const grid = new THREE.GridHelper(size, size, 0x565c66, 0x565c66);
    grid.position.set(0, level + LIFT_EPS / 2, 0);
    group.add(grid);

    for (const placed of floor.pieces) {
      const piece = new THREE.Group();
      for (const m of pieceMeshes(placed.pieceId)) piece.add(m);
      at(piece, cellPoint(f, size, placed.x, placed.y));
      // Quart de tour horaire vu de dessus = rotation de −π/2 autour de y.
      piece.rotation.y = (-placed.rotation * Math.PI) / 2 + (floorFlipped(f) ? Math.PI : 0);
      group.add(piece);
    }
  });

  group.add(
    at(new THREE.Mesh(geo.dispenser, mat.brass), { ...path.dispenser, y: path.dispenser.y + 0.2 }),
  );
  group.add(
    at(new THREE.Mesh(geo.collector, mat.brass), { ...path.collector, y: path.collector.y - 0.15 }),
  );

  // Colonne d'ascenseur sur le côté est, du collecteur au distributeur.
  const liftX = width / 2 + 0.8;
  const bottom = path.collector.y - 0.3;
  const top = path.dispenser.y + 0.4;
  const liftHeight = top - bottom;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.6, liftHeight, 0.6), mat.lift);
  shaft.position.set(liftX, (top + bottom) / 2, 0);
  group.add(shaft);

  return { group, liftBase: { x: liftX, y: bottom, z: 0 }, liftHeight, width };
}

/** Libère les géométries propres à cette tour (les géométries de pièces sont partagées). */
export function disposeTower(view: TowerView): void {
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !Object.values(geo).includes(obj.geometry))
      obj.geometry.dispose();
    if (obj instanceof THREE.GridHelper) obj.dispose();
  });
}
