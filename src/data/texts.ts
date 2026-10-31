import type { MechanismId } from './mechanisms.ts';

// Textes d'interface écrits à la main (aucune logique). « {n} » = numéro de l'étage visé.

/** Une phrase par achat, affichée sous son nom dans le HUD. */
export const SHOP_HINTS = {
  floor: 'Ajoute un étage vide en bas : la réaction le traverse ; construis-y pour gagner plus',
  grid: 'Agrandit la grille de l’étage {n} : plus de cases, la machine reste reliée',
  rearm:
    'Réarmement plus rapide : la machine redémarre plus tôt, donc plus de passages par seconde',
} as const;

/** Phrase de chaque déblocage (boutique), par mécanisme. */
export const UNLOCK_HINTS: Partial<Record<MechanismId, string>> = {
  levier: 'Le levier tourne la réaction à angle droit : des machines qui font des détours',
  ballon: 'Le ballon monte lentement et tire la ficelle : une pause qui allonge la chaîne',
  seau: 'Le seau se remplit puis bascule : le plus lent, pour les grandes cascades',
  cloche: 'La cloche sonne : chaque cloche déclenchée multiplie le score du passage',
};
export const UNLOCK_LABEL = 'Débloquer : {name}';
export const UNLOCK_EFFECT = 'nouveau mécanisme à poser';
export const REARM_LABEL = 'Réarmement plus rapide';
export const LOCKED_NOTICE = 'Verrouillé : achetez-le dans la boutique.';
export const LEVEL_NAMES = ['Bois', 'Laiton', 'Or'] as const;
export const LEVEL_INFO = 'Niveau : {level} ({uses}/{next} déclenchements)';
export const LEVEL_MAX = 'Niveau : {level} (maximum)';

/** Nom du bouton d'agrandissement : nomme l'étage visé. */
export const GRID_LABEL = 'Agrandir l’étage {n}';

export const BREAK_NOTICE =
  'La chaîne casse à l’étage {n} (case marquée en rouge) : elle ne rapporte rien';
export const CHAIN_INFO =
  'Chaîne : {chain} s · cycle : {cycle} s · {n} dans la chaîne / {total} posés';
export const EDIT_BROKEN = 'La réaction s’arrête ici : posez un mécanisme sur la case rouge.';
export const EDIT_BROKEN_OTHER =
  'La chaîne casse à l’étage {n} : ouvrez cet étage pour la réparer.';
export const EDIT_COMPLETE = 'La chaîne est complète : la réaction atteint la lampe.';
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
