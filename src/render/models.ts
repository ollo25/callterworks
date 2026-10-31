// Modèles 3D des mécanismes, faits en code (aucun asset). Style « jouets en bois et laiton ».
// Un modèle = une liste de pièces (géométrie + matériau partagés par type + fonction de pose). La pose
// donne la matrice locale d'une pièce pour un avancement p dans [0, 1] (0 = repos, 1 = fin de la durée du
// mécanisme). Repère local : origine au centre de la case au niveau du sol, entrée S = +z, sortie N = −z,
// E = +x, y vers le haut ; 1 case = 1 unité. La rotation de la case et le miroir (levier) sont gérés ici
// (le miroir change les poses, jamais une échelle négative).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ANIM, ARROW, LOOK } from '../data/graphics.ts';
import { MECHANISMS, type Dir, type MechanismId } from '../data/mechanisms.ts';
import { mirrorDir } from '../core/grid.ts';
import { makeMaterial } from './materials.ts';
import {
  dampedSine,
  easeInOutCubic,
  easeInQuad,
  easeOutBack,
  easeOutQuad,
  lerp,
  segment,
} from './easing.ts';

export interface PartDef {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Écrit dans `out` la matrice locale de la pièce pour l'avancement p. */
  pose(p: number, out: THREE.Matrix4): THREE.Matrix4;
}

// ---------- Matériaux partagés ----------

// Matériaux partagés par rôle : les valeurs viennent de LOOK (data/graphics.ts), voir render/materials.ts.
export const toyMaterials = {
  woodLight: makeMaterial('woodLight'),
  woodMid: makeMaterial('woodMid'),
  paintRed: makeMaterial('paintRed'),
  paintYellow: makeMaterial('paintYellow'),
  paintBlue: makeMaterial('paintBlue'),
  paintGreen: makeMaterial('paintGreen'),
  brass: makeMaterial('brass'),
  steel: makeMaterial('steel'),
  iron: makeMaterial('iron'),
  vertex: makeMaterial('vertex'),
  water: makeMaterial('water'),
  balloon: makeMaterial('balloon'),
  string: makeMaterial('string'),
  arrow: new THREE.MeshBasicMaterial({ color: LOOK.arrow, side: THREE.DoubleSide }),
};

/** Matériaux dont la teinte suit le niveau du mécanisme (bois, laiton, or) : voir instances.ts. */
export const levelTinted: ReadonlySet<THREE.Material> = new Set([
  toyMaterials.woodLight,
  toyMaterials.woodMid,
  toyMaterials.paintRed,
  toyMaterials.paintYellow,
  toyMaterials.paintBlue,
  toyMaterials.paintGreen,
  toyMaterials.brass,
]);

/** Boîte aux arêtes arrondies si le style le demande (planches, bras, marteau…), sinon boîte simple. */
function box(w: number, h: number, d: number): THREE.BufferGeometry {
  const r = LOOK.roundRadius;
  return r > 0
    ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2))
    : new THREE.BoxGeometry(w, h, d);
}

// ---------- Géométries partagées ----------

