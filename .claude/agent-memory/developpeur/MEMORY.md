# Mémoire developpeur (Matriochka)

## Outils et environnement
- Three 0.186 : `PCFSoftShadowMap` supprimé ; utiliser `PCFShadowMap` + `light.shadow.radius`.
- Outil Write : paramètre `file_path` ; accents OK. Pas de python dans Bash. Après `prettier --write`, l'outil signale « fichier modifié » : c'est mon formatage.
- Erreur répétée (4a, 4b, M1, R2, étapes 7 et 8a) : `cat > f <<'EOF'` avec apostrophes, accents ou backticks échoue (« unexpected EOF »), et `\r\n` dans un heredoc ou un `sed` devient de vrais retours à la ligne. Correction : outil Write (script `.cjs` ou `.ts` dans le scratchpad), `String.fromCharCode(13)` pour un CR ; outil Edit pour un petit changement. `$TEMP` n'est PAS le scratchpad : utiliser le chemin complet `C:/Users/User/AppData/Local/Temp/claude/<id>/<id>/scratchpad`.
- GNU sed : `s/\\`/`/g` lit `\`` comme « début de tampon » et préfixe CHAQUE ligne d'un accent grave (8a). Retirer des backticks échappés avec un script Node (`String.fromCharCode(92)` + `(96)`), jamais sed. Dans un script `.cjs`, éviter les apostrophes dans une chaîne à guillemets simples : utiliser des guillemets doubles ou un gabarit.
- docs/architecture.md et docs/environnement.md sont en CRLF : détecter, convertir en `\n`, remplacer, reconvertir.
- Gros remaniement = script `.cjs` (helper `edit1.cjs` : `sub(fichier, [[ancien, nouveau]…])`, erreur si absent ou multiple, garde le CRLF) écrit avec Write ; remplacer un bloc entre deux marqueurs pour les gros morceaux ; vérifier par `tsc --noEmit`. `git mv` laisse un renommage dans l'index : le dire au chef.
- Script `.ts` du scratchpad lancé par `node x.ts` : importer le projet par URL `file:///C:/Users/User/Documents/matriochka/src/...`. Pas de `@types/node` : déclarer `process` à la main.
- Navigateur muet : `playwright-core` du cache npx (`C:/Users/User/AppData/Local/npm-cache/_npx/314abffa6aaf2cd1/node_modules/playwright-core`), `chromium.launch({ channel: 'chrome', args: ['--mute-audio'], headless: false })`, `npx vite --port 5240 --strictPort` en arrière-plan, puis le fermer (netstat -ano, taskkill //PID n //F). `?debug` expose `window.__matriochka` (`game`, `camera`, `info`). Captures dans le scratchpad.
- Écran 1280×800 : panneau « Dedans » en haut à droite (top 11 %), boutique en bas à droite (x ≥ 996, y ≥ 395) : toute nouvelle chose 3D ou HTML se vérifie par capture.

## Méthode qui a marché
- Core + test d'abord, simulateur avec les mêmes fonctions du core, puis UI ; vérifier chaque ligne de table par un script jetable AVANT de réécrire les tests.
- Refonte du core : nouveau core, script d'essai, `tsc` propre, PUIS les tests via `tests/helpers.ts` (`putAtSocle`, `putAt`, `deliverNext`, `setReadAge`, `readyToAct`). Dans un test d'établi, geler les arrivées (`game.lastDepartTick = 1e9`).
- Logique des gestes en machines à états pures (`input/gestures.ts`, `gamepad.ts`, `commandForKey`) : testables sans DOM.
- Les chiffres « à la main » d'une fiche peuvent être faux (S1 : 1 case au lieu de 3, secouer ne paie que si on allait ouvrir) : recalculer, rapporter l'écart.
- Simulateur : `npm run sim -- --only P1,P2` (≈ 8 s au lieu de 33 s) ; ne pas lancer les 100 graines de M1 hors besoin ; un ordre refusé (`busy`) doit être réessayé, pas perdu.
- Un critère comparé en moyenne sur 20 graines est dominé par la variance d'un gros lot : diagnostiquer avec `exclude` avant de conclure. Prix de l'arbre : écart entre achats ≈ prix / revenu (A3 = 2 500 donne 3 à 5 min).

## Pièges de code
- Decimal : `0 − 0` peut donner `-0` ; toute soustraction d'argent passe par `subFloorZero`. Crédit d'argent à la fin de l'animation (core).
- Test TS : après `game.phase = {...}` TypeScript rétrécit le type ; relire via une fonction.
- Étape 7 : un `glideTotal` à 0 figeait le tapis ; le premier essai d'un nouveau core tourne 40 s de jeu avant les tests. `game.painted` / `game.peekedKey` sont des accesseurs sur la poupée visée ; `closedAhead` compte la chaîne dont l'intérieur n'est pas sorti, et pas les poupées gardées au coin.
- Étape 8a : deux mains = `game.phase` + `game.phase2` (le rendu ne lit que `phase`) ; une poupée intérieure se retrouve par `slot.index`, l'appui retenu par `pendingFor`. `GUARD` existe deux fois (data/workbench.ts et tests/helpers.ts) : renommer à l'import. Le `createGame({ owned })` accepte un id hors arbre (C3a).
- Ne jamais lancer `git stash` (autres agents) ; lire `git show HEAD:fichier`. Prendre un port à soi et ne fermer que son PID.
