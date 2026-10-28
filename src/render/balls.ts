// Billes en InstancedMesh, plafonnées par RENDER_BALL_BUDGET.
// Interpolation : snapshot() avant chaque tick note la distance de chaque bille ; update() place la bille
// entre cette distance et la distance actuelle selon alpha (fraction du tick suivant déjà écoulée).
import * as THREE from 'three';
import {
  BALL_COLORS,
  BALL_MATERIAL,
  BALL_VALUE_TIERS,
  BALL_WOBBLE,
  RENDER_BALL_BUDGET,
  SPLIT_LANE,
} from '../data/graphics.ts';
import { MATERIALS } from '../data/materials.ts';
import { num, type Num } from '../core/numbers.ts';
import type { SimBall, SimState } from '../core/tick.ts';
import { samplePath, type TowerPath, type Vec3 } from './path.ts';

export const BALL_RADIUS = 0.12;

/** État de rendu d'une bille (créé à sa première apparition). */
interface BallInfo {
  /** Distance au dernier snapshot (interpolation). */
  prev: number;
  /** Phase du tangage. */
  phase: number;
  /** Écart latéral courant (voie des billes issues d'un diviseur), en cases. */
  lateral: number;
  /** Valeur dont `color` a été calculée : recalcul seulement si l'objet Decimal change. */
  value: Num | null;
  color: THREE.Color;
}

const BASE_VALUE = num(MATERIALS.bronze.value);
const TIER_COLORS = BALL_VALUE_TIERS.map((t) => new THREE.Color(t.color));
/** Palier « normal » ; repli sur le premier palier si aucun n'est marqué `plain`. */
const PLAIN_TIER = Math.max(
  0,
  BALL_VALUE_TIERS.findIndex((t) => t.plain === true),
);

/** Palier de teinte d'une valeur (indice dans BALL_VALUE_TIERS). */
function tierOf(value: Num): number {
  const ratio = value.div(BASE_VALUE).toNumber();
  let tier = 0;
  BALL_VALUE_TIERS.forEach((t, i) => {
    if (ratio >= t.minRatio) tier = i;
  });
  return tier;
}

export class BallsView {
  readonly mesh: THREE.InstancedMesh;
  private info = new WeakMap<SimBall, BallInfo>();
  private lastSeconds = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly point: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly ahead: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly colors = {
    normal: new THREE.Color(BALL_COLORS.normal),
    bonus: new THREE.Color(BALL_COLORS.bonus),
  };

  constructor() {
    const geometry = new THREE.SphereGeometry(BALL_RADIUS, 12, 8);
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: BALL_MATERIAL.roughness,
      metalness: BALL_MATERIAL.metalness,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, RENDER_BALL_BUDGET);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // La sphère englobante serait calculée une fois puis périmée : pas de culling.
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    // Couleur par bille (bronze ou bonus) : crée instanceColor.
    for (let i = 0; i < RENDER_BALL_BUDGET; i++) this.mesh.setColorAt(i, this.colors.normal);
  }

  private infoOf(ball: SimBall): BallInfo {
    let info = this.info.get(ball);
    if (info === undefined) {
      info = {
        prev: ball.distance,
        phase: Math.random() * Math.PI * 2,
        lateral: 0,
        value: null,
        color: TIER_COLORS[PLAIN_TIER] ?? this.colors.normal,
      };
      this.info.set(ball, info);
    }
    return info;
  }

  /** Teinte de la bille : palier de sa valeur ; la bille lâchée au clic garde sa couleur tant qu'elle n'a rien gagné. */
  private colorOf(ball: SimBall, info: BallInfo): THREE.Color {
    if (info.value !== ball.value) {
      info.value = ball.value;
      const tier = tierOf(ball.value);
      info.color = TIER_COLORS[tier] ?? this.colors.normal;
      if (ball.bonus && tier === PLAIN_TIER) info.color = this.colors.bonus;
    }
    return info.color;
  }

  /** À appeler juste avant chaque tick. */
  snapshot(sim: SimState): void {
    for (const ball of sim.balls) this.infoOf(ball).prev = ball.distance;
  }

  /** Billes affichées au dernier update (≤ budget). */
  get shown(): number {
    return this.mesh.count;
  }

  /** `seconds` : horloge du rendu (tangage). */
  update(
    sim: SimState,
    path: TowerPath,
    alpha: number,
    liftBase: Vec3,
    liftHeight: number,
    seconds: number,
  ): void {
    const p = this.point;
    const q = this.ahead;
    const w = 2 * Math.PI * BALL_WOBBLE.hz * seconds;
    const step = SPLIT_LANE.speed * Math.max(0, Math.min(0.25, seconds - this.lastSeconds));
    this.lastSeconds = seconds;
    let n = 0;
    for (const ball of sim.balls) {
      if (n >= RENDER_BALL_BUDGET) break;
      const info = this.infoOf(ball);
      const before = info.prev;
      let d = ball.distance;
      // Distance qui recule = bille repartie du distributeur : pas d'interpolation.
      if (before <= d) d = before + (d - before) * alpha;
      samplePath(path, d, p);
      // Tangage : décalage perpendiculaire à la direction horizontale (nul pendant une chute verticale).
      samplePath(path, Math.min(d + 0.05, path.length), q);
      const tx = q.x - p.x;
      const tz = q.z - p.z;
      const len = Math.hypot(tx, tz);
      // Voie issue d'un diviseur : l'écart s'installe progressivement (pas de saut).
      const target = ball.lane * SPLIT_LANE.offset;
      info.lateral += Math.max(-step, Math.min(step, target - info.lateral));
      if (len > 1e-4) {
        const sway = BALL_WOBBLE.amplitude * Math.sin(w + info.phase) + info.lateral;
        p.x += (-tz / len) * sway;
        p.z += (tx / len) * sway;
      }
      this.matrix.makeTranslation(p.x, p.y + BALL_RADIUS, p.z);
      this.mesh.setColorAt(n, this.colorOf(ball, info));
      this.mesh.setMatrixAt(n++, this.matrix);
    }
    // File de l'ascenseur : couches de 4 billes empilées dans la colonne.
    const diameter = 2 * BALL_RADIUS;
    const maxQueued = 4 * Math.floor(liftHeight / diameter);
    for (let j = 0; j < sim.liftQueue.length && j < maxQueued; j++) {
      if (n >= RENDER_BALL_BUDGET) break;
      const queued = sim.liftQueue[j];
      if (queued === undefined) break;
      const layer = Math.floor(j / 4);
      const k = j % 4;
      this.matrix.makeTranslation(
        liftBase.x + (k % 2 === 0 ? -1 : 1) * BALL_RADIUS,
        liftBase.y + BALL_RADIUS + layer * diameter,
        liftBase.z + (k < 2 ? -1 : 1) * BALL_RADIUS,
      );
      this.mesh.setColorAt(n, this.colorOf(queued, this.infoOf(queued)));
      this.mesh.setMatrixAt(n++, this.matrix);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor !== null) this.mesh.instanceColor.needsUpdate = true;
  }
}
