// Géométries partagées de la poupée (formes grises) : deux moitiés fermées et les anneaux de note.
// Toutes normalisées sur une hauteur de 1 ; l'échelle est appliquée par l'objet qui les porte.
import { BufferGeometry, CircleGeometry, LatheGeometry, RingGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DOLL_CUT, DOLL_DOTS, DOLL_PROFILE, SEGMENTS } from '../data/board.ts';
import { NOTES } from '../data/balance.ts';

export interface DollGeometries {
  /** Moitié basse : de 0 à la coupe, fermée par un disque. */
  readonly lower: BufferGeometry;
  /** Moitié haute, translatée pour que la coupe soit à l'origine (y = 0). */
  readonly upper: BufferGeometry;
  /** Pastilles de note : `dots[n − 1]` montre n pastilles pleines et les autres vides (arc sur le ventre). */
  readonly dots: readonly BufferGeometry[];
  dispose(): void;
}

/** Rayon du profil à la hauteur y (interpolation linéaire entre les points du profil). */
export function radiusAt(y: number): number {
  for (let i = 1; i < DOLL_PROFILE.length; i++) {
    const [r0, y0] = DOLL_PROFILE[i - 1]!;
    const [r1, y1] = DOLL_PROFILE[i]!;
    if (y <= y1) return y1 === y0 ? r1 : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

function lathe(points: Vector2[]): BufferGeometry {
  return new LatheGeometry(points, SEGMENTS.lathe);
}

export function createDollGeometries(): DollGeometries {
  const cutRadius = radiusAt(DOLL_CUT);
  const lowerPoints = DOLL_PROFILE.filter(([, y]) => y < DOLL_CUT).map(
    ([r, y]) => new Vector2(r, y),
  );
  lowerPoints.push(new Vector2(cutRadius, DOLL_CUT));
  const upperPoints = [new Vector2(cutRadius, DOLL_CUT)];
  for (const [r, y] of DOLL_PROFILE) if (y > DOLL_CUT) upperPoints.push(new Vector2(r, y));

  const lowerCap = new CircleGeometry(cutRadius, SEGMENTS.lathe).rotateX(-Math.PI / 2);
  lowerCap.translate(0, DOLL_CUT, 0);
  const upperCap = new CircleGeometry(cutRadius, SEGMENTS.lathe).rotateX(Math.PI / 2);
  upperCap.translate(0, DOLL_CUT, 0);

  const lowerBody = lathe(lowerPoints);
  const upperBody = lathe(upperPoints);
  const lower = mergeGeometries([lowerBody, lowerCap]);
  const upper = mergeGeometries([upperBody, upperCap]);
  lowerBody.dispose();
  upperBody.dispose();
  lowerCap.dispose();
  upperCap.dispose();
  if (lower === null || upper === null) throw new Error('Fusion des moitiés de poupée impossible');
  upper.translate(0, -DOLL_CUT, 0);

  // Pastilles de note : 5 emplacements en arc sur le ventre, face à la caméra (+z) ; les n premières sont des
  // disques pleins, les autres des cercles fins vides.
  const dots: BufferGeometry[] = [];
  const bellyRadius = radiusAt(DOLL_DOTS.y) + DOLL_DOTS.outset;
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
    const merged = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    if (merged === null) throw new Error('Fusion des pastilles impossible');
    dots.push(merged);
  }

  return {
    lower,
    upper,
    dots,
    dispose(): void {
      lower.dispose();
      upper.dispose();
      for (const d of dots) d.dispose();
    },
  };
}
