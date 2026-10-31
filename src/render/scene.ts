// Scène Three.js : renderer, caméra orbitale, lumières, redimensionnement.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LOOK, SHADOW } from '../data/graphics.ts';

/** Direction de la lumière principale (commune aux styles). */
const SUN_POSITION = [6, 12, 8] as const;

export interface Scene3D {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  sun: THREE.DirectionalLight;
  render(): void;
}

export function createScene(container: HTMLElement): Scene3D {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.style.background = LOOK.background;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Environnement généré en code (reflets sur le métal) : aucun fichier image.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = LOOK.lights.environmentIntensity;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  const hemi = LOOK.lights.hemisphere;
  scene.add(new THREE.HemisphereLight(hemi.sky, hemi.ground, hemi.intensity));
  const sun = new THREE.DirectionalLight(LOOK.lights.sun.color, LOOK.lights.sun.intensity);
  sun.position.set(...SUN_POSITION);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW.mapSize, SHADOW.mapSize);
  sun.shadow.bias = SHADOW.bias;
  scene.add(sun, sun.target);

  const resize = (): void => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    controls,
    sun,
    render: () => {
      // update() ne teste pas `enabled` : en vue d'édition, la caméra est placée à la main.
      if (controls.enabled) controls.update();
      renderer.render(scene, camera);
    },
  };
}

/** Place la caméra pour voir la tour entière (de topY à bottomY, largeur `width`). */
export function frameTower(s: Scene3D, topY: number, bottomY: number, width: number): void {
  const centerY = (topY + bottomY) / 2;
  const span = Math.max(topY - bottomY, width) + 2;
  const dist = span / (2 * Math.tan((s.camera.fov * Math.PI) / 360)) + width;
  s.controls.target.set(0, centerY, 0);
  s.camera.position.set(dist * 0.6, centerY + span * 0.35, dist * 0.8);
  s.controls.update();
  // Ombre : la boîte de la lumière englobe la tour.
  const r = Math.max(span, width) / 2 + SHADOW.margin;
  const [lx, ly, lz] = SUN_POSITION;
  const len = Math.hypot(lx, ly, lz);
  s.sun.target.position.set(0, centerY, 0);
  s.sun.position.set((lx / len) * r * 2, centerY + (ly / len) * r * 2, (lz / len) * r * 2);
  const cam = s.sun.shadow.camera;
  cam.left = -r * 1.5;
  cam.right = r * 1.5;
  cam.top = r * 1.5;
  cam.bottom = -r * 1.5;
  cam.near = 0.1;
  cam.far = r * 5;
  cam.updateProjectionMatrix();
}

const projected = new THREE.Vector3();

/** Projette un point monde en pixels de la fenêtre ; false s'il est derrière la caméra. Sans allocation. */
export function projectToScreen(
  s: Scene3D,
  x: number,
  y: number,
  z: number,
  out: { x: number; y: number },
): boolean {
  projected.set(x, y, z).project(s.camera);
  if (projected.z > 1) return false;
  // Le canvas couvre toute la fenêtre (#app 100vw × 100vh) : pas de lecture de mise en page.
  out.x = ((projected.x + 1) / 2) * window.innerWidth;
  out.y = ((1 - projected.y) / 2) * window.innerHeight;
  return true;
}
