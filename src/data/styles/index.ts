// Registre des styles et choix par paramètre d'adresse : ?style=0..5 (ou l'identifiant).
// Sans paramètre : le style provisoire (bois peint, sol uni). Les autres sont les essais de l'étape 2.
import { ARGILE } from './argile.ts';
import { BOIS } from './bois.ts';
import { GRIS } from './gris.ts';
import { LAQUE } from './laque.ts';
import { PAPIER } from './papier.ts';
import { PROVISOIRE } from './provisoire.ts';
import type { StyleSpec } from './types.ts';

export const STYLE_PARAM = 'style';

/** Position 0 = gris de l'étape 1 ; 1 à 4 = les essais ; 5 = le provisoire (défaut sans paramètre). */
export const STYLES: readonly StyleSpec[] = [GRIS, BOIS, PAPIER, LAQUE, ARGILE, PROVISOIRE];

export function pickStyle(params: URLSearchParams): StyleSpec {
  const raw = params.get(STYLE_PARAM);
  if (raw === null) return PROVISOIRE;
  const byIndex = STYLES[Number(raw)];
  if (Number.isInteger(Number(raw)) && byIndex !== undefined) return byIndex;
  const byId = STYLES.find((style) => style.id === raw);
  if (byId !== undefined) return byId;
  console.warn(
    `Paramètre ?${STYLE_PARAM}=${raw} ignoré : 0 à ${STYLES.length - 1} ou un identifiant.`,
  );
  return PROVISOIRE;
}

export type { StyleSpec } from './types.ts';
