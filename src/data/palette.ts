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
  /** Poupée (gris clair) et anneaux de note (gris foncé). */
  doll: 0xd9dbde,
  dollDot: 0x3a3d42,
  /** Socle et tapis. */
  pedestal: 0x8e9196,
  belt: 0x55585d,
  /** Pièces (gris moyen). */
  coin: 0x9a9da2,
  /** Interface HTML : texte, fond des panneaux, bord, boutons actifs et grisés. */
  uiText: 0x15171a,
  uiPanel: 0xeceef0,
  uiBorder: 0x2b2e33,
  uiButton: 0xffffff,
  uiButtonDisabled: 0xc4c7cb,
  uiBar: 0x2b2e33,
  /** Silhouette de poupée dans la bulle d'après-vente (même gris que la poupée). */
  uiDoll: 0xd9dbde,
} as const;
