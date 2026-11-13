// Place une étiquette ancrée sur une poupée sans qu'elle recouvre un panneau de l'interface (défaut de l'étape 8 : la pastille de
// note d'une poupée chevauchait « ✓ ta poupée gardée convient »). Pur, testable sans DOM.

/** Un rectangle d'écran en pixels. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Vrai si les deux rectangles se recouvrent, ou sont plus près l'un de l'autre que `margin` px. */
export function overlaps(a: Box, b: Box, margin: number): boolean {
  return (
    a.left < b.right + margin &&
    a.right > b.left - margin &&
    a.top < b.bottom + margin &&
    a.bottom > b.top - margin
  );
}

/**
 * Où mettre le haut d'une étiquette de `width` × `height` px dont le haut-gauche voulu est (`left`, `top`) : tel quel si elle
 * ne touche aucun obstacle ; sinon juste sous l'obstacle (à `margin` px), puis sous le suivant s'il y en a un autre, enfin jamais
 * au-dessus du bord haut de l'écran.
 */
export function placeBelowObstacles(
  left: number,
  top: number,
  width: number,
  height: number,
  obstacles: readonly Box[],
  margin: number,
): number {
  let y = Math.max(margin, top);
  // Au plus autant de passes que d'obstacles : chaque passe descend sous un obstacle de plus.
  for (let pass = 0; pass < obstacles.length; pass++) {
    const hit = obstacles.find((o) =>
      overlaps({ left, top: y, right: left + width, bottom: y + height }, o, margin),
    );
    if (hit === undefined) break;
    y = hit.bottom + margin;
  }
  return y;
}
