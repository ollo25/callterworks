# Étape 2 — [HUMAIN] Choix du style

- Début : 2026-11-07 04:52. Quota au début : 5 h 23 %, 7 j 27 %.

## Objectif
`artiste` propose 3 ou 4 styles très différents sur la même scène (poupée, sol, lumière, compteur), une capture chacun. Arrêt : l'utilisateur choisit. Puis `artiste` écrit docs/style.md et src/data/palette.ts et applique le style.

## Décisions
- artiste : 4 styles codés, sélectionnés par `?style=1..4` (ou `bois`, `papier`, `laque`, `argile`) ; sans paramètre, le gris de l'étape 1 reste affiché. Même scène (graine 8). Recommandation de l'artiste : 1. Bois peint (poupée reconnue sans texte, palette qui laisse libres les couleurs réservées, rendu peu coûteux).
- Utilisateur (14:15) : pas de choix de DA maintenant ; style provisoire simple (le moins coûteux selon l'artiste, plancher calme), rareté montrée uniquement par des points. Aussi décidés : sons d'après packs CC0 (Kenney, Freesound) puis IA ; idée de table-machine au concept ; question « arrivée trop lente ou trop plate ? » à la porte plaisir. Notés dans docs/decisions.md, docs/plan.md.
- Chef : skill son-synthese et agent ingenieur-son réécrits pour les nouvelles sources de son ; concepteur lancé sur docs/mecaniques/table-machine.md (en parallèle, docs seulement).

- artiste : style par défaut « provisoire » = bois peint sans planches (sol uni 0xcfa974), `?style=5` ; même coût que le gris (23 appels, 8 054 triangles au repos) ; aucune couleur ni matière ne dépend de la note (vérifié dans le code) ; nom de la note gardé à côté des points. docs/style.md écrit (provisoire).
- concepteur : docs/mecaniques/table-machine.md + section du concept. Question ouverte pour l'humain (porte plaisir) : la fondation « l'enjeu est au cœur de chaque ouverture » vaut-elle pour « chaque ouverture à la main » ? Rien changé aux Fondations.

## Problèmes rencontrés
- Style 3 (laque) : avertissement du compilateur de shaders X4122 (pilote Windows), sans effet visible ; déjà vu sur Clatterworks.

## Résultats mesurés
- 137 tests, lint, build, prettier, tsc OK (artiste, relancés par le chef pour test, lint, prettier).
- 0 erreur console pour gris et styles 1, 2, 4 ; gris : 23 appels de rendu au repos.
- Provisoire : 23 appels, 8 054 triangles (papier 33, argile 31). 137 tests, lint, prettier, tsc OK.
- Non mesuré : contraste chiffré ; lecture sur téléphone (vignettes de 640 px seulement).

## Fichiers modifiés
- Créés : src/data/styles/{types,surface,gris,bois,papier,laque,argile,index}.ts ; src/render/{paint,styleKit}.ts ; docs/gifs/style-1-bois-peint.png, style-2-papier-decoupe.png, style-3-laque-or.png, style-4-pate-a-modeler.png, styles-planche.png.
- Fin d'étape : créés src/data/styles/provisoire.ts, docs/style.md, docs/mecaniques/table-machine.md, docs/gifs/etape-02-provisoire.png ; modifiés src/data/styles/{index,gris}.ts, src/main.ts, docs/{architecture,concept,plan,decisions}.md, .claude/agents/ingenieur-son.md, .claude/skills/son-synthese/SKILL.md.
- Modifiés : src/data/palette.ts, src/data/board.ts, src/render/{dollGeometry,board,scene}.ts, src/ui/hud.{ts,css}, src/main.ts, docs/environnement.md.

- Commit : b1c9e05.
- Fin : 2026-11-07 14:27. Quota à la fin : 5 h 17 %, 7 j 32 %.
