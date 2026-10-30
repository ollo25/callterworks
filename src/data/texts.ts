import type { MechanismId } from './mechanisms.ts';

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
export const CHAIN_INFO =
  'Chaîne : {chain} s · cycle : {cycle} s · {n} dans la chaîne / {total} posés';
export const TASK_LINE = 'Tâche : {task}';
/** Nom de chaque mécanisme (panneau d'édition). */
export const MECHANISM_NAMES: Record<MechanismId, string> = {
  domino: 'Domino',
  rampe: 'Bille sur rampe',
  levier: 'Levier',
  seau: 'Seau qui se remplit',
  ballon: 'Ballon qui monte',
  cloche: 'Cloche',
  fourche: 'Fourche',
  porteET: 'Porte ET',
};

export const HINT = 'Cliquez sur un étage pour le modifier · M : son · C : caméra qui suit';
