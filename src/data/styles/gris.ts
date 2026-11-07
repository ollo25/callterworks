// Style 0 : formes grises de l'étape 1 (accessible par ?style=0 ; plus le défaut depuis le style provisoire).
import { LIGHTS } from '../graphics.ts';
import { PALETTE } from '../palette.ts';
import { surface } from './surface.ts';
import type { StyleSpec } from './types.ts';

export const GRIS: StyleSpec = {
  id: 'gris',
  name: 'Gris (étape 1)',
  palette: PALETTE,
  lights: {
    sunIntensity: LIGHTS.sun.intensity,
    sunPosition: LIGHTS.sun.position,
    shadowRadius: LIGHTS.sun.shadow.radius,
    hemisphereIntensity: LIGHTS.hemisphere.intensity,
    environment: 0,
    toneMapping: 'none',
    exposure: 1,
  },
  surfaces: {
    floor: surface({ roughness: 1 }),
    doll: surface({ roughness: 0.85 }),
    pedestal: surface({ roughness: 0.9 }),
    belt: surface({ roughness: 0.95 }),
    coin: surface({ roughness: 0.6 }),
  },
  ground: { pattern: 'none', accent: PALETTE.floor, gap: PALETTE.floor, repeat: 1 },
  pedestalBevel: 0,
  doll: { profile: null, paint: null, beads: [], outline: null },
  ui: {
    fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif",
    panelRadius: 8,
    buttonRadius: 10,
    panelBorder: 2,
    buttonBorder: 3,
    hardShadow: 0,
  },
  textureSeed: 1,
};
