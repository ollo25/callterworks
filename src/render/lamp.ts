// Lampe de bureau de la tâche finale (pied, bras, abat-jour, ampoule), faite en code. L'ampoule s'allume
// avec un halo chaud et une lumière ponctuelle. Origine : dessus de la table, au centre.
import * as THREE from 'three';
import { LAMP, TOY_MATERIALS as TM } from '../data/graphics.ts';

let haloTexture: THREE.CanvasTexture | null = null;

/** Halo : dégradé radial généré en code (aucune image). */
function halo(): THREE.CanvasTexture {
  if (haloTexture !== null) return haloTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx !== null) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  haloTexture = new THREE.CanvasTexture(canvas);
  return haloTexture;
}

export interface LampView {
  group: THREE.Group;
  /** Allumage dans [0, 1]. */
  setLevel(level: number): void;
  dispose(): void;
}

export function buildLamp(): LampView {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial(TM.brass);
  const wood = new THREE.MeshStandardMaterial(TM.woodMid);
  const shadeMat = new THREE.MeshStandardMaterial({ ...LAMP.shade, side: THREE.DoubleSide });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: LAMP.bulbOff,
    emissive: LAMP.bulbLit,
    emissiveIntensity: 0,
    roughness: 0.4,
    metalness: 0,
  });
  const geometries: THREE.BufferGeometry[] = [];
  const add = (
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => {
    geometries.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Table, pied, bras articulé (deux tiges) et abat-jour penché vers le bas.
  add(new THREE.BoxGeometry(0.95, 0.06, 0.95), wood, 0, -0.03, 0);
  add(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 24), brass, -0.15, 0.025, 0);
  const lower = add(new THREE.CylinderGeometry(0.018, 0.018, 0.43, 8), brass, -0.1, 0.26, 0);
  lower.rotation.z = -0.234;
  const upper = add(new THREE.CylinderGeometry(0.018, 0.018, 0.27, 8), brass, 0.044, 0.567, 0);
  upper.rotation.z = -0.77;
  const shadeTilt = 0.5;
  const shade = add(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.04, 0.13),
        new THREE.Vector2(0.06, 0.12),
        new THREE.Vector2(0.2, -0.08),
        new THREE.Vector2(0.19, -0.08),
        new THREE.Vector2(0.05, 0.1),
      ],
      24,
    ),
    shadeMat,
    0.2,
    0.55,
    0,
  );
  shade.rotation.z = shadeTilt;
  const bulb = add(new THREE.SphereGeometry(0.05, 14, 10), bulbMat, 0.214, 0.524, 0);

  const light = new THREE.PointLight(LAMP.light.color, 0, LAMP.light.distance, LAMP.light.decay);
  light.position.copy(bulb.position).add(new THREE.Vector3(0, -0.05, 0));
  group.add(light);

  const haloMat = new THREE.SpriteMaterial({
    map: halo(),
    color: LAMP.halo.color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(haloMat);
  sprite.position.copy(bulb.position);
  sprite.scale.setScalar(LAMP.halo.size);
  group.add(sprite);

  return {
    group,
    setLevel(level: number): void {
      bulbMat.emissiveIntensity = level * LAMP.bulbIntensity;
      light.intensity = level * LAMP.light.intensity;
      haloMat.opacity = level * LAMP.halo.opacity;
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of [brass, wood, shadeMat, bulbMat, haloMat]) m.dispose();
    },
  };
}
