// Étape 9b : une étiquette de poupée ne recouvre pas un panneau (défaut de l'étape 8 : pastille sur « ✓ ta poupée gardée convient »).
import { describe, expect, it } from 'vitest';
import { overlaps, placeBelowObstacles, type Box } from '../src/ui/placement.ts';

const card: Box = { left: 20, top: 175, right: 380, bottom: 215 };

describe('placeBelowObstacles', () => {
  it('rien ne bouge quand l’étiquette est loin', () => {
    expect(placeBelowObstacles(500, 300, 75, 25, [card], 4)).toBe(300);
  });

  it('la pastille de 205 à 230 sous la ligne « gardée convient » (bas 215) descend à 219 : marge ≥ 4 px', () => {
    const top = placeBelowObstacles(62, 205.5, 75, 25, [card], 4);
    expect(top).toBe(219);
    expect(top - card.bottom).toBeGreaterThanOrEqual(4);
    expect(overlaps({ left: 62, top, right: 137, bottom: top + 25 }, card, 4)).toBe(false);
  });

  it('une étiquette à côté (pas de recouvrement horizontal) reste en place', () => {
    expect(placeBelowObstacles(400, 190, 75, 25, [card], 4)).toBe(190);
    expect(placeBelowObstacles(385, 190, 75, 25, [card], 4)).toBe(190); // 5 px de marge à droite
    expect(placeBelowObstacles(382, 190, 75, 25, [card], 4)).toBe(219); // 2 px : trop près
  });

  it('plusieurs obstacles : elle passe sous les deux', () => {
    const other: Box = { left: 20, top: 222, right: 380, bottom: 300 };
    expect(placeBelowObstacles(62, 205, 75, 25, [card, other], 4)).toBe(304);
  });

  it('jamais au-dessus du bord haut de l’écran', () => {
    expect(placeBelowObstacles(700, -3.9, 75, 25, [], 4)).toBe(4);
  });
});