function colored(source: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  // Sans index : les boîtes simples et arrondies ont des index différents, et la fusion les exige identiques.
  const g = source.index !== null ? source.toNonIndexed() : source;
  const c = new THREE.Color(hex);
  const n = g.getAttribute('position').count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    data[i * 3] = c.r;
    data[i * 3 + 1] = c.g;
    data[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return g;
}

function dominoGeometry(): THREE.BufferGeometry {
  const body = box(0.15, 0.3, 0.05).translate(0, 0.15, 0);
  const parts = [colored(body, LOOK.domino.body)];
  // Ligne médiane et points sur la face sud (+z), visibles quand le domino est debout ou couché.
  const face = 0.0255;
  parts.push(
    colored(new THREE.BoxGeometry(0.12, 0.012, 0.004).translate(0, 0.15, face), LOOK.domino.pip),
  );
  // Points : 2 en diagonale en haut, 3 en diagonale en bas (un « 2-3 »), pour ne pas dessiner un visage.
  for (const [x, y] of [
    [-0.035, 0.235],
    [0.035, 0.195],
    [-0.04, 0.1],
    [0, 0.075],
    [0.04, 0.05],
  ] as const) {
    parts.push(
      colored(new THREE.BoxGeometry(0.026, 0.026, 0.004).translate(x, y, face), LOOK.domino.pip),
    );
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  if (merged === null) throw new Error('fusion des dominos impossible');
  return merged;
}

function arrowGeometry(): THREE.BufferGeometry {
  const a = ARROW.size;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -a, -a, 0, a, a, 0, a], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  return g;
}

function bucketGeometry(): THREE.BufferGeometry {
  // Profil (rayon, hauteur) d'un seau évasé à parois épaisses, ouvert en haut.
  const pts = [
    [0, 0],
    [0.13, 0],
    [0.17, 0.24],
    [0.15, 0.24],
    [0.12, 0.025],
    [0, 0.025],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 20);
}

function bellGeometry(): THREE.BufferGeometry {
  // Cloche suspendue : l'origine est au point d'attache, elle pend vers −y.
  const pts = [
    [0, 0],
    [0.03, -0.01],
    [0.05, -0.06],
    [0.07, -0.12],
    [0.11, -0.19],
    [0.12, -0.21],
    [0.1, -0.21],
    [0.065, -0.14],
    [0.04, -0.06],
    [0, -0.03],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 20);
}

function prismGeometry(): THREE.BufferGeometry {
  // Pivot triangulaire : triangle extrudé le long de z.
  const shape = new THREE.Shape();
  shape.moveTo(-0.09, 0);
  shape.lineTo(0.09, 0);
  shape.lineTo(0, 0.11);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false }).translate(
    0,
    0,
    -0.07,
  );
}

export const geo = {
  plank: box(0.34, 0.03, 0.96).translate(0, 0.015, 0),
  domino: dominoGeometry(),
  arrow: arrowGeometry(),
  rampBoard: box(0.4, 0.035, 0.98),
  rampRail: box(0.03, 0.07, 0.98),
  ball: new THREE.SphereGeometry(0.07, 16, 12),
  /** Bras de levier : s'étend de l'origine vers +z. */
  arm: box(0.09, 0.03, 0.46).translate(0, 0, 0.23),
  prism: prismGeometry(),
  bucket: bucketGeometry(),
  hoop: new THREE.TorusGeometry(0.15, 0.012, 6, 20).rotateX(Math.PI / 2),
  /** Cylindre de hauteur 1 sur +y (mis à l'échelle en y : eau, tuyau, ficelle, manche). */
  water: new THREE.CylinderGeometry(0.14, 0.14, 1, 20).translate(0, 0.5, 0),
  pipe: new THREE.CylinderGeometry(0.022, 0.022, 1, 10).translate(0, 0.5, 0),
  /** Poteau de hauteur 1 sur +y. */
  post: new THREE.BoxGeometry(0.05, 1, 0.05).translate(0, 0.5, 0),
  balloon: new THREE.SphereGeometry(0.14, 20, 14),
  weight: box(0.09, 0.07, 0.09).translate(0, 0.035, 0),
  beam: box(0.46, 0.045, 0.05),
  bell: bellGeometry(),
  hammerHead: box(0.05, 0.05, 0.07),
};

// ---------- Aides de pose ----------

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quat2 = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _axis = new THREE.Vector3();
const _a = new THREE.Matrix4();
const _b = new THREE.Matrix4();

