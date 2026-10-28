// Tour en formes simples : dalles, pièces, distributeur, collecteur, ascenseur.
// À reconstruire (buildTower) après toute modification d'étage.
import * as THREE from 'three';
import {
  ARROW,
  BREAK_HOLE_HALF,
  BREAK_MARK,
  LINK_TUBE,
  TOWER_MATERIALS as TM,
} from '../data/graphics.ts';
import type { PieceId } from '../data/pieces.ts';
import { fallPoint } from '../core/motion.ts';
import { compileFloor } from '../core/route.ts';
import type { Floor, Rotation } from '../core/state.ts';
import { BALL_RADIUS } from './balls.ts';
import {
  cellPoint,
  floorFlipped,
  floorLevel,
  slabCenterX,
  type Chute,
  type Link,
  type TowerPath,
  type Vec3,
} from './path.ts';

const SLAB_THICKNESS = 0.1;
/** userData des dalles et pièces : indice de l'étage (pour le clic). */
const FLOOR_KEY = 'floor';
/** userData de la zone cliquable du distributeur. */
const DISPENSER_KEY = 'dispenser';
/** Rayon de la zone cliquable (invisible) autour du distributeur. */
const DISPENSER_HIT_RADIUS = 0.6;
const TRACK_WIDTH = 0.3;
/** Décalage pour que les pistes ne scintillent pas sur la dalle. */
const LIFT_EPS = 0.003;
/** Hauteur de la flèche de sens au-dessus du sol de l'étage. */
const ARROW_LIFT = 0.012;
/** Hauteur de la marque de cassure. */
const BREAK_LIFT = 0.008;
/** Distance de la flèche au centre de la case, côté sortie. */
const ARROW_OFFSET = 0.34;
/** Écart latéral des deux flèches du diviseur (ses deux billes). */
const SPLIT_SPREAD = 0.12;

const mat = {
  slab: new THREE.MeshStandardMaterial(TM.slab),
  slabBroken: new THREE.MeshStandardMaterial({
    color: TM.slabBroken.color,
    roughness: TM.slabBroken.roughness,
    metalness: TM.slabBroken.metalness,
    transparent: true,
    opacity: TM.slabBroken.opacity,
    depthWrite: false,
  }),
  track: new THREE.MeshStandardMaterial(TM.track),
  gold: new THREE.MeshStandardMaterial(TM.ring),
  splitter: new THREE.MeshStandardMaterial(TM.splitter),
  brass: new THREE.MeshStandardMaterial(TM.brass),
  chute: new THREE.MeshStandardMaterial(TM.chute),
  arrow: new THREE.MeshBasicMaterial({ color: ARROW.color, side: THREE.DoubleSide }),
  breakMark: new THREE.MeshBasicMaterial({
    color: BREAK_MARK.color,
    transparent: true,
    opacity: BREAK_MARK.opacityView,
    depthWrite: false,
  }),
  hit: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  lift: new THREE.MeshStandardMaterial({
    color: TM.lift.color,
    roughness: TM.lift.roughness,
    metalness: TM.lift.metalness,
    transparent: true,
    opacity: TM.lift.shaftOpacity,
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
  post: new THREE.MeshStandardMaterial({
    color: TM.lift.color,
    roughness: TM.lift.roughness,
    metalness: TM.lift.metalness,
  }),
};

function arrowGeometry(): THREE.BufferGeometry {
  const a = ARROW.size;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -a, -a, 0, a, a, 0, a], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  return g;
}

/** Flèche de sens : pointe vers la sortie, à la position (x, z) de la pièce, tournée de `angle` (rad,
 * autour de y). userData.arrow : l'aperçu fantôme la garde opaque. */
function arrowMesh(x: number, z: number, angle = 0, reversed = false): THREE.Mesh {
  const m = new THREE.Mesh(geo.arrow, mat.arrow);
  m.position.set(x, ARROW_LIFT, z);
  m.rotation.y = angle + (reversed ? Math.PI : 0);
  m.userData.arrow = true;
  return m;
}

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
  // Flèche plate pointant vers −z (le nord de la pièce).
  arrow: arrowGeometry(),
  breakMark: new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2),
  dispenser: new THREE.CylinderGeometry(0.25, 0.25, 0.4, 20),
  dispenserHit: new THREE.SphereGeometry(DISPENSER_HIT_RADIUS, 12, 8),
  collector: new THREE.BoxGeometry(1, 0.3, 1),
};

function pieceMeshes(id: PieceId, reversed: boolean): THREE.Mesh[] {
  switch (id) {
    case 'rail':
      return [new THREE.Mesh(geo.rail, mat.track), arrowMesh(0, 0, 0, reversed)];
    case 'virage': {
      // Milieu de l'arc S → E, tangent dirigé vers le nord-est.
      const mid = 0.5 - 0.5 * Math.SQRT1_2;
      return [new THREE.Mesh(geo.virage, mat.track), arrowMesh(mid, mid, -Math.PI / 4, reversed)];
    }
    case 'anneau':
      return [
        new THREE.Mesh(geo.rail, mat.track),
        new THREE.Mesh(geo.ring, mat.gold),
        arrowMesh(0, -ARROW_OFFSET),
      ];
    case 'diviseur':
      return [
        new THREE.Mesh(geo.rail, mat.track),
        new THREE.Mesh(geo.splitter, mat.splitter),
        arrowMesh(-SPLIT_SPREAD, -ARROW_OFFSET),
        arrowMesh(SPLIT_SPREAD, -ARROW_OFFSET),
      ];
    case 'collecteur':
      return [new THREE.Mesh(geo.collector, mat.brass)];
  }
}

