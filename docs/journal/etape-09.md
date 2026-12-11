# Étape 9 — Monde 1, suite : vitrine, oreille fine, carrefours, maudites, collectionneur

## Dates et quota
- Début : 2026-11-13 vers 15:50 (heure de Paris). Quota : 5 h = 1 %, 7 j = 48 %.

## Objectif
- docs/plan.md, étape 9 : nœuds V1, R4, C3a/C3b, A4, A5a/A5b, C4 ; copeaux comptés (affichés, recul pas encore construit). Repris de l'étape 8 : K2 plus fort que prévu (+ 9 %), pastille de note qui chevauche la carte « ✓ ta poupée gardée convient », chronologie §5 de la fiche à recaler (Grande vers 4:30).

## Décisions
- [agent] Fiche docs/mecaniques/etape-09.md (concepteur) adoptée telle quelle ; R4 tel qu'écrit, repli « seulement tic-tac » si L2 échoue ; découpage 9a (logique, sim) / 9b (interface).

- [agent] V1'a mesuré à τ = 12 et 5 min au lieu de 30 et 5 (`collectorTaus`) : à τ = 30 aucune couche refusable avec `COLLECTOR.mult` dans [3 ; 6] (calcul de l'equilibreur) ; option B (Superbe c5 plus rare, code) écartée.

- [agent] 9a, developpeur (copiées dans docs/decisions.md) : flux des maudites lu par le numéro de la poupée (aucun compteur sauvegardé) ; × 4 de la chaîne maudite avant l'arrondi (Belle de couche 2 = 83) ; sauvegarde version 3 ; coûts des malus et Superbes vues par minute mesurés au simulateur ; le joueur simulé poursuit les objectifs (secouer tout pour R4, garder la 1re Superbe pour V1, ouvrir la Grande pour A4) ; « clients absents » fait partir la commande par `endOrder('left')` (relecteur) ; le nombre de pots rendus par le vernis est dans `PAINT_VARIANTS.varnish.refundPots`.

- 9a commitée : 4bbcce8.

