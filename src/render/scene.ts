// Scène Three.js : renderer, caméra orbitale, lumières, redimensionnement.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface Scene3D {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  render(): void;
}

export function createScene(container: HTMLElement): Scene3D {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d1f24);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3f4a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(6, 12, 8);
  scene.add(sun);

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
}
