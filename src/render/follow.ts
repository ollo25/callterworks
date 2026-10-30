// Caméra qui suit la réaction (mode activable) : glisse en douceur vers le centre des mécanismes en
// mouvement en gardant l'angle et la distance. Toute manipulation de la caméra par le joueur
// (OrbitControls : glisser, molette) désactive le suivi.
import * as THREE from 'three';
import { FOLLOW } from '../data/graphics.ts';
import { damp } from './easing.ts';
import type { Scene3D } from './scene.ts';

export class CameraFollow {
  enabled = false;
  private readonly delta = new THREE.Vector3();

  constructor(private readonly s: Scene3D) {
    s.controls.addEventListener('start', () => {
      this.enabled = false;
    });
  }

  toggle(): void {
    this.enabled = !this.enabled;
  }

  /** `goal` : point à suivre (null = aucun mécanisme en mouvement : la caméra reste où elle est). */
  update(dt: number, goal: THREE.Vector3 | null): void {
    const { controls, camera } = this.s;
    if (!this.enabled || goal === null || !controls.enabled) return;
    const k = 1 - damp(1, 0, FOLLOW.rate, dt);
    this.delta.copy(goal).sub(controls.target).multiplyScalar(k);
    camera.position.add(this.delta);
    controls.target.add(this.delta);
  }
}
