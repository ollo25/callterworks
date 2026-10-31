# Avancement

## Phase en cours

Phase 2 – Mini-prototype « machine de Rube Goldberg », branche `rube-goldberg` (voir `docs/plan.md`).

## Fait

- Étape 0 : Vite + TS strict + Vitest + ESLint/Prettier, scripts, dépôt Git propre au jeu.
- Étape 1 : `core/numbers.ts` (break_eternity, `num`, `formatNum`).
- Étape 2 : `src/data/` (matériaux, pièces, balance).
- Étape 3 : `core/state.ts` et `core/save.ts` (JSON versionné, migrations).
- Étape 4 : `core/route.ts` (`compileFloor`, pièces réversibles).
- Étape 5 : `core/economy.ts` (cycle, débit et limite active, revenu, coûts) ; bonus de chaîne et fusion non implémentés.
- Étape 6 : `core/tick.ts` (SimState non sauvegardé, crédits plafonnés, concorde avec economy à < 0,1 %).
- Étape 7 (2026-10-26) : imports relatifs en `.ts` (+ `tests/imports.test.ts`) ; `sim/run.ts`, `sim/layouts.ts`, `sim/simulate.ts`, `tests/sim.test.ts` ; balance réglée, cibles à ± 11 %.
- economy.test : entrées et valeurs attendues recalculées ; test (67), lint, build, prettier, sim (16 ms) passent sous Windows (2026-10-26).
- Étape 8 (2026-10-26) : `render/` (path, scene, tower, balls), `data/graphics.ts`, `tests/path.test.ts` ; boucle 20 ticks/s + interpolation dans `main.ts` ; debug `?debug`, `?balls=N`, `?layout=N`. Vérifié : test (72), lint, build sous Windows ; 1 000 billes à 60 i/s dans Chrome.
- Étape 8b, partie 1 (2026-10-26) : `data/geometry.ts`, `core/motion.ts` (+ `tests/motion.test.ts`) ; economy, tick et `render/path.ts` utilisent les mêmes segments ; chute en t² ; debug `?speed=X`, `?g=X`. Vérifié dans le conteneur cloud puis sous Windows : test (80), lint, build, prettier, sim. Choix de la vitesse et rééquilibrage reportés à l'étape 13b.
- Étape 9 (2026-10-26) : `core/edit.ts` (poser, tourner, supprimer ; remboursement = prix de rachat) + `tests/edit.test.ts` ; `worldToCell` dans `render/path.ts` (testé, étages impairs compris) ; `render/editor.ts` (vue de dessus, caméra tournée de 180° sur les étages impairs), `input/actions.ts`, `ui/editPanel.ts` (panneau provisoire). Vérifié dans le conteneur cloud : test (90), lint, build, prettier, sim ; parcours Playwright en 1280×800 (étage pair 3×3, étage impair 6×6 avec `?balls=20`) sans erreur console. Sous Windows : test, lint, build passent ; circuit construit à la souris, étage impair vérifié par l'utilisateur.
- Étape 9b (2026-10-26) : étage cassé = cases jusqu'à la cassure (`Route.fall`), chute de `CHUTE_DEPTH` (`data/geometry.ts`), goulotte ≥ `size` − cases parcourues (`chuteCells` dans `core/motion.ts`) ; goulotte dessinée (`render/tower.ts`) ; `tests/broken.test.ts` (anti-exploit, durées) ; robot du simulateur : toutes les dispositions suivantes candidates. Vérifié dans le conteneur cloud : test (94), lint, build, prettier, sim (anneau +15 %, diviseur −8 %) ; Playwright sans erreur console. Sous Windows : test, lint, build, sim passent ; vérification à l'œil validée par l'utilisateur.
- Étape 10 (2026-10-26) : `core/shop.ts` (bille, ascenseur, nouvel étage, agrandir la grille, capacité de l'anneau ; aperçu du revenu/s avant achat) + `tests/shop.test.ts` ; `formatCost` (arrondi supérieur) ; `GameState.ringLevel`, sauvegarde v2 ; `ui/hud.ts`, action `buy`. Vérifié dans le conteneur cloud : test (121), lint, build, prettier, sim (inchangé) ; Playwright 1280×800 : police min 12 px, colonnes sans chevauchement, achats et agrandissement jusqu'à 6×6 sans erreur console. Sous Windows : test, lint, build, prettier, sim passent ; HUD lisible à 1280×800, validé par l'utilisateur.
- Étape 11 (2026-10-27) : `dropBall` + compteurs `events` dans `core/tick.ts` (+ `tests/drop.test.ts`) ; `audio/sfx.ts` + `data/audio.ts` (4 sons synthétisés, 8 voix max, limiteur) ; tangage et billes bonus dorées ; actions `drop` (distributeur, Espace) et `toggleMute` (M). Vérifié sous Windows : test (133), lint, build, prettier ; sonie des 4 sons alignée à 0,4 dB, crête 8 voix −0,8 dBFS (OfflineAudioContext) ; Playwright 1280×800 sans erreur console. Écoute faite à la revue de fin de phase.
- Étape 12 (2026-10-27) : `core/offline.ts` (`catchUp` : temps au-delà de 0,25 s par image crédité par `incomePerSecond`) + `tests/offline.test.ts` ; `platform/pacing.ts` (limite d'images à phase conservée) + `tests/pacing.test.ts` ; `platform/prefs.ts` (limite 30/60/illimité en localStorage) ; action `cycleFrameLimit` (bouton HUD, F). Mesuré sous Windows (écran 165 Hz) : 30,1 / 60,0 / 165 i/s, 10,0 i/s sans focus, 0 rendu onglet caché ; CPU page 10,5 % / 5,2 % / ≤ 0,2 % ; rattrapage après 150 s caché +1,0 % ; test (145), lint, build, prettier, sim.
- Étape 13 (2026-10-27) : touche B (debug) : +5 000 vraies billes réparties sur le trajet ; compteur `?debug` : i/s, billes en jeu / en mouvement / affichées, temps de tick. Mesuré sous Windows (Ryzen 5 5600, RX 6800, écran 165 Hz) : 165 i/s avec ~4 000 billes en mouvement (B) et 5 000 affichées (`?balls=10000`), 60 i/s stables à la limite 60, tick ≤ 0,22 ms ; test (145), lint, build, prettier.
- Étape 13b (2026-10-27) : anneau saturé = débordement (surplus sans bonus, tick + economy, réserve de crédit bornée) ; robot du simulateur qui achète étages, grille, capacité d'anneau (`layoutsFor`) ; vitesse 3 cases/s ; rythme réglé (bronze 0,4, voir decisions). Sim : 2e bille +4 %, anneau −25 %, ascenseur saturé +28 % (fragile), diviseur −20 % ; test (155), lint, build, prettier.
- Étape 13c (2026-10-27) : ambiance provisoire (lumière chaude + hémisphère, RoomEnvironment généré en code, dalles bois, laiton, billes métal, une ombre, fond en dégradé CSS) ; dalle trouée au point de chute d'un étage cassé ; dalle translucide (0,45) sur les étages cassés pour voir la goulotte ; grille paire : origine x = colonne d'entrée/sortie (`render/path.ts`), chutes verticales (test). Captures avant/après dans `docs/journal/captures/`. 131 i/s avec 1 000 billes (Chromium Playwright) ; test (156), lint, build, prettier. Montée de l'ascenseur non animée.
- Étape 14 (2026-10-27) : `docs/test-joueurs.md` prêt. Fin de la phase 1 côté agent : en attente du test avec 3 personnes et de la revue de fin de phase par l'utilisateur.
- Étape 15 (2026-10-28) : orientation automatique des pièces le long du chemin (`autoOrient`, `previewPlacement` dans core/edit.ts, `RouteStep.reversed`) ; flèche sur chaque pièce orientée (sens de la bille), case de cassure en rouge ; bug de la pièce pré-posée à l'envers corrigé (tests/orient.test.ts). Test (169), lint, build, prettier, sim ; vérifié dans Playwright 1280×800, 60 i/s avec 1 000 billes.
- Étape 16 (2026-10-28) : tube de laiton translucide sur chaque chute (distributeur, entre étages, collecteur) et tuyaux collecteur → ascenseur → distributeur (`TowerPath.links`, render/tower.ts) ; décoration seule, core/ inchangé. Test (170), lint, build, prettier, sim inchangée ; 154-160 i/s avec 1 000 billes.
- Étape 17 (2026-10-28) : bille teintée par valeur (`BALL_VALUE_TIERS`), chiffres flottants anneau / diviseur / collecteur (render/effects.ts, ui/floaters.ts), deux voies au diviseur (`SimBall.lane`), « +X/s » par étage et « Base » (`incomeByFloor`, Decimal), badge « Ascenseur saturé » (ui/floorLabels.ts). Test (183), lint, build, prettier, sim inchangée ; 60 i/s avec 1 000 billes.
- Étape 18 (2026-10-28) : phrase sous chaque achat (src/data/texts.ts), « Agrandir l'étage N » + étage surligné au survol et au focus (render/floorPreview.ts, boutons grisés focalisables via aria-disabled), compteur des billes bonus visible qui clignote au refus, variations de hauteur et de gain des sons. Test (183), lint, build, prettier, sim inchangée ; 60 i/s avec 1 000 billes.
- Étape 19 (2026-10-28) : `docs/test-joueurs.md` mis à jour pour la phase 1b. Fin de la phase 1b côté agent : en attente de la revue rapide et du test avec 3 personnes.
- Étape 20 (2026-10-30) : branche `rube-goldberg` ; modèle des mécanismes (core/grid, timing, machine : graphe, fourche, porte ET, cassure), score longueur × variété × combos, revenu exact = tick (< 1e-9), sauvegarde v3 ; billes, ascenseur, anneau retirés ; rendu provisoire en boîtes. Test (113), lint, build, prettier, sim ; 60 i/s.
- Étape 21 (2026-10-30) : 6 mécanismes (domino, bille sur rampe, levier avec miroir, seau, ballon, cloche amplificatrice), tâche « allumer une lampe », réarmement automatique ; sauvegarde v4 ; durées affichées. Test (134), lint, build, prettier, sim (six mécanismes 4,72/s) ; 60 i/s.
- Étape 22 (2026-10-30) : mécanismes et lampe en 3D faits en code (InstancedMesh), animations scénarisées calées sur les ticks, réarmement visuel, caméra qui suit (C), un son synthétisé par mécanisme (sonie à 2,85 dB). Test (158), lint, build, prettier, sim ; 60 i/s grille pleine (75 appels de rendu). Sons non écoutés par un humain.
- Étape 23 (2026-10-30) : connexion automatique à la pose, cassure en rouge, liaisons visibles, étage vide traversé, agrandissement qui garde la chaîne. Test (173), lint, build, prettier, sim ; chaîne de 6 types construite à la souris (1/s → 4,72/s).
- Étape 23b (2026-10-31) : 3 DA comparées dans le jeu ; l'utilisateur garde « jouets en bois peints » comme base provisoire, b et c retirés ; DA définitive en phase 3. Test (173), lint, build, prettier ; 60 i/s.
- Étape 24 (2026-10-31) : déblocages, réarmement à niveaux, niveaux à l'usage (bois/laiton/or), score superlinéaire en longueur (exposant 1,4), economy par morceaux, sauvegarde v5 ; sim avec robots naïf et stratégie (rapport 2,79 à 15 min). Test (210), lint, build, prettier ; 60 i/s.
- Étape 25 (2026-10-31) : docs/test-joueurs.md pour la phase 2, 2 GIF dans docs/marketing/. Fin de la phase 2 côté agent : en attente du test avec 3 personnes et de la décision de l'utilisateur.
- (v1) Sur 1 étage 3×3, le revenu plafonnait à ~35/s à 30 min : 100/s et 1 K/s attendent la grille et les étages.

## En cours

- Animation de montée de l'ascenseur : non faite. Elle demande que `tick` donne un temps de montée (aujourd'hui instantané) ; côté rendu seul, la bille apparaîtrait en double. À décider plus tard.

## Problèmes connus

- Règle 10 : les phrases d'interface (src/data/texts.ts) sont rédigées par l'agent ; à confirmer par l'utilisateur (texte d'interface accepté, ou à réécrire à la main).
- Sauvegarde non branchée dans main.ts : au branchement, ne pas écraser une sauvegarde refusée par `deserialize`.

