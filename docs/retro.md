# Rétrospectives de méthode

À la fin de chaque phase : ce qui a coûté le plus (tokens, allers-retours) et une amélioration concrète.

## Phase 1 (étapes 0 à 5), 2026-11-08

- Le plus coûteux : les critères du simulateur à 20 graines sur une Grande à forte variance (−1 à +19 × la mise) ; trois tours concepteur → developpeur → equilibreur pour P5 et P6, chacun relançant `npm run sim` (≈ 35 s) et relisant de longues sorties. Aussi : agents en parallèle dans le même arbre de travail (un `git stash` du developpeur a brièvement retiré les fichiers des autres).
- Amélioration appliquée : consignes aux agents « jamais `git stash` ni commande git qui modifie l'arbre de travail » quand d'autres agents travaillent ; réglages simples de données faits par le chef de projet lui-même (offre de la Grande) au lieu d'un circuit complet.
- Amélioration proposée (touche le simulateur, pas les fondations) : un mode `npm run sim -- --only P5,P6` qui ne lance que les séries utiles, et des critères de variance (erreur-type imprimée) pour savoir si un écart de 2 % se mesure à 20 graines.
