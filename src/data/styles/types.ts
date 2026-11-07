// Description d'un style visuel (étape 2 : propositions à comparer). Données pures, aucune logique.
// Le rendu (src/render/) lit un `StyleSpec` ; le style gris par défaut en est un parmi d'autres.
import type { Palette } from '../palette.ts';

export type SurfaceKind = 'standard' | 'toon' | 'physical';

/** Matière d'une surface : le rendu en fait un matériau Three.js. */
export interface SurfaceSpec {
  kind: SurfaceKind;
  roughness: number;
  metalness: number;
  /** Vernis (matière `physical` seulement). */
  clearcoat: number;
  clearcoatRoughness: number;
  /** Relief : 0 = aucun ; sinon échelle d'une texture de bruit (pâte à modeler). */
  bump: number;
  /** Paliers de luminosité d'une matière `toon` (de l'ombre à la lumière) ; vide sinon. */
  toonSteps: readonly number[];
}

/** Motif du sol, peint en code. */
export type GroundPattern = 'none' | 'planks' | 'paper' | 'felt';

export interface GroundSpec {
  pattern: GroundPattern;
  /** Couleur des veines / fibres / bosses et des joints. */
  accent: number;
  gap: number;
  /** Nombre de répétitions de la texture sur le sol. */
  repeat: number;
}

/** Peinture de la poupée (texture peinte en code : angle × hauteur). */
export interface DollPaint {
  skin: number;
  scarf: number;
  scarfDots: number;
  body: number;
  apron: number;
  trim: number;
  petal: number;
  petalCenter: number;
  leaf: number;
  /** Traits (visage, contours des panneaux). */
  line: number;
  cheek: number;
  /** Épaisseur des traits en px de texture (0 = aucun contour peint). */
  lineWidth: number;
  /** Yeux peints (faux : portés par des billes en relief). */
  eyes: boolean;
}

/** Détail en relief de la tête (billes colorées), ancré sur la surface de la tête. */
export interface Bead {
  /** Hauteur normalisée, angle (degrés, 0 = face à la caméra), rayon, avance hors de la surface. */
  y: number;
  angleDegrees: number;
  radius: number;
  outset: number;
  color: number;
}

export interface OutlineSpec {
  color: number;
  /** Épaisseur du trait : en hauteur de poupée pour les poupées, en unités de la scène pour le décor. */
  dollThickness: number;
  worldThickness: number;
}

export interface DollStyle {
  /** Profil de silhouette (rayon, hauteur) normalisé sur 1 ; `null` = le profil par défaut de data/board.ts. */
  profile: readonly (readonly [number, number])[] | null;
  /** `null` = poupée unie de couleur `palette.doll`. */
  paint: DollPaint | null;
  beads: readonly Bead[];
  outline: OutlineSpec | null;
}

export interface LightSpec {
  sunIntensity: number;
  sunPosition: readonly [number, number, number];
  /** Flou de l'ombre (plus grand = plus doux). */
  shadowRadius: number;
  hemisphereIntensity: number;
  /** Reflets d'une pièce lumineuse (0 = aucun) : nécessaires aux matières brillantes. */
  environment: number;
  toneMapping: 'none' | 'aces' | 'neutral';
  exposure: number;
}

export interface UiSpec {
  fontFamily: string;
  panelRadius: number;
  buttonRadius: number;
  panelBorder: number;
  buttonBorder: number;
  /** Décalage d'une ombre dure derrière les panneaux et boutons (px) ; 0 = aucune. */
  hardShadow: number;
}

export interface StyleSpec {
  id: string;
  /** Nom court affiché sur la planche de comparaison. */
  name: string;
  palette: Palette;
  lights: LightSpec;
  surfaces: {
    floor: SurfaceSpec;
    doll: SurfaceSpec;
    pedestal: SurfaceSpec;
    belt: SurfaceSpec;
    coin: SurfaceSpec;
  };
  ground: GroundSpec;
  /** Arrondi du bord du socle, en unités de la scène (0 = cylindre droit). */
  pedestalBevel: number;
  doll: DollStyle;
  ui: UiSpec;
  /** Graine des textures peintes en code (même graine, même peinture). */
  textureSeed: number;
}