/** Matrice de translation (x, y, z), rotation d'Euler (rx, ry, rz) et échelle (sx, sy, sz). */
function trs(
  out: THREE.Matrix4,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Matrix4 {
  _quat.setFromEuler(_euler.set(rx, ry, rz));
  return out.compose(_pos.set(x, y, z), _quat, _scale.set(sx, sy, sz));
}

/** out = T(pivot) · Rx(angle) · T(−pivot) · rest. */
function rotateXAbout(
  out: THREE.Matrix4,
  py: number,
  pz: number,
  angle: number,
  rest: THREE.Matrix4,
): THREE.Matrix4 {
  trs(_a, 0, py, pz, angle, 0, 0);
  trs(_b, 0, -py, -pz);
  return out.multiplyMatrices(_a, _b).multiply(rest);
}

function part(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pose: (p: number, out: THREE.Matrix4) => THREE.Matrix4,
): PartDef {
  return { geometry, material, pose };
}

/** Pièce immobile à la position et à l'échelle données. */
function fixed(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  ry = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): PartDef {
  return part(geometry, material, (_p, out) => trs(out, x, y, z, 0, ry, 0, sx, sy, sz));
}

const PLANK_TOP = 0.03;

// ---------- Modèles ----------

function dominoParts(): PartDef[] {
  const parts: PartDef[] = [fixed(geo.plank, toyMaterials.woodLight, 0, 0, 0)];
  const a = ANIM.domino;
  for (let i = 0; i < a.count; i++) {
    const z = 0.33 - 0.22 * i;
    // Chute en cascade : chaque domino tombe vers le nord quand le précédent l'atteint.
    const from = i * a.cascadeStep;
    parts.push(
      part(geo.domino, toyMaterials.vertex, (p, out) =>
        trs(out, 0, PLANK_TOP, z, -a.fallAngle * easeInQuad(segment(p, from, from + a.fallSpan))),
      ),
    );
  }
  return parts;
}

const RAMP_SLOPE = Math.atan(0.25 / 0.9);
const RAMP_CENTER_Y = 0.175;

function rampeParts(): PartDef[] {
  const s = Math.sin(RAMP_SLOPE);
  const c = Math.cos(RAMP_SLOPE);
  const ballRadius = 0.07;
  const lift = 0.0175 + ballRadius;
  return [
    fixed(geo.plank, toyMaterials.woodLight, 0, 0, 0),
    part(geo.rampBoard, toyMaterials.paintBlue, (_p, out) =>
      trs(out, 0, RAMP_CENTER_Y, 0, -RAMP_SLOPE),
    ),
    part(geo.rampRail, toyMaterials.woodLight, (_p, out) =>
      trs(out, -0.19, RAMP_CENTER_Y + 0.03 * c, 0.03 * s, -RAMP_SLOPE),
    ),
    part(geo.rampRail, toyMaterials.woodLight, (_p, out) =>
      trs(out, 0.19, RAMP_CENTER_Y + 0.03 * c, 0.03 * s, -RAMP_SLOPE),
    ),
    // La bille roule en accélérant jusqu'au bas de la rampe.
    part(geo.ball, toyMaterials.steel, (p, out) => {
      const u = -0.42 + 0.84 * easeInQuad(p);
      // Descente D = (0, −sin s, −cos s), normale N = (0, cos s, −sin s).
      return trs(out, 0, RAMP_CENTER_Y - u * s + lift * c, -u * c - lift * s);
    }),
  ];
}

const LEVER_PIVOT_Y = 0.11;

function levierParts(mirror: boolean): PartDef[] {
  const side = mirror ? -1 : 1;
  // Axe horizontal à 45° : les bras sud et est (ouest en miroir) basculent en sens inverse.
  const tilt = (p: number): number =>
    side * lerp(-ANIM.levier.tilt, ANIM.levier.tilt, easeOutBack(p, ANIM.levier.overshoot));
  const arm = (ry: number): ((p: number, out: THREE.Matrix4) => THREE.Matrix4) => {
    return (p, out) => {
      _axis.set(side, 0, 1).normalize();
      _quat2.setFromAxisAngle(_axis, tilt(p));
      _quat.setFromEuler(_euler.set(0, ry, 0));
      return out.compose(
        _pos.set(0, LEVER_PIVOT_Y, 0),
        _quat2.multiply(_quat),
        _scale.set(1, 1, 1),
      );
    };
  };
  return [
    fixed(geo.plank, toyMaterials.woodLight, 0, 0, 0.25, 0, 1, 1, 0.5),
    fixed(geo.plank, toyMaterials.woodLight, side * 0.25, 0, 0, (side * Math.PI) / 2, 1, 1, 0.5),
    fixed(geo.prism, toyMaterials.brass, 0, 0, 0, (side * Math.PI) / 4),
    part(geo.arm, toyMaterials.paintRed, arm(0)),
    part(geo.arm, toyMaterials.paintRed, arm((side * Math.PI) / 2)),
  ];
}

const BUCKET_PIVOT_Z = -0.14;

function seauParts(): PartDef[] {
  const a = ANIM.seau;
  const tip = (p: number): number => -a.tipAngle * easeInOutCubic(segment(p, a.fillEnd, 1));
  const fill = (p: number): number => segment(p, 0, a.fillEnd);
  const waterHeight = (p: number): number =>
    Math.max(
      0.001,
      (a.restWater + a.fullWater * fill(p)) * (1 - easeInQuad(segment(p, a.fillEnd, a.drainEnd))),
    );
  const rest = new THREE.Matrix4();
  const tilted = (p: number, out: THREE.Matrix4, restMatrix: THREE.Matrix4): THREE.Matrix4 =>
    rotateXAbout(out, PLANK_TOP, BUCKET_PIVOT_Z, tip(p), restMatrix);
  const hoop = (y: number, r: number): PartDef =>
    part(geo.hoop, toyMaterials.brass, (p, out) =>
      tilted(p, out, trs(rest, 0, PLANK_TOP + y, 0, 0, 0, 0, r, 1, r)),
    );
  return [
    fixed(geo.plank, toyMaterials.woodLight, 0, 0, 0),
    part(geo.bucket, toyMaterials.paintYellow, (p, out) =>
      tilted(p, out, trs(rest, 0, PLANK_TOP, 0)),
    ),
    hoop(0.07, 0.94),
    hoop(0.18, 1.06),
    part(geo.water, toyMaterials.water, (p, out) =>
      tilted(p, out, trs(rest, 0, PLANK_TOP + 0.01, 0, 0, 0, 0, 0.95, waterHeight(p), 0.95)),
    ),
    // Robinet : poteau, tuyau horizontal et goulot ; le filet d'eau tombe tant que le seau se remplit.
    fixed(geo.post, toyMaterials.woodMid, 0, PLANK_TOP, 0.45, 0, 1, 0.4, 1),
    part(geo.pipe, toyMaterials.brass, (_p, out) =>
      trs(out, 0, 0.4, 0.45, -Math.PI / 2, 0, 0, 1, 0.35, 1),
    ),
    fixed(geo.pipe, toyMaterials.brass, 0, 0.34, 0.1, 0, 1.4, 0.07, 1.4),
    part(geo.pipe, toyMaterials.water, (p, out) => {
      const top = 0.34;
      const surface = PLANK_TOP + 0.01 + waterHeight(p);
      const open = fill(p) < 1 ? 1 : 0;
      return trs(out, 0, surface, 0.1, 0, 0, 0, 0.5, Math.max(0.0001, (top - surface) * open), 0.5);
    }),
  ];
}

function ballonParts(): PartDef[] {
  const a = ANIM.ballon;
  const tug = (p: number): number => a.tug * easeOutQuad(segment(p, a.tugStart, 1));
  const balloonY = (p: number): number =>
    a.restY + a.rise * easeInOutCubic(segment(p, 0, a.riseEnd)) + tug(p);
  const radiusY = 0.14 * 1.25;
  return [
    fixed(geo.plank, toyMaterials.woodLight, 0, 0, 0),
    part(geo.weight, toyMaterials.iron, (p, out) => trs(out, 0, PLANK_TOP + tug(p), 0)),
    part(geo.balloon, toyMaterials.balloon, (p, out) =>
      trs(out, 0, PLANK_TOP + balloonY(p), 0, 0, 0, 0, 1, 1.25, 1),
    ),
    // Ficelle du poids au bas du ballon.
    part(geo.pipe, toyMaterials.string, (p, out) => {
      const bottom = PLANK_TOP + tug(p) + 0.07;
      const length = Math.max(0.005, PLANK_TOP + balloonY(p) - radiusY - bottom);
      return trs(out, 0, bottom, 0, 0, 0, 0, 0.4, length, 0.4);
    }),
  ];
}

const BEAM_Y = 0.4;
const BELL_PIVOT_Y = 0.38;
const HAMMER = { y: 0.12, z: 0.28, length: 0.2 } as const;

function clocheParts(): PartDef[] {
  const a = ANIM.cloche;
  const hammerAngle = (p: number): number =>
    p < a.strikeAt
      ? lerp(a.hammerRest, a.hammerStrike, easeInQuad(p / a.strikeAt))
      : lerp(a.hammerStrike, a.hammerEnd, easeOutQuad(segment(p, a.strikeAt, a.recoilEnd)));
  const bellAngle = (p: number): number =>
    dampedSine(segment(p, a.strikeAt, 1), a.bellAmplitude, a.bellDecay, a.bellCycles);
  return [
    fixed(geo.plank, toyMaterials.woodLight, 0, 0, 0),
    fixed(geo.post, toyMaterials.paintGreen, -0.2, PLANK_TOP, 0, 0, 1, 0.38, 1),
    fixed(geo.post, toyMaterials.paintGreen, 0.2, PLANK_TOP, 0, 0, 1, 0.38, 1),
    fixed(geo.beam, toyMaterials.paintGreen, 0, BEAM_Y, 0),
    part(geo.bell, toyMaterials.brass, (p, out) => trs(out, 0, BELL_PIVOT_Y, 0, bellAngle(p))),
    // Marteau : manche et tête pivotent autour d'un axe devant la cloche.
    part(geo.pipe, toyMaterials.woodMid, (p, out) =>
      trs(out, 0, HAMMER.y, HAMMER.z, hammerAngle(p), 0, 0, 1, HAMMER.length, 1),
    ),
    part(geo.hammerHead, toyMaterials.iron, (p, out) => {
      const angle = hammerAngle(p);
      return trs(
        out,
        0,
        HAMMER.y + HAMMER.length * Math.cos(angle),
        HAMMER.z + HAMMER.length * Math.sin(angle),
        angle,
      );
    }),
  ];
}

const FACTORIES: Partial<Record<MechanismId, (mirror: boolean) => PartDef[]>> = {
  domino: dominoParts,
  rampe: rampeParts,
  levier: levierParts,
  seau: seauParts,
  ballon: ballonParts,
  cloche: clocheParts,
};

/** Pièces d'un modèle (une flèche de sortie par sortie, en plus). Modèle générique pour fourche et porte ET :
 * une planche et les flèches. Les listes sont mises en cache : mêmes géométries et matériaux partout. */
const cache = new Map<string, PartDef[]>();

const ARROW_POS: Record<Dir, { x: number; z: number }> = {
  N: { x: 0, z: -0.34 },
  E: { x: 0.34, z: 0 },
  S: { x: 0, z: 0.34 },
  W: { x: -0.34, z: 0 },
};
const ARROW_ANGLE: Record<Dir, number> = { N: 0, E: -Math.PI / 2, S: Math.PI, W: Math.PI / 2 };

export function modelParts(id: MechanismId, mirror: boolean): PartDef[] {
  const key = `${id}/${mirror}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const make = FACTORIES[id];
  const parts =
    make === undefined ? [fixed(geo.plank, toyMaterials.woodLight, 0, 0, 0)] : make(mirror);
  for (const base of MECHANISMS[id].outputs) {
    const out = mirror ? mirrorDir(base) : base;
    parts.push(
      fixed(
        geo.arrow,
        toyMaterials.arrow,
        ARROW_POS[out].x,
        PLANK_TOP + 0.004,
        ARROW_POS[out].z,
        ARROW_ANGLE[out],
      ),
    );
  }
  cache.set(key, parts);
  return parts;
}

/** Mécanisme au repos (p = 0) en objets Three.js indépendants : aperçu fantôme de l'éditeur. */
export function staticModel(
  id: MechanismId,
  mirror: boolean,
  material?: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const m = new THREE.Matrix4();
  for (const part of modelParts(id, mirror)) {
    const mesh = new THREE.Mesh(part.geometry, material ?? part.material);
    part.pose(0, m);
    mesh.applyMatrix4(m);
    group.add(mesh);
  }
  return group;
}
