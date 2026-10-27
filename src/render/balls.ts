// Billes en InstancedMesh, plafonnées par RENDER_BALL_BUDGET.
// Interpolation : snapshot() avant chaque tick note la distance de chaque bille ; update() place la bille
// entre cette distance et la distance actuelle selon alpha (fraction du tick suivant déjà écoulée).
import * as THREE from 'three';
import { BALL_COLORS, BALL_MATERIAL, BALL_WOBBLE, RENDER_BALL_BUDGET } from '../data/graphics.ts';
import type { SimBall, SimState } from '../core/tick.ts';
import { samplePath, type TowerPath, type Vec3 } from './path.ts';

export const BALL_RADIUS = 0.12;

export class BallsView {
  readonly mesh: THREE.InstancedMesh;
  private prev = new WeakMap<SimBall, number>();
  private readonly matrix = new THREE.Matrix4();
  private readonly point: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly ahead: Vec3 = { x: 0, y: 0, z: 0 };
  /** Phase du tangage, propre à chaque bille. */
  private phase = new WeakMap<SimBall, number>();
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

  private phaseOf(ball: SimBall): number {
    let ph = this.phase.get(ball);
    if (ph === undefined) {
      ph = Math.random() * Math.PI * 2;
      this.phase.set(ball, ph);
    }
    return ph;
  }

  /** À appeler juste avant chaque tick. */
  snapshot(sim: SimState): void {
    for (const ball of sim.balls) this.prev.set(ball, ball.distance);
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
    let n = 0;
    for (const ball of sim.balls) {
      if (n >= RENDER_BALL_BUDGET) break;
      const before = this.prev.get(ball);
      let d = ball.distance;
      // Distance qui recule = bille repartie du distributeur : pas d'interpolation.
      if (before !== undefined && before <= d) d = before + (d - before) * alpha;
      samplePath(path, d, p);
      // Tangage : décalage perpendiculaire à la direction horizontale (nul pendant une chute verticale).
      samplePath(path, Math.min(d + 0.05, path.length), q);
      const tx = q.x - p.x;
      const tz = q.z - p.z;
      const len = Math.hypot(tx, tz);
      if (len > 1e-4) {
        const sway = BALL_WOBBLE.amplitude * Math.sin(w + this.phaseOf(ball));
        p.x += (-tz / len) * sway;
        p.z += (tx / len) * sway;
      }
      this.matrix.makeTranslation(p.x, p.y + BALL_RADIUS, p.z);
      this.mesh.setColorAt(n, ball.bonus ? this.colors.bonus : this.colors.normal);
      this.mesh.setMatrixAt(n++, this.matrix);
    }
    // File de l'ascenseur : couches de 4 billes empilées dans la colonne.
    const diameter = 2 * BALL_RADIUS;
    const maxQueued = 4 * Math.floor(liftHeight / diameter);
    for (let j = 0; j < sim.liftQueue.length && j < maxQueued; j++) {
      if (n >= RENDER_BALL_BUDGET) break;
      const layer = Math.floor(j / 4);
      const k = j % 4;
      this.matrix.makeTranslation(
        liftBase.x + (k % 2 === 0 ? -1 : 1) * BALL_RADIUS,
        liftBase.y + BALL_RADIUS + layer * diameter,
        liftBase.z + (k < 2 ? -1 : 1) * BALL_RADIUS,
      );
      this.mesh.setColorAt(n, this.colors.normal);
      this.mesh.setMatrixAt(n++, this.matrix);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor !== null) this.mesh.instanceColor.needsUpdate = true;
  }
}
