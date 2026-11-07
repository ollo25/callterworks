// Palette du style par défaut (gris neutre) : les styles d'essai de l'étape 2 sont dans src/data/styles/.
// Toute couleur du jeu vient d'ici ou des styles, au format hexadécimal sRGB.

export interface Palette {
  /** Fond de la scène (derrière le sol). */
  background: number;
  /** Sol. */
  floor: number;
  /** Lumière principale. */
  sun: number;
  /** Lumière d'ambiance : ciel et sol. */
  hemisphereSky: number;
  hemisphereGround: number;
  /** Poupée (couleur de base) et pastilles de note. */
  doll: number;
  dollDot: number;
  /** Socle et tapis. */
  pedestal: number;
  belt: number;
  /** Pièces. */
  coin: number;
  /** Interface HTML : texte, fond des panneaux, bord, boutons actifs et grisés, barre. */
  uiText: number;
  uiPanel: number;
  uiBorder: number;
  uiButton: number;
  uiButtonDisabled: number;
  uiBar: number;
  /** Silhouette de poupée dans la bulle d'après-vente. */
  uiDoll: number;
  /** Peinture dorée (poupée peinte) : teinte des rayures. Le sens est porté aussi par les rayures et le badge « × 3 ». */
  gold: number;
  /** Couleurs RÉSERVÉES (jamais utilisées pour un décor) : récompense, rare, danger. */
  reward: number;
  rare: number;
  danger: number;
}

/** Teinte neutre (identité de multiplication) : le matériau des éclats est blanc, la couleur vient de chaque éclat. */
export const TINT_NEUTRAL = 0xffffff;

export const PALETTE: Palette = {
  background: 0xa8abb0,
  floor: 0x6a6d72,
  sun: 0xffffff,
  hemisphereSky: 0xdfe2e6,
  hemisphereGround: 0x50535a,
  doll: 0xd9dbde,
  dollDot: 0x3a3d42,
  pedestal: 0x8e9196,
  belt: 0x55585d,
  coin: 0x9a9da2,
  uiText: 0x15171a,
  uiPanel: 0xeceef0,
  uiBorder: 0x2b2e33,
  uiButton: 0xffffff,
  uiButtonDisabled: 0xc4c7cb,
  uiBar: 0x2b2e33,
  uiDoll: 0xd9dbde,
  // Pas de couleurs réservées en gris : le style choisi les fixera.
  gold: 0xb59a4a,
  reward: 0x9a9da2,
  rare: 0x9a9da2,
  danger: 0x9a9da2,
};
