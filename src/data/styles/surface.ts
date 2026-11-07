// Aide d'écriture des styles : une matière avec des valeurs par défaut (mate, sans vernis ni relief).
import type { SurfaceSpec } from './types.ts';

const DEFAULT_SURFACE: SurfaceSpec = {
  kind: 'standard',
  roughness: 0.9,
  metalness: 0,
  clearcoat: 0,
  clearcoatRoughness: 0,
  bump: 0,
  toonSteps: [],
};

export function surface(overrides: Partial<SurfaceSpec> = {}): SurfaceSpec {
  return { ...DEFAULT_SURFACE, ...overrides };
}
