// Tour : dalles, mécanismes (instanciés, voir instances.ts et models.ts), déclencheur, lampe, tubes.
// À reconstruire (buildTower) après toute modification d'étage.
import * as THREE from 'three';
import { BREAK_MARK, LAMP, LINK_TUBE, TOWER_MATERIALS as TM } from '../data/graphics.ts';
import type { BreakPoint } from '../core/machine.ts';
import type { Floor, Rotation } from '../core/state.ts';
import type { MechanismId } from '../data/mechanisms.ts';
import { poseKey } from './animation.ts';
import { MechanismInstances, type PlacedItem } from './instances.ts';
import { buildLamp, type LampView } from './lamp.ts';
import { staticModel } from './models.ts';
import {
  cellPoint,
  entryPoint,
  exitPoint,
  floorFlipped,
  floorLevel,
  slabCenterX,
  towerEnds,
  type Vec3,
} from './path.ts';

const SLAB_THICKNESS = 0.1;
/** userData des dalles : indice de l'étage (pour le clic). */
const FLOOR_KEY = 'floor';
/** Décalage pour que les lignes de la grille ne scintillent pas sur la dalle. */
const LIFT_EPS = 0.003;
/** Hauteur de la marque de cassure. */
const BREAK_LIFT = 0.008;

const mat = {
  slab: new THREE.MeshStandardMaterial(TM.slab),
  brass: new THREE.MeshStandardMaterial(TM.brass),
  breakMark: new THREE.MeshBasicMaterial({
    color: BREAK_MARK.color,
    transparent: true,
    opacity: BREAK_MARK.opacityView,
    depthWrite: false,
  }),
  tube: new THREE.MeshStandardMaterial({
    color: LINK_TUBE.color,
    roughness: LINK_TUBE.roughness,
    metalness: LINK_TUBE.metalness,
    transparent: true,
    opacity: LINK_TUBE.opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
};

// Géométries partagées (jamais libérées par disposeTower).
const geo = {
  breakMark: new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2),
  trigger: new THREE.CylinderGeometry(0.25, 0.25, 0.4, 20),
};

/** Angle autour de y d'une case : quart de tour horaire = −π/2 ; les étages impairs sont tournés de π. */
function cellAngle(rotation: Rotation, floorIndex: number): number {
  return (-rotation * Math.PI) / 2 + (floorFlipped(floorIndex) ? Math.PI : 0);
}

/** Mécanisme au repos prêt à poser (rotation et miroir compris) ; `material` remplace ses matériaux
 * (aperçu fantôme). */
export function ghostObject(
  id: MechanismId,
  rotation: Rotation,
  floorIndex: number,
  material: THREE.Material,
  mirror: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.add(staticModel(id, mirror, material));
  group.rotation.y = cellAngle(rotation, floorIndex);
  return group;
}

/** Tuyau droit entre deux points. */
function pipe(a: Vec3, b: Vec3): THREE.Mesh {
  const curve = new THREE.LineCurve3(
    new THREE.Vector3(a.x, a.y, a.z),
    new THREE.Vector3(b.x, b.y, b.z),
  );
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 1, LINK_TUBE.radius, LINK_TUBE.segments, false),
    mat.tube,
  );
  return mesh;
}

function at(obj: THREE.Object3D, p: Vec3): THREE.Object3D {
  obj.position.set(p.x, p.y, p.z);
  return obj;
}

export interface TowerView {
  group: THREE.Group;
  /** Largeur max des étages (pour cadrer la caméra). */
  width: number;
  /** Hauteur du déclencheur et bas de la tour (pour cadrer la caméra). */
  top: number;
  bottom: number;
  /** Les mécanismes (dans l'ordre de `keys`) ; l'avancement de chacun se règle par setPose. */
  instances: MechanismInstances;
  /** Clé « étage,x,y » de chaque mécanisme. */
  keys: string[];
  /** Position monde du centre de la case de chaque mécanisme. */
  positions: Map<string, THREE.Vector3>;
  lamp: LampView;
}

