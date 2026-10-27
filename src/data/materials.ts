// Matériaux des billes (docs/concept.md, « Billes et matériaux »). Données pures : aucune logique.
// Cristal (ère 2) et plasma (ère 4) seront ajoutés avec leur ère.

export type MaterialId = 'bronze' | 'argent' | 'or';

export interface Material {
  readonly id: MaterialId;
  /** Valeur de base d'une bille (number ici, converti en Decimal dans core/economy.ts). */
  readonly value: number;
  /** Matériau fusionné pour obtenir celui-ci ; null = obtenu par achat. */
  readonly fusionFrom: MaterialId | null;
  /** Nombre de billes du matériau source consommées par fusion ; null = pas de fusion. */
  readonly fusionCount: number | null;
}

/** Bonus de valeur d'une fusion : la bille obtenue vaut la somme des sources + 20 %. */
export const FUSION_BONUS = 0.2;

export const MATERIALS = {
  bronze: { id: 'bronze', value: 0.4, fusionFrom: null, fusionCount: null },
  argent: { id: 'argent', value: 4.8, fusionFrom: 'bronze', fusionCount: 10 },
  or: { id: 'or', value: 57.6, fusionFrom: 'argent', fusionCount: 10 },
} as const satisfies Record<MaterialId, Material>;
