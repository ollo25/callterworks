// Textes d'interface écrits à la main (aucune logique). « {n} » = numéro de l'étage visé, « {max} » = limite.

/** Une phrase par achat, affichée sous son nom dans le HUD. */
export const SHOP_HINTS = {
  ball: 'Une bille de plus dans la tour : plus de passages, plus de pièces',
  lift: 'Remonte plus de billes par seconde : utile quand elles attendent en bas',
  floor: 'Ajoute un étage vide en bas : à construire pour qu’il rapporte',
  grid: 'Agrandit la grille de l’étage {n} : plus de cases pour le circuit',
  ring: 'Plus de billes bonifiées par anneau ; le surplus passe sans bonus',
} as const;

/** Nom du bouton d'agrandissement : nomme l'étage visé. */
export const GRID_LABEL = 'Agrandir l’étage {n}';

export const BONUS_COUNTER = 'Billes bonus : {n}/{max}';
export const BONUS_RULE =
  'Espace : bille bonus en or, payée une fois au collecteur ({max} à la fois au plus)';
