# Étape 4 — Premières nouveautés et 15 minutes de contenu

- Début : 2026-11-07 15:52. Quota au début : 5 h 71 %, 7 j 41 %.

## Objectif
`concepteur` choisit 3 améliorations « façon de jouer » parmi les 10 du concept (au moins une d'information, une de risque) et écrit leurs fiches ; 4 types de contenu (pièces, poupée plus petite, rare, vide) + piège ; `equilibreur` : 15 minutes de progression. Critère : au simulateur, premier achat < 60 s, une nouveauté au plus toutes les 5 min sur 15 min, aucune attente sans choix > 2 min. Reporté de l'étape 3 : attente du joueur qui martèle (socle vide 39 %).

## Décisions
- concepteur : 3 améliorations : loupe (information, 100 pièces), carnet de commandes (contrainte, 450), peinture dorée (risque, 750) ; palier 2 « commandes dorées » (950) ; piège aux couches 2 et 3 (amende 0,6 × base, jamais de dette) ; anti-attente = achat « tapis rapide » 3,6 → 3,3 s (livraison immédiate écartée : ne pas lire rapporterait plus) ; critères simulateur P0 à P7. Fiches : docs/mecaniques/{progression-15-min,piege,loupe,commandes,peinture-doree}.md. Découpe : 4a = piège, boutique + tapis rapide, loupe, profils et mode progression du simulateur ; 4b = commandes, peinture, commandes dorées.
- Chef : construire en 4a puis 4b (étape trop grosse pour un seul passage).

- Avant la reprise (demande de l'utilisateur, 19:19) : sons jugés stridents. ingenieur-son : mesure hors ligne de la part > 4 kHz et du centroïde (plus strident : coins 47,7 % / 3733 Hz ; open 4,3 %, aigus portés par la couche carton ; shake 0,0 %, 306 Hz) ; préréglages de ton A/B/C/D (`TONE_PRESETS`, `ACTIVE_TONE` = A) sur le bus des effets, sonie égalisée à 0,04 dB près ; section « Comparer le ton général » sur tests/audio/ecoute.html. Choix de l'utilisateur en attente ; le jeu reste sur A.

- developpeur, 4a : piège (couches 2 et 3, amende Decimal, `subFloorZero` contre −0), boutique (src/data/shop.ts, 4 articles : loupe 100, tapis rapide 250, recharge 400, grande 600), loupe (touche L, 3 charges), simulateur de progression (profils pose, lent, presse, marteleur ; 20 graines × 15 min). Boutique en bas à droite (cachait la file à gauche).

- developpeur, 4b : carnet de commandes (src/core/orders.ts, flux de hasard à part), peinture dorée (touche P, pots, × 3 sur la chaîne), commandes dorées, boutique complète (sans tapis express). Peinture lisible sans couleur : rayures obliques, badge « [× 3] ». Carte de commande en haut à gauche.

- sensation, étape 4 : piège (ressort « boing », compteur qui baisse disque par disque), loupe (moitié haute translucide, silhouette du contenu, lentille), commande livrée (poupée qui file vers la carte, tampon LIVRÉ, gradué × 1 à × 4), peinture (anneau d'or qui descend), achat (tampon ACHETÉ, compteur qui roule). Événements ajoutés : trapDisc, peek, purchase, orderStamp ; emptyLand.painted. Appels de rendu 13 au repos, 22 max ; 0 erreur console ; 270 tests.

## Problèmes rencontrés

- Relecteur 4a : 6 écarts (matériau du piège hors style, seuils du simulateur en dur, « −N » du piège faux si achat pendant l'ouverture, docs). Corrigés : perte calculée et retirée à la révélation (`phase.loss`), affichée telle quelle ; test d'achat avant/après révélation.

- Relecteur 4b : pas de bug de règle ; écarts : valeurs en dur dans hud.css et paint.ts, docs (touche P, mesures du simulateur en number, exception CSS), manette absente (notée dans progress.md). Envoyés au developpeur, sans toucher aux fichiers de l'equilibreur.

## Résultats mesurés
- 4a : 203 tests. Simulateur : P0 OK (7/7 avec piège) ; P1 ÉCHEC (lent, pire graine 78,3 s) ; P2 non évalué (4b) ; P3 ÉCHEC (lent : 4:34 entre deux achats, limite 3:30) ; P4 ÉCHEC (presse 22,1 %, marteleur 41,2 %) ; P5 ÉCHEC pour pose (0,987) ; P6 OK (loupe +9,4 %) ; P7 OK. Réglages laissés à l'equilibreur après 4b (boutique complète).

- 4b : 255 tests. Simulateur : P0 OK ; P1 ÉCHEC (lent 78,3 s) ; P2 ÉCHEC (posé 5:58) ; P3 ÉCHEC (posé 2:49 / 2:30, lent 4:23 / 3:30) ; P4 ÉCHEC (pressé 19,4 %, marteleur 41,2 %) ; P5 ÉCHEC (posé 0,926) ; P6 ÉCHEC (commandes +3,7 %, dorées −2,1 %) ; P7 L1, C1, C2 OK, D1 ÉCHEC (17,3 % pour 15 %).

- equilibreur : prix ÷ ≈ 2,5, commandes et dorées plus généreuses, recharge peinture 10 poupées (détail dans docs/decisions.md) ; + Troisième pot 360, Loupe géante 400. Simulateur : P0 7/7 ; P1 OK (lent pire 47,8 s) ; P2 ÉCHEC (posé 11:36, lent 10:32 : plus de nouveauté après ≈ 8 min) ; P3 OK (attente max 2,6 s, achats lent 2:58) ; P4 ÉCHEC (pressé 18,4 %, marteleur 41,2 %) ; P5 OK (posé 1,155) ; P6 OK ; P7 OK. Pièces non dépensées à 15:00 : posé 4 639, lent 2 279 (médianes). 256 tests.
- Critère du plan : premier achat < 60 s OK ; aucune attente sans choix > 2 min OK ; une nouveauté au plus toutes les 5 min sur 15 min ÉCHEC (après ≈ 8 min). Laissé en échec, noté pour la porte plaisir.

## Fichiers modifiés
- 4a : src/core/{game,doll,numbers}.ts ; src/data/{shop (nouveau),balance,feel,texts,ui,controls}.ts ; src/input/controls.ts ; src/main.ts ; src/render/{board,styleKit,openingFx,feelEvents,juice,grade}.ts ; src/ui/hud.{ts,css} ; src/sim/{progress,progressCriteria (nouveaux),strategies,run,simulate}.ts ; tests/{shop,progress (nouveaux),doll,feel,numbers}.test.ts ; docs/architecture.md, docs/environnement.md. 204 tests.

## Reprendre ici
- Arrêt quota : 5 h à 85 % après les fiches du concepteur (aucun code de l'étape 4 écrit). Je n'ai pas lancé le developpeur : la tâche 4a est grosse et dépasserait 90 % en cours de route.
- Prochaine action : developpeur sur 4a (§9 de docs/mecaniques/progression-15-min.md : piège, boutique + tapis rapide, loupe, profils et mode progression du simulateur), puis relecteur, testeur, equilibreur.