export function buildTower(floors: readonly Floor[], broken: BreakPoint | null): TowerView {
  const group = new THREE.Group();
  const items: PlacedItem[] = [];
  const positions = new Map<string, THREE.Vector3>();
  let width = 1;
  floors.forEach((floor, f) => {
    const { size } = floor;
    width = Math.max(width, size);
    const level = floorLevel(f);
    const cx = slabCenterX(f, size);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(size, SLAB_THICKNESS, size), mat.slab);
    slab.position.set(cx, level - SLAB_THICKNESS / 2, 0);
    slab.userData[FLOOR_KEY] = f;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    const grid = new THREE.GridHelper(size, size, TM.gridLine, TM.gridLine);
    grid.position.set(cx, level + LIFT_EPS / 2, 0);
    group.add(grid);

    for (const m of floor.mechanisms) {
      const p = cellPoint(f, size, m.x, m.y);
      const key = poseKey(f, m.x, m.y);
      const base = new THREE.Matrix4()
        .makeRotationY(cellAngle(m.rotation, f))
        .setPosition(p.x, p.y, p.z);
      items.push({ key, floor: f, id: m.id, mirror: m.mirror, base });
      positions.set(key, new THREE.Vector3(p.x, p.y + 0.25, p.z));
    }

    if (broken !== null && broken.floor === f) {
      // Case où la réaction n'a pas pu entrer ; hors grille : la case du bord la plus proche.
      const x = Math.min(size - 1, Math.max(0, broken.x));
      const y = Math.min(size - 1, Math.max(0, broken.y));
      const mark = new THREE.Mesh(geo.breakMark, mat.breakMark);
      const c = cellPoint(f, size, x, y);
      mark.position.set(c.x, c.y + BREAK_LIFT, c.z);
      mark.renderOrder = 1;
      group.add(mark);
    }
  });

  const instances = new MechanismInstances(items);
  group.add(instances.group);

  const ends = towerEnds(floors);
  const trigger = new THREE.Mesh(geo.trigger, mat.brass);
  trigger.castShadow = true;
  group.add(at(trigger, { ...ends.trigger, y: ends.trigger.y + 0.2 }));
  const lamp = buildLamp();
  group.add(at(lamp.group, { ...ends.task, y: ends.task.y - LAMP.tableDrop }));
  // Tubes : déclencheur → entrée du haut, sortie d'un étage → entrée du suivant, sortie du bas → lampe.
  const first = floors[0];
  if (first !== undefined) group.add(pipe(ends.trigger, entryPoint(0, first.size)));
  for (let f = 0; f + 1 < floors.length; f++) {
    const a = floors[f];
    const b = floors[f + 1];
    if (a !== undefined && b !== undefined) {
      group.add(pipe(exitPoint(f, a.size), entryPoint(f + 1, b.size)));
    }
  }
  const lastIndex = floors.length - 1;
  const last = floors[lastIndex];
  if (last !== undefined) group.add(pipe(exitPoint(lastIndex, last.size), ends.task));

  return {
    group,
    width,
    top: ends.trigger.y + 0.4,
    bottom: ends.task.y - LAMP.tableDrop - 0.1,
    instances,
    keys: items.map((i) => i.key),
    positions,
    lamp,
  };
}

/** Étage de l'objet touché (ou d'un de ses parents) ; null pour le déclencheur, la lampe… */
export function floorOf(obj: THREE.Object3D | null): number | null {
  for (let o = obj; o !== null; o = o.parent) {
    const f: unknown = o.userData[FLOOR_KEY];
    if (typeof f === 'number') return f;
  }
  return null;
}

/** Étage touché par un rayon : dalle, ou instance d'un mécanisme (instanceId). */
export function floorOfHit(hit: { object: THREE.Object3D; instanceId?: number }): number | null {
  const floors: unknown = hit.object.userData.instanceFloors;
  if (Array.isArray(floors) && hit.instanceId !== undefined) {
    const f: unknown = floors[hit.instanceId];
    return typeof f === 'number' ? f : null;
  }
  return floorOf(hit.object);
}

/** Libère ce qui est propre à cette tour (géométries de dalle, tubes, instances, lampe). */
export function disposeTower(view: TowerView): void {
  view.instances.dispose();
  view.lamp.dispose();
  const shared: THREE.BufferGeometry[] = Object.values(geo);
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh)) {
      if (!shared.includes(obj.geometry) && obj.parent !== view.lamp.group) obj.geometry.dispose();
    }
    if (obj instanceof THREE.GridHelper) obj.dispose();
  });
}

/** Marque de cassure : forte en mode édition, discrète en vue normale. */
export function setBreakMarkEdit(edit: boolean): void {
  mat.breakMark.opacity = edit ? BREAK_MARK.opacityEdit : BREAK_MARK.opacityView;
}
