# Mémoire developpeur (Matriochka)

## Outils et environnement
- Three 0.186 : `PCFSoftShadowMap` supprimé ; utiliser `PCFShadowMap` + `light.shadow.radius`.
- Outil Write : paramètre `file_path` ; accents OK. Pas de python dans Bash. Après `prettier --write`, l'outil signale « fichier modifié » : c'est mon formatage.
- Erreur répétée (4a, 4b, M1, R2, étapes 7, 8a, 8b) : `cat > f <<'EOF'` dont le CONTENU (même du JS) a des apostrophes, accents ou backticks échoue (« unexpected EOF »), et `\r\n` dans un heredoc ou un `sed` devient de vrais retours à la ligne. Correction : TOUT script `.cjs` / `.ts` s'écrit avec l'outil Write dans le scratchpad (chemin complet `C:/Users/User/AppData/Local/Temp/claude/<id>/<id>/scratchpad`, `$TEMP` n'est PAS le scratchpad), `String.fromCharCode(13)` pour un CR ; outil Edit pour un petit changement.
- GNU sed : `s/\\`/`/g` préfixe CHAQUE ligne d'un accent grave (8a). Retirer des backticks échappés avec un script Node (`String.fromCharCode(92, 96)`), jamais sed. Un gabarit JS avec `\`` produit un backtick : bien dans un script `.cjs` qui écrit du TypeScript.
- docs/architecture.md et docs/environnement.md sont en CRLF : détecter, convertir en `\n`, remplacer, reconvertir.
- Gros remaniement = script `.cjs` (helper `edit1.cjs` du scratchpad : `sub(fichier, [[ancien, nouveau]…])`, erreur si absent ou multiple, garde le CRLF) ; `prettier --write` change la mise en forme : relire l'extrait avant de viser un texte déjà formaté. Vérifier par `tsc --noEmit`. `git mv` laisse un renommage dans l'index : le dire au chef.
- Script `.ts` du scratchpad lancé par `node x.ts` : importer le projet par URL `file:///C:/Users/User/Documents/matriochka/src/...`. Pas de `@types/node` : déclarer `process` à la main.
- Navigateur muet : `playwright-core` du cache npx (`C:/Users/User/AppData/Local/npm-cache/_npx/314abffa6aaf2cd1/node_modules/playwright-core`), `chromium.launch({ channel: 'chrome', args: ['--mute-audio'], headless: false })`, `npx vite --port N --strictPort` en arrière-plan (port libre à soi), puis le fermer (netstat -ano, taskkill //PID n //F). `?debug` expose `window.__matriochka` (`game`, `camera`, `info`) ; `?debug&neuf&seed=N` = partie neuve sans sauvegarde. Captures dans le scratchpad.
- Vite dev : après modification d'un fichier, un `import('/src/x.ts')` dans la page n'est PAS le module que lit le jeu (le jeu a `?t=`) : relever l'URL par `performance.getEntriesByType('resource')`. Manette simulée : surcharger `navigator.getGamepads` dans la page.
- Écran 1280×800 : panneau « Dedans » en haut à droite (top 11 %), carte de la Grande + bouton « Arbre » en bas à droite (x ≥ 996, y ≥ 636), rangée de boutons du bas x 326 à 954, panneau de l'arbre x ≥ 788 : toute nouvelle chose 3D ou HTML se vérifie par capture.

## Méthode qui a marché
- Core + test d'abord, simulateur avec les mêmes fonctions du core, puis UI ; vérifier chaque ligne de table par un script jetable AVANT de réécrire les tests.
- Refonte du core : nouveau core, script d'essai, `tsc` propre, PUIS les tests via `tests/helpers.ts` (`putAtSocle` VIDE l'établi, `putAt` ajoute ; `deliverNext`, `setReadAge`, `readyToAct`). Dans un test d'établi, geler les arrivées (`game.lastDepartTick = 1e9`).
- Logique des gestes et de l'interface en fonctions pures testables sans DOM (`input/gestures.ts`, `gamepad.ts`, `input/tree.ts`, `ui/treeModel.ts`) ; le DOM (`treePanel.ts`) ne fait que les dessiner, cartes créées une fois et mises à jour sur place (un clic ne se perd pas).
- UI qui doit tenir à l'écran : script qui mesure `getBoundingClientRect` de chaque carte, puis retirer les lignes redondantes plutôt que réduire les polices (8b : 873 → 763 px).
- Caméra / HUD : script qui projette des points de la scène avec la vraie caméra et les compare aux rectangles du HUD ; balayage des paramètres dans la page (grille de places × couches) avant de choisir (8b : 137 cas → 0).
- Les chiffres « à la main » d'une fiche peuvent être faux (S1 : 1 case au lieu de 3) : recalculer, rapporter l'écart.
- Simulateur : `npm run sim -- --only P1,P2` (≈ 8 s au lieu de 33 s) ; un ordre refusé (`busy`) doit être réessayé, pas perdu. Un critère comparé en moyenne sur 20 graines est dominé par la variance d'un gros lot : diagnostiquer avec `exclude`.

## Pièges de code
- Decimal : `0 − 0` peut donner `-0` ; toute soustraction d'argent passe par `subFloorZero`. Crédit d'argent à la fin de l'animation (core).
- Test TS : après `game.phase = {...}` TypeScript rétrécit le type ; relire via une fonction.
- Étape 7 : `game.painted` / `game.peekedKey` sont des accesseurs sur la poupée visée ; `closedAhead` compte la chaîne dont l'intérieur n'est pas sorti, et pas les poupées gardées au coin.
- Étapes 8a/8b : deux mains = `game.phase` + `game.phase2` (rendu : `drawPhase` pour chacune, pièces à la suite dans le même `InstancedMesh`, un seul ressort de piège ; sensation : `createFeelEvents({ hand: 2 })`). `GUARD` existe deux fois (data/workbench.ts et tests/helpers.ts) : renommer à l'import. `createGame({ owned })` accepte un id hors arbre. Budget d'appels de rendu 40 : préférer `InstancedMesh` aux petits maillages répétés.
- Ne jamais lancer `git stash` (autres agents) ; lire `git show HEAD:fichier`. Prendre un port à soi et ne fermer que son PID.
