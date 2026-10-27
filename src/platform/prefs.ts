// Préférences d'affichage dans localStorage (pas dans la sauvegarde de partie).
import { DEFAULT_FRAME_LIMIT, FRAME_LIMIT_STORAGE_KEY, FRAME_LIMITS } from '../data/graphics.ts';

/** Limite enregistrée ; valeur par défaut si absente, invalide ou stockage inaccessible. */
export function loadFrameLimit(): number {
  try {
    const text = localStorage.getItem(FRAME_LIMIT_STORAGE_KEY);
    if (text === null) return DEFAULT_FRAME_LIMIT;
    if (text.trim() === '') return DEFAULT_FRAME_LIMIT;
    const value = Number(text);
    return FRAME_LIMITS.includes(value) ? value : DEFAULT_FRAME_LIMIT;
  } catch {
    return DEFAULT_FRAME_LIMIT;
  }
}

export function saveFrameLimit(limit: number): void {
  try {
    localStorage.setItem(FRAME_LIMIT_STORAGE_KEY, String(limit));
  } catch {
    // stockage indisponible : la préférence ne survit pas au rechargement
  }
}

/** Limite suivante dans FRAME_LIMITS (retour au début après la dernière). */
export function nextFrameLimit(current: number): number {
  const i = FRAME_LIMITS.indexOf(current);
  return FRAME_LIMITS[(i + 1) % FRAME_LIMITS.length] ?? DEFAULT_FRAME_LIMIT;
}

/** « 30 i/s », « 60 i/s », « illimité ». */
export function frameLimitText(limit: number): string {
  return limit === 0 ? 'illimité' : `${limit} i/s`;
}
