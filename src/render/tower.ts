// Tour en formes simples : dalles, mécanismes en boîtes colorées, déclencheur, tâche finale, tubes.
// PROVISOIRE jusqu'à l'étape 22. À reconstruire (buildTower) après toute modification d'étage.
import * as THREE from 'three';
import {
  ARROW,
  BREAK_MARK,
  LAMP,
  LINK_TUBE,
  MECHANISM_BOX,
  MECHANISM_COLORS,
  MECHANISM_FLASH,
  TOWER_MATERIALS as TM,
} from '../data/graphics.ts';
import { MECHANISMS, type Dir, type MechanismId } from '../data/mechanisms.ts';
import { TASK } from '../data/task.ts';
import { TICKS_PER_SECOND } from '../data/balance.ts';
import { mirrorDir } from '../core/grid.ts';
import type { BreakPoint } from '../core/machine.ts';
import type { Floor, Rotation } from '../core/state.ts';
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
/** userData des dalles et mécanismes : indice de l'étage (pour le clic). */
const FLOOR_KEY = 'floor';
/** Décalage pour que les lignes de la grille ne scintillent pas sur la dalle. */
const LIFT_EPS = 0.003;
/** Hauteur de la flèche de sortie au-dessus du sol de l'étage. */
const ARROW_LIFT = 0.012;
/** Hauteur de la marque de cassure. */
const BREAK_LIFT = 0.008;
/** Distance de la flèche au centre de la case, vers le côté de sortie. */
const ARROW_OFFSET = 0.34;

/** Angle (autour de y) qui oriente la flèche, dessinée vers −z (le nord), vers le côté `dir`. */
const ARROW_ANGLE: Record<Dir, number> = { N: 0, E: -Math.PI / 2, S: Math.PI, W: Math.PI / 2 };
const ARROW_POS: Record<Dir, { x: number; z: number }> = {
  N: { x: 0, z: -ARROW_OFFSET },
  E: { x: ARROW_OFFSET, z: 0 },
  S: { x: 0, z: ARROW_OFFSET },
  W: { x: -ARROW_OFFSET, z: 0 },
};

const mat = {
  slab: new THREE.MeshStandardMaterial(TM.slab),
  brass: new THREE.MeshStandardMaterial(TM.brass),
  arrow: new THREE.MeshBasicMaterial({ color: ARROW.color, side: THREE.DoubleSide }),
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

function arrowGeometry(): THREE.BufferGeometry {
  const a = ARROW.size;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -a, -a, 0, a, a, 0, a], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  return g;
}

// Géométries partagées (jamais libérées par disposeTower).
const geo = {
  box: new THREE.BoxGeometry(
    MECHANISM_BOX.size,
    MECHANISM_BOX.height,
    MECHANISM_BOX.size,
  ).translate(0, MECHANISM_BOX.height / 2, 0),
  arrow: arrowGeometry(),
  breakMark: new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2),
  trigger: new THREE.CylinderGeometry(0.25, 0.25, 0.4, 20),
  task: new THREE.BoxGeometry(1, 0.3, 1),
};

/** Mécanisme prêt à poser (rotation comprise) : boîte colorée et une flèche par sortie. `material`
 * remplace celui de la boîte (aperçu fantôme). userData.box : la boîte, pour l'éclairage. */
export function mechanismObject(
  id: MechanismId,
  rotation: Rotation,
  floorIndex: number,
  material?: THREE.Material,
  mirror = false,
): THREE.Group {
  const group = new THREE.Group();
  const box = new THREE.Mesh(
    geo.box,
    material ??
      new THREE.MeshStandardMaterial({
        color: MECHANISM_COLORS[id],
        roughness: 0.6,
        metalness: 0.1,
      }),
  );
  box.userData.box = true;
  group.add(box);
  for (const base of MECHANISMS[id].outputs) {
    const out = mirror ? mirrorDir(base) : base;
    const a = new THREE.Mesh(geo.arrow, mat.arrow);
    a.position.set(ARROW_POS[out].x, MECHANISM_BOX.height + ARROW_LIFT, ARROW_POS[out].z);
    a.rotation.y = ARROW_ANGLE[out];
    group.add(a);
  }
  // Quart de tour horaire vu de dessus = rotation de −π/2 autour de y.
  group.rotation.y = (-rotation * Math.PI) / 2 + (floorFlipped(floorIndex) ? Math.PI : 0);
  return group;
}

/** Ombres : les mécanismes et la dalle portent l'ombre de la lumière principale. */
function shadowed(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material !== mat.tube) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

/** Tuyau droit entre deux points. */
function pipe(a: Vec3, b: Vec3): THREE.Mesh {
  const curve = new THREE.LineCurve3(
    new THREE.Vector3(a.x, a.y, a.z),
    new THREE.Vector3(b.x, b.y, b.z),
  );
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, 1, LINK_TUBE.radius, LINK_TUBE.segments, false),
    mat.tube,
  );
}

function at(obj: THREE.Object3D, p: Vec3): THREE.Object3D {
  obj.position.set(p.x, p.y, p.z);
  return obj;
}

