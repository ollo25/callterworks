// Interface HTML : tailles de texte (px, lisibles à 1280×800) et dimensions. Données pures.

export const UI_SIZES = {
  counterFont: 24,
  labelFont: 18,
  panelFont: 15,
  statusFont: 13,
  buttonFont: 20,
  buttonSubFont: 14,
  buttonWidth: 200,
  buttonHeight: 62,
  floatFont: 28,
  treasureFont: 34,
  bubbleFont: 15,
  waitFont: 18,
} as const;

/** Barre « prochaine livraison » : largeur et hauteur (px). */
export const UI_BAR = { width: 180, height: 8 } as const;

/**
 * Textes qui jaillissent (« +N », « Vide ») : montée en px, et instants (en % de la durée) où le texte
 * est complètement visible puis commence à s'effacer.
 */
export const UI_FLOAT = {
  risePx: 70,
  riseVisibleAt: 15,
  holdVisibleAt: 10,
  holdFadeFrom: 80,
} as const;

/** Bulle « Dedans » après une vente : pixels par unité de hauteur de poupée (silhouette), largeur relative. */
export const UI_BUBBLE = { pxPerUnit: 70, widthRatio: 0.76 } as const;