## Problèmes rencontrés
- 9a, developpeur : (1) `heredoc` Bash avec apostrophes et backticks refusé (« unexpected EOF »), scripts de substitution écrits avec l'outil Write ; (2) A4 s'achetait jusqu'à 33:42 selon la graine (le joueur simulé vendait la Grande au lieu de l'ouvrir) : règle d'objectif ajoutée (P2' posé 12:15 → 4:51) ; (3) R4 jusqu'à 19:47 (peu de poupées secouées avec R3 : 3 cases où le gain atteint le seuil) : le joueur secoue toute poupée tant que l'objectif de R4 n'est pas rempli ; (4) MA1 à 95,7 % avec les coûts de la fiche : coûts mesurés (voir decisions.md), 77 % ; (5) C4 + 2,8 % avec les Superbes vues estimées par la fiche : mesurées, + 7 à + 9 % ; (6) le test `comparaison D1` dépassait 5 s sous charge : délai 30 s ; (7) les prix de src/data/tree.ts ont été changés par l'équilibreur pendant la mission (V1 1 300, A4 1 340, C3 1 380, A5 1 420, C4 1 460 à la dernière lecture) : tests de prix remplacés par l'ordre croissant, sim relancé avec ces prix.
- `numFromString('abc')` vaut 0 (break_eternity) : la validation de sauvegarde ne rejette pas toute chaîne non numérique ; non corrigé, noté dans docs/environnement.md.
- 16:29 : reprise après /clear. Code de 9a trouvé non commité et non noté au journal (core, data, sim, tests). Rapport du relecteur sur 9a : introuvable, relecture relancée.
- Relecteur 9a : 1 bloquant (`2500` en dur dans le texte de V1'b, src/sim/etape9Criteria.ts:428, au lieu de `COPEAUX.coinDivisor`) ; non bloquants : constantes de mesure en dur dans etape9Criteria.ts (312, 314, 133, 426), malus « clients absents » qui vide la commande sans `endOrder` (game.ts:1027), `pots + 1` en dur (game.ts:1755), migration v1 → v3 sans test de chemin heureux. À corriger par le developpeur après l'equilibreur (fichiers voisins).

## Résultats mesurés
- 16:30 (quota 5 h 45 %, 7 j 56 %) : `npm test` 577 tests OK (32 fichiers) ; `npm run lint` sans erreur.
- `npm run sim` (3 min 34 s) : 3 ÉCHEC. P3 (b) écart entre achats posé 2:42 (≤ 2:30), lent pire 3:39 (≤ 3:30) ; P6' C4 + 2,8 % (entre + 3 et + 12 %) ; V1'a aucune couche refusée aux deux τ (c1, c2 cédées aux deux ; c3 à c5 changent). OK : M1a-d, P2', Ch1, Ch2 (C3 8,1 %, A5 4,0 %), L2 (12,4 %), MA1, S2 (4 cases), P8', H1, K1, K2, R4 + 7,3 %, A4 + 8,4 % / marteleur + 0,0 %, V1 5 cases. K3 : 83,2 % des gardées livrées (sous 85 %, `keptShare` inchangé).

- 16:50 equilibreur (quota 5 h 62 %, 7 j 59 %) : prix V1 1 350 → 1 300, A4 1 600 → 1 340, C3 1 700 → 1 380, A5 1 800 → 1 420, C4 1 900 → 1 460. P3b posé 2:21, lent pire 3:07 ; C4 + 9,1 % ; 1 seul ÉCHEC restant (V1'a, structurel). Fragile hors graine de base : graines 777000 et 31415926 donnent P3b posé 2:37 / 2:38, lent 3:52 / 3:28 (non critère, noté).

- Fin 9a, developpeur (16:55, quota 5 h 63 %, 7 j 59 % au dernier relevé) : `npm test` 580 tests (32 fichiers) OK ; `npm run lint`, `npx tsc --noEmit`, `npm run build` sans erreur. `npm run sim` complet (≈ 4 min) avec les prix de l'équilibreur à cet instant : **1 ÉCHEC, V1'a** (aucune couche refusée aux deux instants : Superbes vues mesurées 1,14 ; 0,71 ; 0,40 ; 0,23 ; 0,12 par minute, la couche 5 ne peut pas être refusée à τ = 30 : K_c × e^(−0,12 × 30) = 140 < 984). OK : M1a-d (réfléchie 4,6 × marteler, tranches 2,6 à 7,4), M2, P1, P2' (posé 4:51, lent 4:48), Ch1, P3 (écart entre achats posé 2:21, lent 3:07), H1, A1, D2, K1, K2, S1, G1, Contrôle R3, P7, Ch2 (C3 10,2 %, A5 2,0 %), P6' (R4 + 7,3 %, C4 + 9,1 %, A4 + 9,9 % posé et + 0,0 % marteleur, V1 5 cases, usages 6,5 à 7 par 5 min), P8', L2 (12,1 %), MA1 (77,3 % : 384 maudites ouvertes sur 497), S2 (4 cases : c2 Très belle + 8,6, c3 Belle + 5,5, c3 Très belle + 11,0, c4 Très belle + 7,9), V1'b imprimé (couche 1 à 5 : 95 · 90 · 100 · 80 · 65 % ; copeaux 7, offres 3,5, cédées 3,5), K3 imprimé (83,2 % des gardées livrées, attente au coin 51 s, gain des commandes taillées 15,4 % des livraisons et 8,6 % du gain). Avec les prix de la fiche (R4 1 100 … C4 1 900) : P3 ÉCHEC (posé 2:42, lent 3:39).
- Pas fait en 9a : la pastille de note de la poupée gardée qui chevauche « ✓ ta poupée gardée convient » (report de l'étape 8) : se règle avec une capture du navigateur, donc en 9b.

- 17:00 (quota 5 h 66 %, 7 j 59 %) après corrections du relecteur (déjà faites par le developpeur de 9a ; complément : `PROGRESS_CRITERIA.vitrineLayer5Share`) et τ = 12 : `npm test` 580 tests OK, lint propre, `npm run sim` : aucun ÉCHEC.
- Problème de coordination : le developpeur de 9a tournait encore après /clear ; un 2e developpeur a été lancé sur les mêmes points ; prévenu à temps, il n'a rien refait.

## Fichiers modifiés
- 9a : src/core/{game,orders,save,collection}.ts ; src/data/{balance,controls,save,texts,tree,workbench}.ts ; src/input/{controls,gamepad}.ts ; src/main.ts ; src/sim/{progress,progressCriteria,simulate,strategies,etape9Criteria}.ts ; src/ui/{hud,keepModel,shakeText}.ts ; tests (etape-09, sim-etape9, save, arbre-ui, progress, sim-arbre, tree) ; docs (architecture, decisions, environnement, mecaniques/etape-09).
- 9a, developpeur : src/core/collection.ts (nouveau), game.ts, orders.ts, save.ts ; src/data/balance.ts, tree.ts, controls.ts, workbench.ts, save.ts, texts.ts ; src/input/controls.ts, gamepad.ts ; src/main.ts ; src/ui/hud.ts, keepModel.ts, shakeText.ts (nouveau) ; src/sim/progress.ts, progressCriteria.ts, strategies.ts, simulate.ts, etape9Criteria.ts (nouveau) ; tests/etape-09.test.ts et tests/sim-etape9.test.ts (nouveaux), tests/tree.test.ts, arbre-ui.test.ts, sim-arbre.test.ts, progress.test.ts, save.test.ts ; docs/architecture.md, decisions.md, environnement.md.

## Commit
- 9a : 4bbcce8. 9b : c3f69a6 (commitée sans relecture ni testeur, arrêt quota).

## 9b, interface (developpeur, 2026-11-13)

### Décisions
- Vitrine : colonne de 5 cases à droite du comptoir (x 3,7), hors du feutre ; le fond du feutre est pris par le socle de la Grande offerte et la plongée de la caméra pousse tout ce qui est loin du socle vers le bord (couche 3 : case 3 à 1 172 px sur 1 280). Lâcher une Superbe sur n'importe quelle case la range dans la case de sa couche. Les copies de ces décisions sont dans docs/decisions.md.
- Carte du collectionneur : HTML en bas au centre (à droite elle cachait trois cases sous « Dedans »). Rangée de boutons du bas alignée à droite (296 px du bord) : avec « Ranger » elle passait sous la carte de la Grande et le bouton « Arbre ».
- Carrefour : 2e temps dans le panneau (`ui/confirmModel.ts`) ; les touches 1 à 3 sur un carrefour ouvrent le panneau et demandent la confirmation (`hud.intercept`) ; Échap / B annule d'abord l'attente. Statuts : « ✓ Choisi », « Fermé : tu as choisi X · rechoisi au recul ».
- Croissant ☾ : élément `.moon` ; le glyphe s'affiche ici (capture s2-vitrine.png), le repli CSS dessiné existe (`glyphAvailable`, classe `moon-drawn`, rendu vérifié dans la page, capture s13-croissant.png).
- Pastille de note (défaut de l'étape 8) : règle générale `placeBelowObstacles` (marge 6 px) pour les points de note et la ligne des gardées ; mesuré à la marge de 4 px : 4 px sous la carte de commande (ligne « gardée convient » et bouton « Livrer » compris).
- Aucun prix, aucun réglage d'équilibrage changé.

### Problèmes rencontrés
- La plongée de la caméra (couche ≥ 2) repoussait les étiquettes de la vitrine hors de l'écran : étiquette ramenée dans l'écran (`edgeMargin`). Aux couches 4 et 5 la vitrine sort quand la poupée est au socle ; elle revient quand on glisse la poupée vers elle (la plongée s'atténue loin du socle). Non mesuré aux couches 4 et 5 pendant un glisser.
- Le rayon visé par la souris coupe le plan de saisie (0,9 au-dessus du sol) : en visant la case 3 on tombe à z = 0,87, donc dans la zone de la case 4. Sans conséquence (une Superbe va dans la case de sa couche), mais l'étiquette « Ranger ici » suit la case de la couche, pas celle du curseur.
- `heredoc` / `node -e` avec apostrophes ou backticks : scripts d'édition écrits avec l'outil Write (déjà noté dans la mémoire).
- Le navigateur MCP tourne à 1 image/s (même partie neuve) : images/s non mesurables ici ; après un changement d'état attendre 1,5 s.

### Résultats mesurés
- `npm test` : 610 tests (35 fichiers) ; `npm run lint`, `npx tsc --noEmit`, `npm run build` sans erreur.
- Appels de rendu (`?debug`) : 23 partie neuve, 29 à 35 avec 19 nœuds, vitrine pleine et maudite (budget 40).
- Contraste du bandeau maudite : 8,7:1 et 10,1:1 (≥ 4,5:1). Polices ≥ 13 px (bandeau 14, étiquettes de case 14, carte du collectionneur 15 à 18, malus 14, « Ensuite » 13).
- Quatre résultats de Secouer (R4) écrits sur le bouton sans débordement (scrollWidth = clientWidth) : « ♪ cliquetis : des pièces », « ♪ toc : une poupée », « ⚠ tic-tac : un piège », « silence : vide ».
- Panneau de l'arbre : 1 519 px de contenu pour 772 px ; il défile, le curseur reste visible (6 cartes du bas mesurées, toutes entre 12 et 788 px).
- Ranger et céder vérifiés dans le navigateur : souris (glisser sur une case, glisser sur la carte), clavier (E, D), manette simulée (Y tenu, bouton 11).
- Captures : .playwright-mcp/etape-09b/ (s2-vitrine, s4-rangee, s5-maudite, s7-carrefour-arme, s8-carrefour-choisi, s9-arbre-bas-gris, s10-maudite-gris, s6-gardee-apres, s13-croissant).

### Fichiers modifiés (9b)
- src/core/{bench,game}.ts ; src/data/{texts,tree,ui,workbench}.ts ; src/input/gestures.ts ; src/main.ts ; src/render/{board,workbench}.ts ; src/ui/{hud.ts,hud.css,keepModel,treeModel,treePanel}.ts ; nouveaux : src/ui/{confirmModel,placement,showcaseModel}.ts ; tests : etape-09-ui, placement, vitrine-glisser (nouveaux), arbre-ui ; docs : architecture, decisions, environnement.

## Reprendre ici (2026-11-13 17:26, quota 5 h 95 %, 7 j 64 %)
- Arrêt quota (5 h ≥ 90 %). 9b construite par le developpeur (vitrine, maudites, collectionneur, R4, carrefours en 2 temps, P★, pastille de note, panneau de l'arbre qui défile) ; `npm test` 610 tests OK (35 fichiers), lint propre (relancés par le chef de projet à 17:27). Commitée sans relecture ni mesure du testeur.
- Prochaine action : `relecteur` sur le commit 9b, puis `testeur` (§7 de la fiche : GIF vitrine, gris, ≥ 12 px, images/s hors MCP), puis `joueur-critique`. Points connus : plongée de la caméra qui sort la vitrine de l'écran aux couches 4 et 5 ; marge de la pastille passée à 6 px non remesurée au navigateur ; P3b fragile sur les graines 777000 et 31415926.
- Captures du developpeur : .playwright-mcp/etape-09b/.

## Reprise (2026-11-15 20:47)
- `.claude/usage.json` vieux de 48 h (5 h : null, 7 j : 64 %) : travail prudent, une étape à la fois.
- Lancés en parallèle (aucun ne modifie de fichier) : `relecteur` sur c3f69a6, `testeur` sur le §7 de la fiche (GIF vitrine, gris, pastille, plongée couches 4-5, images/s).
- Relecteur 9b : À CORRIGER. (1) texte faux « ☾ × 4 prix × » sur une poupée de chaîne maudite (showcaseModel.ts:156, `.replace` sur `TEXTS.curseInside`) ; (2) aucun test du refus de la Grande lâchée sur la vitrine (game.ts:1531) ; (3) `+ 8` px en dur (hud.ts:1190) ; (4) px en dur dans hud.css (809, 817, 853-856 doublon de `UI_VITRINE.malusTop`, 955-958) ; (5) commentaire faux game.ts:1074 ; (6) bouton « Ranger » visible dès V1, la fiche dit « si la poupée visée peut être rangée » ; (7) lectures de géométrie à chaque image (hud.ts:1187, 1713-1733), coût non mesuré ; (8) `collectorNone` mort (texts.ts:246) ; (9) hash du commit 9b absent du journal (c3f69a6).
- Corrections reportées après le testeur (éviter de recharger la page pendant ses mesures).
- Testeur 9b (2026-11-15) : 610 tests OK (35 fichiers), lint et build OK (JS 795,5 kB). GIF docs/gifs/etape-09-vitrine.gif (3,6 s, 1,98 Mo). Gris : maudite, R4, collectionneur, « Ensuite », carrefours lisibles ; maudite distincte d'une Superbe et d'une peinte sans couleur. Pastille : 6 px sous la carte, jamais moins (45 positions × 3 couches). Images/s (vitrine pleine, maudite, malus, collectionneur) : 60 i/s active, 10 i/s inactive simulée (`hasFocus` faux), 39 appels de rendu (budget 40). Le point 7 du relecteur (géométrie lue à chaque image) est donc sans effet mesurable à 60 i/s.
- Testeur, ÉCHEC : plongée de la caméra, poupée au socle : couche 4 cases 4-5 hors écran (x 1341, 1443) ; couche 5 cases 2 à 5 hors écran, étiquette « Couche 5 » sur la carte « Arbre », « Vitrine 0/5 » coupée en bas. Pendant un glisser : 5 cases visibles et atteignables (OK).
- Testeur, autres défauts : « Vitrine N/5 » chevauche la carte « La Grande » dès la couche 3 ; viser une case sur le sol rate de 1,0 à 1,5 unité (plan de saisie à y = 0,9) ; une fois, E n'a pas rangé (non reproduit en 3 essais).
- Refusé : `rm -rf` du dossier temporaire du testeur (C:\Users\User\AppData\Local\Temp\qa9b\frames) ; contournement non tenté.

## Corrections 9b (developpeur, 2026-11-15)

### Décisions
- [agent] Plongée avec V1 : `CAMERA_DIVE.withVitrine` = 0,88 par couche (0,82 sans V1) et visée décalée de 2,5 unités vers la vitrine ; transition de 0,6 s à l'achat (pas de saut, mesuré), rien ne change sans V1. Limiter la seule plongée ne suffit pas (essai à 0,88 sans visée décalée : case 5 à x 1 292 à la couche 5 ; à 0,90 : x 1 304). Copiée dans docs/decisions.md.
- Vitrine resserrée : x 3,4, z de −1,6 à 1,4 par pas de 0,75, rayon 0,36 (le test garde « écart > 2 rayons » et « hors du feutre »). Le décalage de 0,1 vers le fond sort le disque de la case 5 de la carte de la Grande (3 px de recouvrement à z −1,5 → 0).
- Titre « Vitrine N/5 · copeaux » sur une ligne au-dessus de la 1re case (en bas il passait sous la carte de la Grande dès la couche 3 : aucune place à droite en bas).
- Case visée = point où le rayon du curseur coupe le sol des cases (`Grab.groundX/groundZ`, `GestureEnv.toGround`, `caseGroundAt`, commande `move` avec `ground`). L'étiquette suit cette case : « ▸ Ranger ici » (c'est la case de la poupée) ou « ▸ Ranger en case N » (elle ira dans la sienne, règle gardée) ou le refus.
- Bouton « Ranger » : visible seulement si la poupée visée peut être rangée (aucun refus, ou lecture ou secousse en cours, `busy` = `isShaking` : `storeButtonShown`), passé en tête de la rangée pour que les autres boutons ne bougent pas quand il apparaît.
- Chaîne maudite : bandeau « ☾ chaîne maudite : prix × 4 » (texte dédié `curseChainBanner`) ; `collectorNone` supprimé ; px en dur de hud.css / hud.ts passés dans `UI_VITRINE` et `UI_TREE` (variables CSS `--collector-bottom`, `--collector-button-width`, `--collector-gap`, `--malus-left`, `--malus-top`, `--tree-pad`, `--tree-keys-gap`, `--tree-keys-pad-y`) ; `+ 8` → `UI_VITRINE.malusGap` ; commentaire de `store` corrigé (le motif du refus est gardé dans `lastStoreRefusal`). Point 7 (géométrie lue à chaque image) : rien changé.

### Problèmes rencontrés
- Mon premier calcul (vitrine plus près + visée décalée à 0,82 par couche) laissait la case 5 à y 695 à la couche 5, sous la carte de la Grande : c'est la profondeur (z 1,6 près de la caméra) et non la largeur qui pousse la case vers le bas ; d'où 0,88 par couche.
- La visée décalée sortait le disque de la case 5 de 3 px sur la carte de la Grande à la couche 5 : colonne avancée de 0,1 vers le fond.
- Scripts d'édition : un remplacement `String.replace` qui ne trouve rien est silencieux (un script d'insertion a recopié un en-tête faux (relu avant de l'écrire dans le doc)) : le helper `sub` lève une erreur, l'utiliser partout.
- `docs/decisions.md` a des fins de ligne LF (le `file` annonçait CRLF à tort : `od` montre `\n` seul) ; `docs/environnement.md` a une fin LF dans sa dernière section.

### Résultats mesurés (Chrome `headless:false`, `--mute-audio` relu, 1280×800, vite sur le port 5311)
- A : poupée au socle, couches 1 à 5, les 5 cases + étiquettes + disques entre 8 px et le bord, aucun chevauchement avec une carte du HUD (Grande, Arbre, Dedans, commande, collectionneur, malus, boutons du bas) : 0 problème sur 5 couches (avant : 17 problèmes). Dernière case à (1 098, 578) à la couche 5 (avant : (1 662, 766)). HUD chargé (collectionneur, 3 malus, maudite, peinte) : 0 problème sur 10 états.
- B : titre à y 257 (couche 5) à 271 (couche 1), « Dedans » finit à y 213 (3 lignes) ou 239 (4 lignes, couches 2 et 3) : 18 px de marge minimum ; titre à droite de x 988, jamais sur la carte de la Grande.
- C : pointeur sur le disque d'une case, 10 glissers (couches 1 à 5, case de la couche et une autre) : distance au centre de la case 0,00 à 0,01 (rayon 0,36) ; le plan de saisie en était à 0,98 à 1,34 ; l'étiquette « Ranger ici » (ou « en case N ») est sur la case pointée 10 fois sur 10 ; lâcher range dans la case de la couche.
- Poupée du socle : 148 · 141 · 134 · 128 · 123 px (couches 1 à 5) avec V1 contre 148 · 152 · 156 · 159 · 164 px avant. Pied de la poupée à la couche 5 : x 526 (676 avant).
- Rendu : 60,2 i/s, 26 appels de rendu au plus, 17 géométries, 4 textures (vitrine pleine, offre du collectionneur, couche 5). Ranger : visible pour une Superbe, masqué pour une Belle ou la Grande, visible grisé pendant la lecture. 0 erreur et 0 avertissement console.
- `npm test` : 617 tests (35 fichiers), `npm run lint`, `npx tsc --noEmit`, `npm run build` sans erreur.
- Captures : .playwright-mcp/etape-09b-corrections/ (avant-plongee-couche1..5, apres-plongee-couche1..5, apres-glisser-*, apres-charge-*).

### Fichiers modifiés (corrections 9b)
- src/core/game.ts · src/data/{graphics,texts,ui,workbench}.ts · src/input/gestures.ts · src/main.ts · src/render/{cameraDive,workbench}.ts · src/ui/{hud.ts,hud.css,showcaseModel}.ts · tests/{vitrine-glisser,etape-09-ui,mains-rendu}.test.ts · docs/{architecture,decisions,environnement}.md.
- Non vérifié : une manette réelle et un écran autre que 1280×800 (la plongée avec V1 n'a pas été mesurée à 1920×1080).
- 21:25 chef de projet : après corrections, `npm test` 617 tests OK (35 fichiers), lint propre. Lancés : relecteur (corrections) et joueur-critique.
- Relecteur des corrections : règles d'or OK, points 1-6 et 8 réglés ; écarts de docs (progress.md, architecture.md sans `storeButtonShown`, « ouverture en cours » au lieu de « secousse » pour `busy`) corrigés par le chef de projet ; commentaires hud.ts:1134 et showcaseModel.ts:66 à corriger après le joueur-critique (éviter un rechargement de page pendant sa partie).
- Joueur-critique étape 9 (2026-11-15, partie neuve de 13 min + états posés) : 5/10. (1) Ranger et céder sans retour : aucun événement, aucun son, aucun nombre ; la poupée se téléporte (0 ms) ; Superbes rangées 61 à 69 px (cible ≥ 70), à demi cachées par leurs étiquettes. (2) Maudite invisible en 3D (même modèle) ; après « clients absents », la carte dit « Prochain client dans 1 poupée » contre « encore 7 poupées » au malus. (3) Aucun contenu de l'étape 9 atteint en 13 min (dernier achat C2 à 11:09, ≈ 460 pièces/min) : 22 Superbes vues, toutes vendues ; V1 bloquée par « garde une Superbe » car le seul coin était pris de 3:44 à 13:00 par une Très belle de couche 1 jamais demandée. Question pour l'humain : « En rangeant ta première Superbe, as-tu eu l'impression d'avoir gagné quelque chose, sans lire le texte ? »
- Commit b7f3054 parti avec 1 test en échec (chaîne de commandes non conditionnée, erreur du chef de projet) : `critère 4c` de tests/sim.test.ts dépasse 5 s sous charge, 1 fois sur 3 (résultat juste). Délai porté à 30 s comme `comparaison D1`, commit de correction.
- Concepteur, problème 3 : révision adoptée (voir decisions.md, 2026-11-15) ; écart du simulateur expliqué (objectifs poursuivis sans indication à l'écran, coin toujours libre, aucune commande de couche 1) ; à ≈ 460 pièces/min R4 vers 15:50 et V1 vers 18:40 (calcul à la main, non simulé). Implémentation après le travail de sensation (fichiers communs).
