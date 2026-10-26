// Billes en InstancedMesh, plafonnées par RENDER_BALL_BUDGET.
// Interpolation : snapshot() avant chaque tick note la distance de chaque bille ; update() place la bille
// entre cette distance et la distance actuelle selon alpha (fraction du tick suivant déjà écoulée).
import * as THREE from 'three';
import { RENDER_BALL_BUDGET } from '../data/graphics.ts';
import type { SimBall, SimState } from '../core/tick.ts';
import { samplePath, type TowerPath, type Vec3 } from './path.ts';

export const BALL_RADIUS = 0.12;

export class BallsView {
  readonly mesh: THREE.InstancedMesh;
  private prev = new WeakMap<SimBall, number>();
  private readonly matrix = new THREE.Matrix4();
  private readonly point: Vec3 = { x: 0, y: 0, z: 0 };

  constructor() {
    const geometry = new THREE.SphereGeometry(BALL_RADIUS, 12, 8);
    const material = new THREE.MeshStandardMaterial({
      color: 0xb87333,
      roughness: 0.35,
      metalness: 0.7,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, RENDER_BALL_BUDGET);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // La sphère englobante serait calculée une fois puis périmée : pas de culling.
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  /** À appeler juste avant chaque tick. */
  snapshot(sim: SimState): void {
    for (const ball of sim.balls) this.prev.set(ball, ball.distance);
  }

  /** Billes affichées au dernier update (≤ budget). */
  get shown(): number {
    return this.mesh.count;
  }

  update(sim: SimState, path: TowerPath, alpha: number, liftBase: Vec3, liftHeight: number): void {
    const p = this.point;
    let n = 0;
    for (const ball of sim.balls) {
      if (n >= RENDER_BALL_BUDGET) break;
      const before = this.prev.get(ball);
      let d = ball.distance;
      // Distance qui recule = bille repartie du distributeur : pas d'interpolation.
      if (before !== undefined && before <= d) d = before + (d - before) * alpha;
      samplePath(path, d, p);
      this.matrix.makeTranslation(p.x, p.y + BALL_RADIUS, p.z);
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
      this.mesh.setMatrixAt(n++, this.matrix);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
