# Étape 15 : sens des pièces et circuit cassé

- **Début** : 2026-10-28 15:38 (Paris). Quota : 5 h 11 %, 7 j 2 %.
- **Fin** : 2026-10-28 16:26 (Paris). Quota : 5 h 23 %, 7 j 4 %.

## Objectif

Retours n° 3 et 4 : sens visible, aperçu fantôme au bon sens, case de cassure surlignée, bug de la pièce pré-posée, orientation automatique.

## Décisions

- Cause du bug : l'anneau et le diviseur ne sont pas réversibles (entrée S, sortie N) mais se ressemblent dans les deux sens. Posés à l'avance avec la rotation de la palette, ils cassent le circuit une fois relié. Test : tests/orient.test.ts.
- Orientation automatique dans core/edit.ts (`autoOrient`, appelée après pose et suppression, pas après rotation manuelle) : suit le chemin depuis l'entrée ; retourne la pièce où la bille ne passe pas, et la dernière pièce atteinte si elle envoie la bille dans le vide. Choix : sortie de l'étage > case suivante qui accepte > case vide proche de la sortie. Les pièces hors chemin gardent leur rotation.
- Diviseur : une sortie dans les données (deux billes par le même côté). Il est dessiné avec deux flèches côte à côte.
- Après le 1er test : rails et virages aussi alignés sur le sens de la bille (`RouteStep.reversed` pour un virage traversé à l'envers, lu seulement par le rendu) ; pièce non atteinte jamais tournée ; pièce menant à la sortie jamais tournée (`linksToExit`) ; `previewPlacement` remplace `previewRotation` ; aperçu mémorisé.
- Valeurs visuelles (flèche, rouge de cassure) dans src/data/graphics.ts.

## Problèmes rencontrés

- Testeur, 1er passage : ÉCHEC, les flèches des rails montraient la rotation du joueur, pas le sens de la bille (flèches opposées sur un circuit complet). Corrigé (aller-retour 1/3).
- Relecteur, 1er passage : titre de test faux (rotation manuelle), tests manquants (suppression, coût, borne), pièce non reliée retournée, lien vers la sortie coupé par une pose. Corrigés.
- Relecteur, 2e passage : `previewPlacement` ne vérifie pas que la case est libre (l'éditeur ne l'appelle que sur case libre, pas de bug visible). Non corrigé.

## Résultats mesurés

- 169 tests, lint, build, prettier, sim (30:00, 8,13 K/s, inchangé) OK.
- Testeur, 2e passage : flèches dans le sens de la bille sur circuit droit et circuit à 4 virages (fantômes compris) ; anneau et diviseur pré-posés à 180° retournés seuls ; billes au collecteur sur le circuit droit (revenu 0,25 → 0,46/s) ; arrivée non confirmée sur le circuit à virages (revenu trop petit pour l'arrondi) ; case rouge à la cassure. 59-60 i/s avec 1 000 billes (limite 60), tick ≤ 0,08 ms. Police min 12 px. Aucune erreur console.
- Captures : docs/journal/captures/etape-15-*.png.

## Fichiers modifiés

src/core/edit.ts, src/core/route.ts (exports), src/render/tower.ts, src/render/editor.ts, src/data/graphics.ts, tests/orient.test.ts, docs/architecture.md, docs/decisions.md, docs/progress.md. Commit : 095f7b8.