/** Ombres : les pièces et la dalle portent l'ombre de la lumière principale. */
function shadowed(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material !== mat.hit && o.material !== mat.tube) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

/** Dalle d'un étage ; si `hole` est fourni (étage cassé), un trou carré s'ouvre sous la chute des billes.
 * `hole` : centre (monde, relatif au centre de la dalle) ; rogné aux bords de la dalle. */
function slabGeometry(size: number, hole: { x: number; z: number } | null): THREE.BufferGeometry {
  const h = size / 2;
  if (hole === null) return new THREE.BoxGeometry(size, SLAB_THICKNESS, size);
  const x0 = Math.max(-h, hole.x - BREAK_HOLE_HALF);
  const x1 = Math.min(h, hole.x + BREAK_HOLE_HALF);
  const z0 = Math.max(-h, hole.z - BREAK_HOLE_HALF);
  const z1 = Math.min(h, hole.z + BREAK_HOLE_HALF);
  if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return new THREE.BoxGeometry(size, SLAB_THICKNESS, size);
  // Contour en (x, −z) : après rotateX(−π/2), y de la forme devient −z monde.
  const shape = new THREE.Shape();
  shape.moveTo(-h, -h);
  shape.lineTo(h, -h);
  shape.lineTo(h, h);
  shape.lineTo(-h, h);
  const cut = new THREE.Path();
  cut.moveTo(x0, -z0);
  cut.lineTo(x0, -z1);
  cut.lineTo(x1, -z1);
  cut.lineTo(x1, -z0);
  shape.holes.push(cut);
  const g = new THREE.ExtrudeGeometry(shape, { depth: SLAB_THICKNESS, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -SLAB_THICKNESS, 0);
  return g;
}

/** Pièce prête à poser (rotation comprise) ; `material` remplace ses matériaux (aperçu fantôme). */
export function pieceObject(
  id: PieceId,
  rotation: Rotation,
  floorIndex: number,
  material?: THREE.Material,
  /** Pièce réversible traversée à l'envers : flèche inversée. */
  reversed = false,
): THREE.Group {
  const piece = new THREE.Group();
  for (const m of pieceMeshes(id, reversed)) {
    if (material !== undefined && m.userData.arrow !== true) m.material = material;
    piece.add(m);
  }
  // Quart de tour horaire vu de dessus = rotation de −π/2 autour de y.
  piece.rotation.y = (-rotation * Math.PI) / 2 + (floorFlipped(floorIndex) ? Math.PI : 0);
  return piece;
}

const CHUTE_WIDTH = 0.36;
const CHUTE_WALL = 0.1;
const CHUTE_THICKNESS = 0.03;
/** La goulotte dépasse de chaque côté de son trajet, en cases. */
const CHUTE_OVERHANG = 0.2;

/** Goulotte de secours en U, de `from` à `to` (le fond est à la hauteur du trajet). */
function chuteMesh(ch: Chute): THREE.Group {
  const dx = ch.to.x - ch.from.x;
  const dz = ch.to.z - ch.from.z;
  const length = Math.hypot(dx, dz) + 2 * CHUTE_OVERHANG;
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(length, CHUTE_THICKNESS, CHUTE_WIDTH),
    mat.chute,
  );
  base.position.y = -CHUTE_THICKNESS / 2;
  group.add(base);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(length, CHUTE_WALL, CHUTE_THICKNESS),
      mat.chute,
    );
    wall.position.set(0, CHUTE_WALL / 2, (side * CHUTE_WIDTH) / 2);
    group.add(wall);
  }
  group.position.set((ch.from.x + ch.to.x) / 2, ch.from.y, (ch.from.z + ch.to.z) / 2);
  // Axe x de la boîte aligné sur (dx, dz).
  group.rotation.y = Math.atan2(-dz, dx);
  return group;
}

/** Tube de liaison autour de la chute de la bille (mêmes x, z linéaires et y ∝ t² que path.ts). */
function linkTube(link: Link): THREE.Mesh {
  const points: THREE.Vector3[] = [];
  if (link.toFloor > 0) {
    points.push(
      new THREE.Vector3(
        link.from.x,
        link.from.y + BALL_RADIUS + LINK_TUBE.topExtension,
        link.from.z,
      ),
    );
  }
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    points.push(
      new THREE.Vector3(
        link.from.x + (link.to.x - link.from.x) * t,
        link.from.y + (link.to.y - link.from.y) * t * t + BALL_RADIUS,
        link.from.z + (link.to.z - link.from.z) * t,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, LINK_TUBE.radius, LINK_TUBE.segments, false),
    mat.tube,
  );
}

