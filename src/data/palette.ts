// Palette PROVISOIRE (gris neutre) : le style est choisi à l'étape 2 (docs/style.md).
// Toute couleur du jeu vient d'ici, au format hexadécimal sRGB.

export const PALETTE = {
  /** Fond de la scène (derrière le sol). */
  background: 0xa8abb0,
  /** Sol. */
  floor: 0x6a6d72,
  /** Lumière principale. */
  sun: 0xffffff,
  /** Lumière d'ambiance : ciel et sol. */
  hemisphereSky: 0xdfe2e6,
  hemisphereGround: 0x50535a,
} as const;
