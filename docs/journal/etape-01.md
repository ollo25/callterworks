# Étape 1 — Boucle de base, en formes grises

- Début : 2026-11-07 01:57. Quota au début : 5 h 31 %, 7 j 11 %.

## Objectif
core : poupée, tirage à graine, vendre / ouvrir, argent en Decimal ; data : probabilités et valeurs ; render : poupée qui arrive, s'ouvre, révèle ; boutons Vendre / Ouvrir + clavier ; simulateur 10 000 ouvertures par stratégie. Critère : aucune stratégie unique ne domine ; GIF de 5 s.

## Décisions
- concepteur : fiche docs/mecaniques/boucle-de-base.md. Note visible sur 5 niveaux (×0,5 à ×1,5) qui fixe le prix de vente sans changer le contenu, donc le bon choix dépend de ce qu'on voit ; 6 couches maximum ; tapis qui livre une poupée toutes les 4,5 s, file de 3 places. Critère « aucune stratégie ne domine » chiffré en 5 conditions (meilleure fixe ≤ 0,90 × optimale…). Espérances calculées à la main, non simulées.
- [agent] Pas de `sensation`, `artiste` ni `ingenieur-son` à cette étape : formes grises voulues par le plan (le style vient à l'étape 2, la sensation à l'étape 3).

