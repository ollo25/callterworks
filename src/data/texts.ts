// Textes d'interface écrits à la main (aucune logique). « {n} » = numéro de l'étage visé.

/** Une phrase par achat, affichée sous son nom dans le HUD. */
export const SHOP_HINTS = {
  floor: 'Ajoute un étage vide en bas : à construire pour que la réaction aille jusqu’à la tâche',
  grid: 'Agrandit la grille de l’étage {n} : plus de cases pour la machine',
} as const;

/** Nom du bouton d'agrandissement : nomme l'étage visé. */
export const GRID_LABEL = 'Agrandir l’étage {n}';

export const BREAK_NOTICE =
  'La chaîne casse à l’étage {n} (case marquée en rouge) : elle ne rapporte rien';
export const CHAIN_INFO = 'Chaîne : {chain} s · cycle : {cycle} s · {n} mécanismes';
export const HINT = 'Cliquez sur un étage pour le modifier · M : son';
