# Étape 16 : passage entre les étages

- **Début** : 2026-10-28 16:28 (Paris). Quota : 5 h 23 %, 7 j 4 %.
- **Fin** : 2026-10-28 16:52 (Paris). Quota : 5 h 28 %, 7 j 5 %.

## Objectif

Retour n° 1 (docs/retours-phase-1.md) : liaison visible et logique entre la sortie d'un étage et l'entrée du suivant (trou, tube ou goulotte) ; plus aucune bille qui sort par le bord sans raison visible. Durées toujours issues de `core/motion.ts`.

## Décisions

- Solution : tube en laiton translucide autour de chaque chute (distributeur, sortie -> entrée, dernier étage -> collecteur), plus deux tuyaux collecteur -> pied de l'ascenseur et sommet de l'ascenseur -> distributeur. Raison : décoration seule, `core/` intact (trajet et durées inchangés, donc même temps de cycle tick/economy par construction) ; un trou dans la dalle ne cacherait pas le bord où la bille tombe.
- Le tube suit exactement la courbe de la chute (x, z linéaires, y en t^2) : `TowerPath.links` est alimenté par les mêmes segments `drop` de `tripSegments`. Étage cassé : le tube part de la fin de la goulotte. Tailles de grille différentes : la courbe est inclinée, le tube aussi.
- Valeurs dans `LINK_TUBE` (src/data/graphics.ts).

## Problèmes rencontrés

- Aucun échec du relecteur ni du testeur. Remarque du relecteur : +1 mesh par chute, linéaire en nombre d'étages (comme dalles et pièces), sans plafond d'étages.
- Non vérifié : une bille suivie image par image dans la goulotte d'un étage cassé puis dans le tube ; « Agrandir la grille » par le HUD (tailles modifiées en mémoire par le testeur).

## Résultats mesurés

- npm test : 170 tests passent (1 nouveau, `liens entre étages`) ; lint, build, prettier OK ; `npm run sim` inchangé (core non touché).
- Captures : docs/journal/captures/etape-16-1-tour.png, -2-tour-angle2.png (2 angles, 4 étages), -3-etage-casse.png (départ, étage cassé). Console : seule erreur = favicon 404.
- Testeur : 40 échantillons, 22 billes en chute, 0 à plus de 0,2 case de l'axe d'un tube (calcul sur le trajet) ; étage cassé entre deux complets : 5 liens, goulotte et tubes visibles ; grilles 4, 5, 6, 6 : tubes inclinés sur la chute. 154-160 i/s avec 1 000 billes (écran 165 Hz), tick ≤ 0,07 ms. Sim : 30:00, 8,13 K/s (inchangé). Captures etape-16-test-*.png.

## Fichiers modifiés

src/render/path.ts, src/render/tower.ts, src/data/graphics.ts, tests/path.test.ts, docs/architecture.md, docs/decisions.md, docs/progress.md. Commit : f659574.
