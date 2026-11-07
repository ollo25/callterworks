# Étape 2 — [HUMAIN] Choix du style

- Début : 2026-11-07 04:52. Quota au début : 5 h 23 %, 7 j 27 %.

## Objectif
`artiste` propose 3 ou 4 styles très différents sur la même scène (poupée, sol, lumière, compteur), une capture chacun. Arrêt : l'utilisateur choisit. Puis `artiste` écrit docs/style.md et src/data/palette.ts et applique le style.

## Décisions
- artiste : 4 styles codés, sélectionnés par `?style=1..4` (ou `bois`, `papier`, `laque`, `argile`) ; sans paramètre, le gris de l'étape 1 reste affiché. Même scène (graine 8). Recommandation de l'artiste : 1. Bois peint (poupée reconnue sans texte, palette qui laisse libres les couleurs réservées, rendu peu coûteux).
- En attente : choix de l'utilisateur ([HUMAIN]).

## Problèmes rencontrés
- Style 3 (laque) : avertissement du compilateur de shaders X4122 (pilote Windows), sans effet visible ; déjà vu sur Clatterworks.

## Résultats mesurés
- 137 tests, lint, build, prettier, tsc OK (artiste, relancés par le chef pour test, lint, prettier).
- 0 erreur console pour gris et styles 1, 2, 4 ; gris : 23 appels de rendu au repos.
- Non mesuré : contraste chiffré ; lecture sur téléphone (vignettes de 640 px seulement).

## Fichiers modifiés
- Créés : src/data/styles/{types,surface,gris,bois,papier,laque,argile,index}.ts ; src/render/{paint,styleKit}.ts ; docs/gifs/style-1-bois-peint.png, style-2-papier-decoupe.png, style-3-laque-or.png, style-4-pate-a-modeler.png, styles-planche.png.
- Modifiés : src/data/palette.ts, src/data/board.ts, src/render/{dollGeometry,board,scene}.ts, src/ui/hud.{ts,css}, src/main.ts, docs/environnement.md.

## Reprendre ici
- Arrêt [HUMAIN] : l'utilisateur choisit un style sur docs/gifs/styles-planche.png. Ensuite : artiste écrit docs/style.md, met le style choisi par défaut dans src/data/palette.ts, applique le style (y compris aux pièces et au trésor), puis relecteur, testeur, joueur-critique.
