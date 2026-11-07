// Scène 3D : fond, sol, lumière principale avec ombre douce, lumière d'ambiance, caméra (le plateau s'y ajoute).
// Lit des réglages (data/) ; ne modifie jamais l'état du jeu.
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from 'three';
import { CAMERA, FLOOR, LIGHTS, MAX_PIXEL_RATIO, RENDERER } from '../data/graphics.ts';
import { PALETTE } from '../data/palette.ts';

export interface SceneKit {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Redessine la scène (alpha = fraction de tick, pour l'interpolation des futurs objets animés). */
  render(alpha: number): void;
  /** Libère tout : géométries, matériaux, ombres, rendu, écouteurs et canvas. */
  dispose(): void;
}

export function createScene(container: HTMLElement): SceneKit {
  const renderer = new WebGLRenderer({ antialias: RENDERER.antialias });
  renderer.shadowMap.enabled = RENDERER.shadows;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(PALETTE.background);

  const camera = new PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
  camera.position.set(...CAMERA.position);
  camera.lookAt(...CAMERA.target);

  const floorGeometry = new PlaneGeometry(FLOOR.size, FLOOR.size);
  floorGeometry.rotateX(-Math.PI / 2);
  const floorMaterial = new MeshStandardMaterial({ color: PALETTE.floor });
  const floor = new Mesh(floorGeometry, floorMaterial);
  floor.receiveShadow = true;
  scene.add(floor);

  const { sun: sunSpec, hemisphere } = LIGHTS;
  const sun = new DirectionalLight(PALETTE.sun, sunSpec.intensity);
  sun.position.set(...sunSpec.position);
  sun.castShadow = true;
  const { shadow } = sunSpec;
  sun.shadow.mapSize.set(shadow.mapSize, shadow.mapSize);
  sun.shadow.camera.left = -shadow.extent;
  sun.shadow.camera.right = shadow.extent;
  sun.shadow.camera.top = shadow.extent;
  sun.shadow.camera.bottom = -shadow.extent;
  sun.shadow.camera.near = shadow.near;
  sun.shadow.camera.far = shadow.far;
  sun.shadow.radius = shadow.radius;
  sun.shadow.bias = shadow.bias;
  scene.add(sun);

  scene.add(
    new HemisphereLight(PALETTE.hemisphereSky, PALETTE.hemisphereGround, hemisphere.intensity),
  );

  function resize(): void {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  return {
    renderer,
    scene,
    camera,
    render(): void {
      renderer.render(scene, camera);
    },
    dispose(): void {
      window.removeEventListener('resize', resize);
      floorGeometry.dispose();
      floorMaterial.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
