// Style PROVISOIRE (étape 2, décision du 2026-11-07) : le bois peint (style 1) avec un sol uni.
// Le moins coûteux des styles colorés : mêmes appels de rendu que le gris, aucune texture de sol à peindre ni
// à maintenir, aucun contour, matières mates. La direction artistique définitive viendra des images de référence
// de l'utilisateur. La rareté d'une poupée n'est montrée que par ses pastilles (●○) : aucune couleur, matière
// ni effet ici ne dépend de la note.
import { BOIS } from './bois.ts';
import type { StyleSpec } from './types.ts';

export const PROVISOIRE: StyleSpec = {
  ...BOIS,
  id: 'provisoire',
  name: 'Provisoire (bois, sol uni)',
  palette: {
    ...BOIS.palette,
    // Sol uni, un ton sous le fond : le plateau (socle clair, tapis vert) s'en détache sans bruit.
    floor: 0xcfa974,
  },
  ground: { pattern: 'none', accent: 0xcfa974, gap: 0xcfa974, repeat: 1 },
  textureSeed: 11,
};
