// Géométries partagées de la poupée : deux moitiés fermées, pastilles de note, billes en relief (visage) selon le style.
// Toutes normalisées sur une hauteur de 1 ; l'échelle est appliquée par l'objet qui les porte.
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  LatheGeometry,
  RingGeometry,
  SphereGeometry,
  Vector2,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DOLL_CUT, DOLL_DOTS, DOLL_PROFILE, SEGMENTS } from '../data/board.ts';
import { NOTES } from '../data/balance.ts';
import type { Bead } from '../data/styles/types.ts';

export type Profile = readonly (readonly [number, number])[];

export interface DollGeometries {
  /** Moitié basse : de 0 à la coupe, fermée par un disque. */
  readonly lower: BufferGeometry;
  /** Moitié haute, translatée pour que la coupe soit à l'origine (y = 0). */
  readonly upper: BufferGeometry;
  /** Pastilles de note : `dots[n − 1]` montre n pastilles pleines et les autres vides (arc sur le ventre). */
  readonly dots: readonly BufferGeometry[];
  /** Billes en relief de la tête (couleurs par sommet), dans le repère de la moitié haute ; null si le style n'en a pas. */
  readonly beads: BufferGeometry | null;
  dispose(): void;
}

/** Rayon du profil à la hauteur y (interpolation linéaire entre les points du profil). */
export function radiusAt(y: number, profile: Profile = DOLL_PROFILE): number {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1]!;
    const [r1, y1] = profile[i]!;
    if (y <= y1) return y1 === y0 ? r1 : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

/**
 * Coordonnées de peinture d'une surface de révolution : u = tour de la poupée (0 = face à la caméra, comme la
 * texture), v = hauteur normalisée (le profil étant à y réel, avant toute translation).
 */
function paintUv(geometry: BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), position.getY(i));
}

/** Les disques de coupe prennent la couleur du corps (un point de la peinture sans motif). */
function capUv(geometry: BufferGeometry): void {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.25, DOLL_CUT - 0.05);
}

function colorAttribute(geometry: BufferGeometry, hex: number): void {
  const color = new Color(hex);
  const count = geometry.getAttribute('position').count;
  const values = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    values[i * 3] = color.r;
    values[i * 3 + 1] = color.g;
    values[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new BufferAttribute(values, 3));
}

function merge(parts: BufferGeometry[], message: string): BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  if (merged === null) throw new Error(message);
  return merged;
}

export function createDollGeometries(
  profile: Profile = DOLL_PROFILE,
  beadSpecs: readonly Bead[] = [],
): DollGeometries {
  const lathe = (points: Vector2[]): BufferGeometry => {
    const g = new LatheGeometry(points, SEGMENTS.lathe);
    paintUv(g);
    return g;
  };
  const cutRadius = radiusAt(DOLL_CUT, profile);
  const lowerPoints = profile.filter(([, y]) => y < DOLL_CUT).map(([r, y]) => new Vector2(r, y));
  lowerPoints.push(new Vector2(cutRadius, DOLL_CUT));
  const upperPoints = [new Vector2(cutRadius, DOLL_CUT)];
  for (const [r, y] of profile) if (y > DOLL_CUT) upperPoints.push(new Vector2(r, y));

  const lowerCap = new CircleGeometry(cutRadius, SEGMENTS.lathe).rotateX(-Math.PI / 2);
  lowerCap.translate(0, DOLL_CUT, 0);
  capUv(lowerCap);
  const upperCap = new CircleGeometry(cutRadius, SEGMENTS.lathe).rotateX(Math.PI / 2);
  upperCap.translate(0, DOLL_CUT, 0);
  capUv(upperCap);

  const lower = merge([lathe(lowerPoints), lowerCap], 'Fusion de la moitié basse impossible');
  const upper = merge([lathe(upperPoints), upperCap], 'Fusion de la moitié haute impossible');
  upper.translate(0, -DOLL_CUT, 0);

  // Pastilles de note : 5 emplacements en arc sur le ventre, face à la caméra (+z) ; les n premières sont des
  // disques pleins, les autres des cercles fins vides.
  const dots: BufferGeometry[] = [];
  const bellyRadius = radiusAt(DOLL_DOTS.y, profile) + DOLL_DOTS.outset;
  const arc = (DOLL_DOTS.arcDegrees * Math.PI) / 180;
  for (let n = 1; n <= NOTES.length; n++) {
    const parts: BufferGeometry[] = [];
    for (let k = 0; k < NOTES.length; k++) {
      const angle = -arc + (2 * arc * k) / (NOTES.length - 1);
      const dot =
        k < n
          ? new CircleGeometry(DOLL_DOTS.radius, SEGMENTS.dot)
          : new RingGeometry(
              DOLL_DOTS.radius * DOLL_DOTS.hollowInner,
              DOLL_DOTS.radius,
              SEGMENTS.dot,
            );
      dot.rotateY(angle); // la face avant (+z) regarde vers l'extérieur
      dot.translate(Math.sin(angle) * bellyRadius, DOLL_DOTS.y, Math.cos(angle) * bellyRadius);
      parts.push(dot);
    }
    dots.push(merge(parts, 'Fusion des pastilles impossible'));
  }

  // Billes en relief (pâte à modeler) : sphères posées sur la surface de la tête, une couleur par bille.
  let beads: BufferGeometry | null = null;
  if (beadSpecs.length > 0) {
    const parts = beadSpecs.map((spec) => {
      const sphere = new SphereGeometry(spec.radius, SEGMENTS.bead, SEGMENTS.bead);
      const angle = (spec.angleDegrees * Math.PI) / 180;
      const distance = radiusAt(spec.y, profile) + spec.outset;
      sphere.translate(Math.sin(angle) * distance, spec.y - DOLL_CUT, Math.cos(angle) * distance);
      colorAttribute(sphere, spec.color);
      return sphere;
    });
    beads = merge(parts, 'Fusion des billes impossible');
  }

  return {
    lower,
    upper,
    dots,
    beads,
    dispose(): void {
      lower.dispose();
      upper.dispose();
      for (const d of dots) d.dispose();
      beads?.dispose();
    },
  };
}