export interface TowerView {
  group: THREE.Group;
  /** Largeur max des étages (pour cadrer la caméra). */
  width: number;
  /** Hauteur du déclencheur et de la tâche finale (pour cadrer la caméra). */
  top: number;
  bottom: number;
  /** Boîte de chaque mécanisme, clé « étage,x,y » (voir boxKey). */
  boxes: Map<string, THREE.Mesh>;
  /** Début (ms) de l'éclairage en cours de chaque mécanisme. */
  flashes: Map<string, number>;
  /** La lampe de la tâche finale et l'instant (ms) où elle a été allumée ; null = éteinte. */
  lamp: { mesh: THREE.Mesh; litAt: number | null };
}

export function boxKey(floor: number, x: number, y: number): string {
  return `${floor},${x},${y}`;
}

export function buildTower(floors: readonly Floor[], broken: BreakPoint | null): TowerView {
  const group = new THREE.Group();
  const boxes = new Map<string, THREE.Mesh>();
  let width = 1;
  floors.forEach((floor, f) => {
    const { size } = floor;
    width = Math.max(width, size);
    const level = floorLevel(f);
    const cx = slabCenterX(f, size);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(size, SLAB_THICKNESS, size), mat.slab);
    slab.position.set(cx, level - SLAB_THICKNESS / 2, 0);
    slab.userData[FLOOR_KEY] = f;
    group.add(slab);
    const grid = new THREE.GridHelper(size, size, TM.gridLine, TM.gridLine);
    grid.position.set(cx, level + LIFT_EPS / 2, 0);
    group.add(grid);

    for (const m of floor.mechanisms) {
      const obj = mechanismObject(m.id, m.rotation, f, undefined, m.mirror);
      at(obj, cellPoint(f, size, m.x, m.y));
      obj.userData[FLOOR_KEY] = f;
      group.add(obj);
      const box = obj.children.find((c) => c.userData.box === true);
      if (box instanceof THREE.Mesh) boxes.set(boxKey(f, m.x, m.y), box);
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

  const ends = towerEnds(floors);
  group.add(
    at(new THREE.Mesh(geo.trigger, mat.brass), { ...ends.trigger, y: ends.trigger.y + 0.2 }),
  );
  const lamp = new THREE.Mesh(
    geo.task,
    new THREE.MeshStandardMaterial({ color: LAMP.offColor, roughness: 0.5, metalness: 0.2 }),
  );
  lamp.userData.lamp = true;
  group.add(at(lamp, { ...ends.task, y: ends.task.y - 0.15 }));
  // Tubes : déclencheur → entrée du haut, sortie d'un étage → entrée du suivant, sortie du bas → tâche.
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

  shadowed(group);
  return {
    group,
    width,
    top: ends.trigger.y + 0.4,
    bottom: ends.task.y - 0.3,
    boxes,
    flashes: new Map(),
    lamp: { mesh: lamp, litAt: null },
  };
}

/** Éclaire brièvement le mécanisme (étage, x, y) à l'instant `now` (ms). */
export function flashMechanism(view: TowerView, key: string, now: number): void {
  view.flashes.set(key, now);
}

/** Allume la lampe (la chaîne vient de l'atteindre) à l'instant `now` (ms). */
export function lightLamp(view: TowerView, now: number): void {
  view.lamp.litAt = now;
}

/** À chaque image : fait décroître l'éclairage des mécanismes déclenchés ; éteint la lampe après TASK.litTicks. */
export function updateFlashes(view: TowerView, now: number): void {
  const lampMaterial = view.lamp.mesh.material;
  if (lampMaterial instanceof THREE.MeshStandardMaterial) {
    const litMs = (TASK.litTicks * 1000) / TICKS_PER_SECOND;
    const lit = view.lamp.litAt !== null && now - view.lamp.litAt < litMs;
    lampMaterial.emissive.setHex(lit ? LAMP.litColor : 0x000000);
    lampMaterial.emissiveIntensity = lit ? LAMP.litIntensity : 0;
  }
  for (const [key, start] of view.flashes) {
    const box = view.boxes.get(key);
    const k = 1 - (now - start) / MECHANISM_FLASH.durationMs;
    const material = box?.material;
    if (material instanceof THREE.MeshStandardMaterial) {
      material.emissive.setHex(MECHANISM_FLASH.color);
      material.emissiveIntensity = Math.max(0, k) * MECHANISM_FLASH.intensity;
    }
    if (k <= 0) view.flashes.delete(key);
  }
}

/** Étage de l'objet touché (ou d'un de ses parents) ; null pour le déclencheur, la tâche… */
export function floorOf(obj: THREE.Object3D | null): number | null {
  for (let o = obj; o !== null; o = o.parent) {
    const f: unknown = o.userData[FLOOR_KEY];
    if (typeof f === 'number') return f;
  }
  return null;
}

/** Libère les géométries et matériaux propres à cette tour (les géométries de base sont partagées). */
export function disposeTower(view: TowerView): void {
  const shared = Object.values(geo);
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (!shared.includes(obj.geometry)) obj.geometry.dispose();
      if (
        (obj.userData.box === true || obj.userData.lamp === true) &&
        obj.material instanceof THREE.Material
      )
        obj.material.dispose();
    }
    if (obj instanceof THREE.GridHelper) obj.dispose();
  });
}

/** Marque de cassure : forte en mode édition, discrète en vue normale. */
export function setBreakMarkEdit(edit: boolean): void {
  mat.breakMark.opacity = edit ? BREAK_MARK.opacityEdit : BREAK_MARK.opacityView;
}
