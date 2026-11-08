// Points de l'écran que l'interface connaît et que la 3D vise (la carte de commande). `order` = coordonnées d'écran
// normalisées (−1 à 1) ; l'interface les met à jour, le rendu et la sensation les lisent. Repli : data/feel.ts.
import { Vector3, type PerspectiveCamera } from 'three';
import { DELIVERY_FX } from '../data/feel.ts';

export interface Anchors {
  /** Centre de la carte de commande, en coordonnées d'écran normalisées [x, y]. */
  order: [number, number];
}

export function createAnchors(): Anchors {
  return { order: [DELIVERY_FX.targetNdc[0], DELIVERY_FX.targetNdc[1]] };
}

/** Point du plan z = 0 qui apparaît à cet endroit de l'écran (la caméra doit avoir sa matrice à jour). */
export function worldAtNdc(camera: PerspectiveCamera, x: number, y: number, out: Vector3): Vector3 {
  camera.updateMatrixWorld();
  out.set(x, y, 0.5).unproject(camera);
  const dirZ = out.z - camera.position.z;
  const k = dirZ === 0 ? 0 : -camera.position.z / dirZ;
  return out.set(
    camera.position.x + (out.x - camera.position.x) * k,
    camera.position.y + (out.y - camera.position.y) * k,
    0,
  );
}

/** Où un point de la scène apparaît à l'écran, en coordonnées normalisées (−1 à 1) ; la caméra doit avoir sa matrice à jour. */
export function ndcOf(
  camera: PerspectiveCamera,
  point: { x: number; y: number; z: number },
  out: Vector3,
): { x: number; y: number } {
  out.set(point.x, point.y, point.z).project(camera);
  return { x: out.x, y: out.y };
}
