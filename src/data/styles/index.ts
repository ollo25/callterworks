// Registre des styles d'essai (étape 2) et choix par paramètre d'adresse : ?style=1..4 (ou l'identifiant).
// Sans paramètre (ou 0) : le gris de l'étape 1.
import { ARGILE } from './argile.ts';
import { BOIS } from './bois.ts';
import { GRIS } from './gris.ts';
import { LAQUE } from './laque.ts';
import { PAPIER } from './papier.ts';
import type { StyleSpec } from './types.ts';

export const STYLE_PARAM = 'style';

/** Position 0 = gris par défaut ; 1 à 4 = les styles proposés. */
export const STYLES: readonly StyleSpec[] = [GRIS, BOIS, PAPIER, LAQUE, ARGILE];

export function pickStyle(params: URLSearchParams): StyleSpec {
  const raw = params.get(STYLE_PARAM);
  if (raw === null) return GRIS;
  const byIndex = STYLES[Number(raw)];
  if (Number.isInteger(Number(raw)) && byIndex !== undefined) return byIndex;
  const byId = STYLES.find((style) => style.id === raw);
  if (byId !== undefined) return byId;
  console.warn(
    `Paramètre ?${STYLE_PARAM}=${raw} ignoré : 0 à ${STYLES.length - 1} ou un identifiant.`,
  );
  return GRIS;
}

export type { StyleSpec } from './types.ts';
