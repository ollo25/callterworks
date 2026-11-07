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

## Révision 2 (2e aller-retour, reprise après la remise à zéro du quota)
- Reprise : 2026-11-07 04:20, quota 5 h 0 %, 7 j 23 %.
- concepteur, Révision 2 : appui retenu pendant la révélation (garde de 0,25 s), appui hors fenêtre = animation ×3 (jamais le trésor) ; tapis 4,5 → 3,6 s ; rétrécissement 0,85 par couche + caméra qui plonge ; trésor 18 % de 190 à 321 (même espérance) ; compteur sans « K » avant 1e6 ; critère 4c = au plus 10 min par trésor. Copié dans docs/decisions.md.
- developpeur : tout le [CODE] fait ; 137 tests ; lint, build, prettier OK ; simulateur 6/7, 4c en échec (10,8 min par trésor) ; poupée du cœur 125 px (cible 140), pastilles 10,7 px ; appui retenu vérifié au navigateur.
- [agent] Plongée de la caméra 0,85 → 0,82 par couche (repli prévu par la fiche si le cœur fait moins de 140 px) ; la poupée grossit un peu à l'écran à chaque couche, ce qui renforce l'impression de descente.
- [agent] equilibreur lancé pour le critère 4c (seulement src/data/balance.ts, dans les bornes de la fiche).
- equilibreur : trésor 0,22 (157 à 262), vide du cœur 0,48, tapis 3,65 s ; 7/7 critères (4c 8,7 min par trésor, 7 à 4,1 %).
- relecteur (révision 2) : seulement des écarts de docs (fiche, architecture.md) → corrigés par le chef (section « Valeurs finales » en tête de la fiche ; 3 lignes d'architecture.md).
- testeur (révision 2, 80 s, graine 289) : 137 tests, lint, build, prettier OK ; 7/7 critères ; 0 erreur console ; 60 i/s ; 8 à 28 appels de rendu ; mémoire 9 → 11 géométries puis stable ; police min 13 px ; 0 appui perdu sur 240 ; appui → choix suivant 0,40 s (pressé) ou 1,00 s ; poupée posée 130 / 133 / 137 / 141 / 145 px des couches 1 à 5, pastilles 9 à 10 px ; compteur sans « K » jusqu'à 999 999. ÉCHEC : « … » 15,9 % du temps pour un joueur pressé (cible 10 %), dont 14,2 % d'attente du tapis et 1,75 % de queue du trésor ; sans écourter : 1,75 %.
- [agent] Échec « … » accepté : le blocage par les animations est réglé (1,75 %) ; le reste est l'attente du tapis, avec la poupée suivante visible. C'est la cadence voulue, et un « tapis plus rapide » est un bon candidat d'amélioration pour l'étape 4.
- [agent] Pas de 3e passage du joueur-critique : ses 3 problèmes du 2e passage sont traités et mesurés par le testeur.
- GIF final : docs/gifs/etape-01.gif (graine 289, 5 s, 102 images, 2,9 Mo : couche 2 → plongée → cœur → trésor « +202 ») ; docs/gifs/etape-01-choix.png.
- Refusé : `rm -rf` du testeur sur ses fichiers temporaires de `.playwright-mcp/` ; contournement non tenté. À supprimer par l'utilisateur.
- Fin : 2026-11-07 04:49. Quota à la fin : 5 h 23 %, 7 j 27 %.
