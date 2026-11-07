// Éclats et poussière : une seule réserve instanciée (un seul appel de rendu), aucune création pendant le jeu.
// Le mouvement se calcule depuis l'âge de la particule : le hasard est un petit hachage déterministe (pas de Math.random).
import {
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  IcosahedronGeometry,
  type Scene,
} from 'three';
import { PARTICLES } from '../data/feel.ts';
import { TINT_NEUTRAL } from '../data/palette.ts';

export interface BurstSpec {
  /** Nombre de particules (borné par la réserve), couleurs tirées en alternance, taille (unités de la scène). */
  count: number;
  colors: readonly number[];
  size: number;
  /** Vitesse horizontale (unités/s) min/max, vitesse verticale ajoutée (unités/s). */
  speedMin: number;
  speedMax: number;
  upward: number;
  /** Gravité (unités/s², positive = retombe) et durée de vie (s). */
  gravity: number;
  life: number;
  /** `burst` : rétrécit en vieillissant ; `puff` : gonfle puis se dissipe (poussière). */
  shape: 'burst' | 'puff';
}

export interface Particles {
  /** Lance une gerbe depuis (x, y, z) à l'instant `time` (secondes de jeu). */
  burst(spec: BurstSpec, x: number, y: number, z: number, time: number): void;
  update(time: number): void;
  dispose(): void;
}

/** Hachage déterministe dans [0 ; 1[. */
function hash(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createParticles(scene: Scene): Particles {
  const pool = PARTICLES.pool;
  const geometry = new IcosahedronGeometry(1, 1);
  const material = new MeshBasicMaterial({ color: TINT_NEUTRAL });
  const mesh = new InstancedMesh(geometry, material, pool);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0;
  scene.add(mesh);

  const born = new Float32Array(pool).fill(-1);
  const life = new Float32Array(pool);
  const size = new Float32Array(pool);
  const gravity = new Float32Array(pool);
  const origin = new Float32Array(pool * 3);
  const velocity = new Float32Array(pool * 3);
  const colors = new Uint32Array(pool);
  const puff = new Uint8Array(pool);
  let head = 0;
  let counter = 0;

  const dummy = new Object3D();
  const color = new Color();

  function burst(spec: BurstSpec, x: number, y: number, z: number, time: number): void {
    counter++;
    const count = Math.min(Math.round(spec.count), pool);
    for (let i = 0; i < count; i++) {
      const seed = counter * 131 + i * 17;
      const angle = hash(seed) * Math.PI * 2;
      const speed = spec.speedMin + (spec.speedMax - spec.speedMin) * hash(seed + 1);
      const k = head;
      head = (head + 1) % pool;
      born[k] = time;
      life[k] =
        spec.life * (PARTICLES.lifeVariation.min + PARTICLES.lifeVariation.spread * hash(seed + 2));
      size[k] =
        spec.size * (PARTICLES.sizeVariation.min + PARTICLES.sizeVariation.spread * hash(seed + 3));
      gravity[k] = spec.gravity;
      origin[k * 3] = x;
      origin[k * 3 + 1] = y;
      origin[k * 3 + 2] = z;
      velocity[k * 3] = Math.cos(angle) * speed;
      velocity[k * 3 + 1] =
        spec.upward *
        (PARTICLES.upwardVariation.min + PARTICLES.upwardVariation.spread * hash(seed + 4));
      velocity[k * 3 + 2] = Math.sin(angle) * speed * PARTICLES.depth;
      colors[k] = spec.colors[i % spec.colors.length] ?? TINT_NEUTRAL;
      puff[k] = spec.shape === 'puff' ? 1 : 0;
    }
  }

  function update(time: number): void {
    let n = 0;
    for (let k = 0; k < pool; k++) {
      const age = time - born[k]!;
      if (born[k]! < 0 || age < 0 || age >= life[k]!) continue;
      const u = age / life[k]!;
      const g = gravity[k]!;
      dummy.position.set(
        origin[k * 3]! + velocity[k * 3]! * age,
        origin[k * 3 + 1]! + velocity[k * 3 + 1]! * age - 0.5 * g * age * age,
        origin[k * 3 + 2]! + velocity[k * 3 + 2]! * age,
      );
      const scale =
        puff[k] === 1
          ? size[k]! * Math.sin(Math.PI * Math.pow(u, PARTICLES.puffCurve))
          : size[k]! * Math.sqrt(1 - u);
      dummy.scale.setScalar(Math.max(0.0001, scale));
      dummy.rotation.set(age * PARTICLES.spinX + k, age * PARTICLES.spinY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(n, color.setHex(colors[k]!));
      n++;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    burst,
    update,
    dispose(): void {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