- Étape 18 (testeur) : 2 `clear` WebGL par image avec `?balls=1000` (cause non cherchée). Aucun code manette dans src/ (règle 8 : souris et clavier seulement). Sonie : écart 6,9 dB entre sons mesuré avec une fenêtre fixe de 0,6 s, non comparable au 0,4 dB de l'étape 11 (méthode différente, script de l'étape 11 non retrouvé).

- Depuis 8b, les chutes allongent le cycle et `npm run sim` s'écarte des cibles (anneau +14 %, « ascenseur saturé » non atteint) : corrigé à l'étape 13b.

- Anneau saturé : réglé à l'étape 13b (débordement, surplus sans bonus).

- Sauvegarde automatique (pas encore branchée) : une session `?debug` avec la touche B écrirait des billes gratuites dans la vraie sauvegarde (même clé). À l'étape qui branche la sauvegarde : ne pas sauvegarder en debug, ou clé séparée.
- Fichier `.cw.tgz` non suivi à la racine (vu le 2026-10-27), origine non vérifiée : lister son contenu (`tar -tzf .cw.tgz`) avant de l'ignorer ou de le supprimer ; ne pas le commiter.

## Notes pour la prochaine session

- 2026-10-26, fin d'étape 0 : projet initialisé et vérifié (test, lint, build, sim, dev) ; versions dans docs/architecture.md.
- Node natif : non vérifié dans la doc quelles syntaxes TS il refuse (enum…) ; vérifier avant d'en utiliser une nouvelle.
- `tick` n'a pas de dt : le hors ligne / fenêtre cachée passe par economy.ts.
- multiplyLiftLoad est ignoré par tick (la charge vient du vrai nombre de billes). Si une future pièce alourdit les billes sans les multiplier, adapter tick et economy ensemble.
- Étape 11 : animer la montée de l'ascenseur côté rendu si possible sans changer core/ (aujourd'hui `tick` la rend instantanée, les billes attendent empilées en bas de la colonne).
- Vitesse de roulement : réglage de sensation, choisi à l'œil à l'étape 13b (0,6 case/s d'ici là) ; le rythme se règle avec les coûts, l'ascenseur et START.
- Rendu : les étages impairs sont affichés tournés de 180° (sortie au-dessus de l'entrée suivante) ; l'éditeur (étape 9) devra en tenir compte.
- Étape 9 : distributeur et collecteur fixes, hors grille. La colonne de droite (achats du HUD + panneau d'édition) réserve 350 px (`PANEL_RESERVE_PX` dans `render/editor.ts`, lié au CSS de `index.html`). La colonne d'ascenseur reste visible en vue de dessus.
- Étape 13b : le robot du simulateur doit aussi acheter étages, agrandissements de grille et capacité d'anneau, sinon le réglage du rythme sera faux. Régler aussi `COSTS.ringCapacity` et `RING_CAPACITY_PER_LEVEL` (PROVISOIRES).
- Étape 10 : agrandir une grille casse le circuit (pièces décalées vers la colonne du milieu, nouvelle rangée d'entrée en bas) ; l'aperçu l'annonce. Avec plusieurs étages vides, le revenu chute fortement (0,15/s avec 2 étages vides au départ) : à surveiller au test joueurs.
- (à remplir par l'agent à la fin de chaque étape, en 3 lignes maximum)
