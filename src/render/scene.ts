// Scène 3D : fond, sol, lumière principale avec ombre douce, lumière d'ambiance, caméra (le plateau s'y ajoute).
// Couleurs, matières et lumières viennent du style choisi (data/styles/) ; ne modifie jamais l'état du jeu.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  NeutralToneMapping,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
  type Texture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CAMERA, FLOOR, LIGHTS, MAX_PIXEL_RATIO, RENDERER } from '../data/graphics.ts';
import type { StyleKit } from './styleKit.ts';

export interface SceneKit {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Redessine la scène (alpha = fraction de tick, pour l'interpolation des futurs objets animés). */
  render(alpha: number): void;
  /** Libère tout : géométries, matériaux, ombres, rendu, écouteurs et canvas. */
  dispose(): void;
}

const TONE_MAPPING = {
  none: NoToneMapping,
  aces: ACESFilmicToneMapping,
  neutral: NeutralToneMapping,
} as const;

export function createScene(container: HTMLElement, kit: StyleKit): SceneKit {
  const { palette, lights } = kit.style;
  const renderer = new WebGLRenderer({ antialias: RENDERER.antialias });
  renderer.shadowMap.enabled = RENDERER.shadows;
  renderer.toneMapping = TONE_MAPPING[lights.toneMapping];
  renderer.toneMappingExposure = lights.exposure;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(palette.background);

  // Reflets : une pièce éclairée fabriquée en code (aucune image), pour les matières vernies et métalliques.
  let environment: Texture | null = null;
  if (lights.environment > 0) {
    const generator = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    environment = generator.fromScene(room, 0.04).texture;
    scene.environment = environment;
    scene.environmentIntensity = lights.environment;
    room.dispose();
    generator.dispose();
  }

  const camera = new PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
  camera.position.set(...CAMERA.position);
  camera.lookAt(...CAMERA.target);

  const floorGeometry = new PlaneGeometry(FLOOR.size, FLOOR.size);
  floorGeometry.rotateX(-Math.PI / 2);
  const floor = new Mesh(floorGeometry, kit.floor);
  floor.receiveShadow = true;
  scene.add(floor);

  const { shadow } = LIGHTS.sun;
  const sun = new DirectionalLight(palette.sun, lights.sunIntensity);
  sun.position.set(...lights.sunPosition);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadow.mapSize, shadow.mapSize);
  sun.shadow.camera.left = -shadow.extent;
  sun.shadow.camera.right = shadow.extent;
  sun.shadow.camera.top = shadow.extent;
  sun.shadow.camera.bottom = -shadow.extent;
  sun.shadow.camera.near = shadow.near;
  sun.shadow.camera.far = shadow.far;
  sun.shadow.radius = lights.shadowRadius;
  sun.shadow.bias = shadow.bias;
  scene.add(sun);

  scene.add(
    new HemisphereLight(
      palette.hemisphereSky,
      palette.hemisphereGround,
      lights.hemisphereIntensity,
    ),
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
      environment?.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