/** Tuyau droit entre deux points. */
function pipe(a: Vec3, b: Vec3): THREE.Mesh {
  const curve = new THREE.LineCurve3(
    new THREE.Vector3(a.x, a.y, a.z),
    new THREE.Vector3(b.x, b.y, b.z),
  );
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, 1, LINK_TUBE.pipeRadius, LINK_TUBE.segments, false),
    mat.tube,
  );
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

    const cx = slabCenterX(f, size);
    const route = compileFloor(floor);
    let hole: { x: number; z: number } | null = null;
    if (!route.complete) {
      const fp = fallPoint(route, size);
      const bp = cellPoint(f, size, fp.x, fp.y);
      hole = { x: bp.x - cx, z: bp.z };
    }
    if (!route.complete) {
      // Case de cassure : celle où la bille n'entre pas, ou, si elle sort de la grille, la dernière parcourue.
      const fall = route.fall;
      const last = route.steps[route.steps.length - 1];
      const inside = fall !== null && fall.x >= 0 && fall.y >= 0 && fall.x < size && fall.y < size;
      const cell = inside ? fall : last;
      if (cell !== undefined) {
        const mark = new THREE.Mesh(geo.breakMark, mat.breakMark);
        const c = cellPoint(f, size, cell.x, cell.y);
        mark.position.set(c.x, c.y + BREAK_LIFT, c.z);
        mark.renderOrder = 1;
        group.add(mark);
      }
    }
    const slab = new THREE.Mesh(
      slabGeometry(size, hole),
      hole === null ? mat.slab : mat.slabBroken,
    );
    // Boîte : centrée en y ; extrusion : déjà placée sous y = 0.
    slab.position.set(cx, level - (hole === null ? SLAB_THICKNESS / 2 : 0), 0);
    slab.userData[FLOOR_KEY] = f;
    group.add(slab);
    const grid = new THREE.GridHelper(size, size, TM.gridLine, TM.gridLine);
    grid.position.set(cx, level + LIFT_EPS / 2, 0);
    group.add(grid);

    const reversedAt = new Set(
      route.steps.filter((st) => st.reversed).map((st) => `${st.x},${st.y}`),
    );
    for (const placed of floor.pieces) {
      const piece = pieceObject(
        placed.pieceId,
        placed.rotation,
        f,
        undefined,
        reversedAt.has(`${placed.x},${placed.y}`),
      );
      at(piece, cellPoint(f, size, placed.x, placed.y));
      piece.userData[FLOOR_KEY] = f;
      group.add(piece);
    }
  });

  for (const ch of path.chutes) group.add(chuteMesh(ch));
  for (const link of path.links) group.add(linkTube(link));

  const dispenserAt = { ...path.dispenser, y: path.dispenser.y + 0.2 };
  group.add(at(new THREE.Mesh(geo.dispenser, mat.brass), dispenserAt));
  const hit = new THREE.Mesh(geo.dispenserHit, mat.hit);
  hit.userData[DISPENSER_KEY] = true;
  group.add(at(hit, dispenserAt));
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
  // Quatre montants en laiton aux coins de la colonne.
  const postGeo = new THREE.BoxGeometry(0.05, liftHeight, 0.05);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mat.post);
      post.position.set(liftX + sx * 0.3, (top + bottom) / 2, sz * 0.3);
      group.add(post);
    }
  }
  // Tuyaux : collecteur → pied de l'ascenseur, sommet de l'ascenseur → distributeur.
  const lift = { x: liftX, z: 0 };
  group.add(
    pipe(
      { ...path.collector, y: path.collector.y + BALL_RADIUS },
      { x: lift.x, y: bottom + BALL_RADIUS, z: lift.z },
    ),
  );
  group.add(
    pipe(
      { x: lift.x, y: top - BALL_RADIUS, z: lift.z },
      { ...path.dispenser, y: path.dispenser.y + 0.2 },
    ),
  );
  shadowed(group);

  return { group, liftBase: { x: liftX, y: bottom, z: 0 }, liftHeight, width };
}

/** Étage de l'objet touché (ou d'un de ses parents) ; null pour l'ascenseur, le distributeur… */
export function floorOf(obj: THREE.Object3D | null): number | null {
  for (let o = obj; o !== null; o = o.parent) {
    const f: unknown = o.userData[FLOOR_KEY];
    if (typeof f === 'number') return f;
  }
  return null;
}

/** Vrai si l'objet touché est la zone cliquable du distributeur. */
export function isDispenser(obj: THREE.Object3D): boolean {
  return obj.userData[DISPENSER_KEY] === true;
}

/** Libère les géométries propres à cette tour (les géométries de pièces sont partagées). */
export function disposeTower(view: TowerView): void {
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !Object.values(geo).includes(obj.geometry))
      obj.geometry.dispose();
    if (obj instanceof THREE.GridHelper) obj.dispose();
  });
}

/** Marque de cassure : forte en mode édition, discrète en vue normale. */
export function setBreakMarkEdit(edit: boolean): void {
  mat.breakMark.opacity = edit ? BREAK_MARK.opacityEdit : BREAK_MARK.opacityView;
}
