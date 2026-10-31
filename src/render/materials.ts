// Matériaux des modèles par rôle (valeurs : LOOK dans data/graphics.ts).
import * as THREE from 'three';
import { LOOK, type MaterialRole } from '../data/graphics.ts';

/** Matériau d'un rôle : MeshStandardMaterial ; le rôle `vertex` lit les couleurs des sommets. */
export function makeMaterial(
  role: MaterialRole,
  extra: { side?: THREE.Side } = {},
): THREE.Material {
  const spec: { color: number; roughness: number; metalness: number; opacity?: number } =
    LOOK.roles[role];
  const transparent = spec.opacity !== undefined && spec.opacity < 1;
  return new THREE.MeshStandardMaterial({
    color: role === 'vertex' ? 0xffffff : spec.color,
    vertexColors: role === 'vertex',
    roughness: spec.roughness,
    metalness: spec.metalness,
    transparent,
    opacity: spec.opacity ?? 1,
    ...extra,
  });
}
