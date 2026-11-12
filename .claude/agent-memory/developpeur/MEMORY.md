# Mémoire developpeur (Matriochka)

## Outils et environnement
- Three 0.186 : `PCFSoftShadowMap` supprimé ; utiliser `PCFShadowMap` + `light.shadow.radius`.
- Outil Write : paramètre `file_path` ; accents OK. Pas de python dans Bash. Après `prettier --write`, l'outil signale « fichier modifié » : c'est mon formatage.
- Erreur répétée (4a, 4b, M1, R2, étape 7) : `cat > f <<'EOF'` avec apostrophes, accents ou backticks échoue (« unexpected EOF »), et `\r\n` dans un heredoc ou un `sed` devient de vrais retours à la ligne. Correction : outil Write (script `.cjs` ou `.ts` dans le scratchpad), `String.fromCharCode(13)` pour un CR ; outil Edit pour un petit changement. Heredoc seulement pour du texte court sans apostrophe. `$TEMP` n'est PAS le scratchpad : utiliser le chemin complet `C:/Users/User/AppData/Local/Temp/claude/<id>/<id>/scratchpad`.
- docs/architecture.md et docs/environnement.md sont en CRLF : détecter, convertir en `\n`, remplacer, reconvertir.
- Gros remaniement = script `.cjs` (paires [ancien, nouveau], erreur si absent ou multiple) écrit avec Write, ou une série d'Edit parallèles ; vérifier par grep et `tsc --noEmit`. Recomposer un gros fichier par morceaux (head + milieu + tail) marche bien.
- Script `.ts` du scratchpad lancé par `node x.ts` : importer le projet par URL `file:///C:/Users/User/Documents/matriochka/src/...`.
- Navigateur muet : `playwright-core` du cache npx (`C:/Users/User/AppData/Local/npm-cache/_npx/314abffa6aaf2cd1/node_modules/playwright-core`), `chromium.launch({ channel: 'chrome', args: ['--mute-audio'], headless: false })`, `npx vite --port 5240 --strictPort` en arrière-plan, puis le fermer (netstat -ano, taskkill //PID n //F). `?debug` expose `window.__matriochka` (`game`, `camera`, `info`) ; projeter un point : `new camera.position.constructor(x,y,z).project(camera)`. Captures dans le scratchpad.
- Écran 1280×800 : 1 unité de scène ≈ 95 px ; panneau « Dedans » en haut à droite (top 11 %), boutique en bas à droite (x ≥ 996, y ≥ 395) : toute nouvelle chose 3D ou HTML se vérifie par capture.

## Méthode qui a marché
- Core + test d'abord, simulateur avec les mêmes fonctions du core, puis UI ; vérifier chaque ligne de table par un script jetable AVANT de réécrire les tests.
- Refonte du core : écrire le nouveau core, un script d'essai (marteleur 40 s) pour voir les cadences, puis corriger src/ jusqu'à `tsc` propre, PUIS les tests via `tests/helpers.ts` (`putAtSocle`, `deliverNext`, `setReadAge`, `readyToAct`) plutôt que d'affecter `game.phase` à la main.
- Logique des gestes en machines à états pures (`input/gestures.ts`, `gamepad.ts`, `commandForKey`) : testables sans DOM ; la projection caméra est injectée.
- Les chiffres « à la main » d'une fiche peuvent être faux : recalculer ou mesurer, rapporter l'écart.
- Tables de décision du simulateur paramétrées par (commande, peinte), en cache ; comptabilité Grande : la mise reste dans `spent` jusqu'à la fin de chaîne.
- Un critère comparé en moyenne sur 20 graines est dominé par la variance d'un gros lot : diagnostiquer avec `exclude: ['grande']` avant de conclure.

## Pièges de code
- Decimal : `0 − 0` peut donner `-0` ; toute soustraction d'argent passe par `subFloorZero`. Crédit d'argent à la fin de l'animation (core).
- Test TS : après `game.phase = {...}` TypeScript rétrécit le type ; relire via une fonction.
- Locks de boutique : les tests qui achètent un article doivent poser `game.dollsPlaced`.
- `exclude` du simulateur laisse l'article dans les 3 cartes visibles (limite connue, non corrigée).
- Étape 7 : un `glideTotal` à 0 figeait le tapis (poupée arrivée devant un socle occupé) ; le premier essai d'un nouveau core doit toujours tourner 40 s de jeu avant de toucher aux tests. `game.painted` / `game.peekedKey` sont des accesseurs sur la poupée visée ; `closedAhead` doit compter la chaîne dont l'intérieur n'est pas sorti.
- Ne jamais lancer `git stash` (autres agents) ; lire `git show HEAD:fichier`. Ports 5199/5201 pris : prendre un port à soi et ne fermer que son PID.

## Étape 5 R3 (pièces espérées)
- E de la Grande += gain espéré de la charge (moyenne exacte sur les contenus possibles), pas la valeur de ce que la loupe montre. Fonctions de politique exportées avec un contexte explicite (`ToolContext`). Constantes `SIM_PROGRESS.grandeReserveCount`, `PROGRESS_CRITERIA.expectedBiasStdErrors`. `npm run sim` ≈ 27 s, sortie vers un fichier puis grep.