- [agent] `import './hud.css'` accepté : la règle 11 vise les modules TypeScript (Node exécute le simulateur) ; un .css n'est importé que par Vite.
- [agent] `toNumber()` accepté dans src/sim/run.ts (moyenne, écart-type, pièces/min : statistiques de mesure, pas argent du jeu) et dans src/render/board.ts:305 (nombre d'objets 3D affichés). Refusé dans src/core/doll.ts:68 (argent dans core/) : à corriger.
- [agent] equilibreur non lancé : les 5 conditions du critère passent au simulateur sans réglage (marges les plus faibles : couche 4 atteinte à 6,4 % pour un seuil de 5 % ; case serrée c4 Belle à −9,5 % pour un seuil de 10 %).

## Problèmes rencontrés
- relecteur (1er passage, échec) : valeurs de sensation en dur dans src/ui/hud.css et src/render/board.ts / dollGeometry.ts ; `SEGMENTS.coin` non utilisé ; `toNumber()` dans core/doll.ts:68 ; `roundHalfUp` sans test ; progress.md et decisions.md pas à jour.

- joueur-critique (3,5 min joués) : (1) 34 % du temps devant « En attente d'une poupée », écran mort ; (2) la règle « vendre les belles » fait 97 % de l'optimale (14,28 / 14,69), le panneau « Dedans » ne change jamais la décision ; (3) descendre au-delà de la couche 3 fait perdre, pas de gros lot. Petits défauts : anneaux de note lus comme des couches ; contenu d'une poupée vendue jamais montré ; étiquette de la poupée détruite encore affichée pendant la révélation. → [agent] traités à cette étape (1er aller-retour) : révision de la fiche par le concepteur, puis equilibreur et developpeur.

- concepteur, Révision 1 de la fiche : 5 couches (×1,6), notes 0,4 à 2,0 pondérées (Superbe 10 %), trésor du cœur (10 %, 5 à 9 × base(5)), tapis à 4,5 s gardé mais poupée suivante visible avec compte à rebours, pastilles en arc, bulle « Dedans : … » après vente ; critères 6 (belles ≤ 0,90 × optimale) et 7 (attente ≤ 5 %). Copié dans docs/decisions.md par le concepteur.
- Quota avant l'implémentation de la révision : 5 h 74 %, 7 j 18 %.

## Résultats mesurés
- developpeur : 88 tests (8 fichiers), lint, build (614 kB, avertissement connu), prettier OK.
- Simulateur (10 000 poupées par stratégie, graine 20261107) : vendre 10,22 pièces/poupée, ouvrir 9,02, arret-3 11,89 (meilleure fixe), belles 14,28, optimale 14,69. 5 conditions OK : fixe/optimale 0,81 ; choix à chaque couche ; 5 cas serrés ; couche 4 à 6,4 % ; ouvrir/vendre 0,88.
- testeur (Playwright 1280×800) : 0 erreur console ; 59,98 i/s sur 45 s de cycles ; 21 appels de rendu au repos, 27 au plus ; mémoire 9 → 11 géométries (créées une fois), stable sur 60 cycles de plus ; police min 13 px ; 1er choix possible à 838 ms ; ouvrir → choix suivant 1,0 s ; actions pendant l'animation ignorées ; file pleine à 3 après 14 s.
- Après la révision 1 (developpeur) : 111 tests, lint, build, prettier OK. Simulateur : vendre 10,00, ouvrir 14,89, arret-5 15,36 (meilleure fixe), belles 17,24, note≥5 18,22, optimale 19,50 pièces/poupée. 7 critères OK : fixe/optimale 0,79 ; choix à chaque couche ; 3 cas serrés (seuil 3, marge nulle) ; c4 19,1 %, cœur 7,7 %, 37 trésors ; ouvrir/vendre 1,49 ; belles 0,88 (seuil 0,90), note seule 0,93 ; socle vide 3,1 %. Aucun réglage par l'equilibreur nécessaire.
- Quota après la révision 1 : 5 h 84 %, 7 j 20 %.
- GIF (avant révision) : docs/gifs/etape-01.gif (graine 42, 5,5 s, 960×540, 4,5 Mo) ; captures docs/gifs/etape-01-choix.png, etape-01-ouverture.png.
- Non vérifié (testeur) : images des révélations pièces / vide non relues ; 10 i/s sans focus ; V seule en phase de choix.

- testeur (révision 1, Playwright 1280×800, graine 289) : 111 tests, lint, build, prettier OK ; 7 critères OK ; 0 erreur console sur 80 s ; 60,6 i/s ; trésor 2,35 s à 60 i/s, 25 appels de rendu au plus (28 sur la partie) ; mémoire 8 → 11 géométries puis stable, 3 textures ; police min 13 px ; bulle après vente 1,2 s (4 mesures) ; 0 image de socle vide sur 80 s.
- GIF final : docs/gifs/etape-01.gif (graine 289, 5 s, 74 images, 1,3 Mo : couche 4 → cœur → « +440 ») ; captures docs/gifs/etape-01-choix.png, etape-01-vente.png.
- relecteur (révision 1) : 2 constantes en dur dans src/render/board.ts:232 et :261 → `coinSpreadRings` et `maxAnimStep` dans src/data/feel.ts ; décision manquante (equilibreur non lancé après la révision) → ajoutée ; progress.md → mis à jour. Points non retenus : chiffres datés de docs/environnement.md (relevés exacts à leur date).
- Après ces corrections : 111 tests, lint, build, prettier OK (lancés par le chef).

## Fichiers modifiés
- Créés : src/core/{rng,doll,game}.ts ; src/data/{balance,feel,board,controls,ui,texts}.ts ; src/input/controls.ts ; src/render/{board,dollGeometry}.ts ; src/ui/{hud.ts,hud.css} ; src/sim/{strategies,run,criteria}.ts ; tests/{rng,doll,game,sim}.test.ts ; docs/mecaniques/boucle-de-base.md ; docs/gifs/etape-01*.
- Modifiés : src/main.ts, src/core/numbers.ts, src/data/palette.ts, src/render/scene.ts, src/sim/simulate.ts, tests/numbers.test.ts, docs/architecture.md, docs/environnement.md, docs/decisions.md, docs/progress.md, mémoires d'agents.

- joueur-critique, 2e passage (150 s, graine 289) : attente morte réglée (socle vide 3,1 %) ; choix réflexe à moitié réglé (« Ouvrir sauf ●●●●● » aux couches 1 à 3) ; profondeur réglée (ouvrir/vendre 1,49). Nouveaux problèmes : (1) boutons bloqués « … » environ 55 % du temps, appui non retenu (1,85 s entre deux décisions d'une chaîne) ; (2) la poupée du cœur fait environ 60 px, pastilles presque illisibles ; (3) le trésor récompense « tout ouvrir » (172 trésors) plus que l'optimale (37, un toutes les 22 min). Petit défaut : compteur en « K » dès 1 000 (numbers.ts). Question pour l'humain : « À quel moment as-tu vraiment hésité ? Montre la couche. »

## Reprendre ici
- Arrêt pour quota : 5 h 92 % (seuil 90 %), 7 j 21 %, lu à 03:13 ; remise à zéro du 5 h à 04:20 (heure de Paris ; « 03:20 » écrit d’abord était l’heure UTC).
- État : étape 1 commitée (872a39d), tests verts (111). 2e passage du joueur-critique fait (ci-dessus), ses 3 problèmes ne sont pas encore traités.
- Prochaine action : 2e aller-retour (sur 3) : concepteur (problème 3 : repli de la fiche, trésor 15 % et 3,5 à 6,5 × ; problème 1 : appui retenu ou animation écourtée), developpeur (appui retenu, taille minimale de la poupée du cœur ou caméra qui se rapproche, seuil d'affichage des grands nombres), testeur. Puis étape 2 [HUMAIN].
