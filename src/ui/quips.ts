// Phrases drôles du vide : choix de la famille selon la note, et une phrase seulement sur certaines ouvertures vides.
// Fonctions pures sans DOM : tout est déterministe (compteurs, aucun hasard). Réglages : data/feel.ts ; phrases : data/texts.ts.
import { MAX_LAYER } from '../data/balance.ts';
import { EMPTY_QUIP } from '../data/feel.ts';
import { TEXTS } from '../data/texts.ts';

export type QuipFamily = keyof typeof TEXTS.emptyQuips;

/** Vrai pour le vide de la dernière couche (le cœur). */
export function isHeart(layer: number): boolean {
  return layer >= MAX_LAYER;
}

/** Famille de phrases d'une poupée vide : le cœur, sinon d'après la note (1 à 5) de la poupée qui s'ouvre. */
export function quipFamily(note: number, layer: number): QuipFamily {
  if (isHeart(layer)) return 'heart';
  if (note <= EMPTY_QUIP.modestUpTo) return 'modest';
  if (note <= EMPTY_QUIP.niceUpTo) return 'nice';
  return 'luxe';
}

export interface QuipPicker {
  /** Phrase pour le prochain vide, ou null (pas de phrase cette fois). À appeler une fois par ouverture vide. */
  next(note: number, layer: number): string | null;
}

/**
 * Un compteur de vides : le motif `EMPTY_QUIP.pattern` dit sur quels vides la phrase apparaît, et les phrases d'une
 * famille tournent dans l'ordre (jamais deux fois la même d'affilée).
 */
export function createQuipPicker(): QuipPicker {
  let seen = 0;
  const shown = new Map<QuipFamily, number>();
  return {
    next(note, layer): string | null {
      const family = quipFamily(note, layer);
      const pattern = EMPTY_QUIP.pattern;
      const show = pattern[seen % pattern.length] === true;
      seen++;
      if (!show) return null;
      const lines = TEXTS.emptyQuips[family];
      const turn = shown.get(family) ?? 0;
      shown.set(family, turn + 1);
      return lines[turn % lines.length]!;
    },
  };
}
