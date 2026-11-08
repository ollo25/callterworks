# Mémoire developpeur (Matriochka)

## Outils et environnement
- Three 0.186 : `PCFSoftShadowMap` supprimé ; utiliser `PCFShadowMap` + `light.shadow.radius`.
- Outil Write : paramètre `file_path` ; accents OK. Pas de python dans Bash. Après `prettier --write`, l'outil signale « fichier modifié » : c'est mon formatage.
- Erreur répétée (4a, 4b, M1, R2) : `cat > f <<'EOF'` avec apostrophes, accents ou backticks échoue (« unexpected EOF »). Correction : outil Write (script `.cjs` ou `.ts` dans le scratchpad) ou outil Edit (pas d'échappement : le texte est littéral, `\`` y met de vrais antislash) ; le heredoc ne sert qu'aux textes courts sans apostrophe. `node -e` avec backticks ou `\B` casse aussi. `sed 's/\`/`/'` : `\`` est une ancre GNU.
- Gros remaniement = script `.cjs` (paires [ancien, nouveau], erreur si absent ou multiple) écrit avec Write, ou une série d'Edit parallèles ; vérifier par grep et `tsc --noEmit`.
- Script `.ts` du scratchpad lancé par `node x.ts` : importer le projet par URL `file:///C:/Users/User/Documents/matriochka/src/...` (chemin `C:/` refusé).
- Navigateur muet : `playwright-core` du cache npx (`.../_npx/314abffa6aaf2cd1/node_modules/playwright-core`), `chromium.launch({ channel: 'chrome', args: ['--mute-audio'], headless: false })`, `npx vite --port 5199 --strictPort` en arrière-plan, puis le fermer (netstat -ano, taskkill //PID n //F). `?debug` expose `window.__matriochka.game` : forcer argent et `dollsPlaced` par `page.evaluate`, `page.screenshot({ path, clip })`. Captures dans le scratchpad.
- Écran 1280×800 : 1 unité de scène ≈ 95 px au socle ; panneau « Dedans » à droite (y 208–332), boutique en bas à droite : toute nouvelle chose 3D ou HTML se vérifie par capture (les cartes à gauche cachaient la file, la Grande à droite passait sous les cartes).

## Méthode qui a marché
- Core + test d'abord, simulateur avec les mêmes fonctions du core (`perform`, `buy`, `peek`, `buyGrande`), puis UI ; vérifier chaque ligne de table par un script jetable AVANT de réécrire les tests.
- Les chiffres « à la main » d'une fiche peuvent être faux (belles 24,85 écrit, 25,48 réel ; « ≈ 150 px » mesuré 130) : recalculer ou mesurer, rapporter l'écart.
- Tables de décision du simulateur paramétrées par (commande, peinte) et mises en cache (`tableFor`) ; la table reproduit les chiffres des fiches (non-régression). Pour une chaîne à l'échelle (Grande) : valeurs de la table × échelle, couche 1 = max(prix payé, ouvrir × échelle).
- Comptabilité « pièces gagnées » avec une mise (Grande) : la mise reste dans `spent` à l'achat, en sort à la fin de la chaîne ; sinon la mise gonfle les pièces gagnées, ou une Grande en cours à 15:00 fausse tout.
- Un critère comparé en moyenne ou en médiane sur 20 graines est dominé par la variance d'un gros lot (une graine à −93 554 sur P6 dorées) : diagnostiquer avec une série `exclude: ['grande']` avant de conclure.
- Poupée en approche : ligne droite du bord gauche à la place libre, même lissage que la file. Points d'ancrage HTML : le rendu expose des points monde, `main.ts` les projette (`ndcOf`), l'interface les place par `transform`.

## Pièges de code
- Decimal : `0 − 0` peut donner `-0` ; toute soustraction d'argent passe par `subFloorZero`. Crédit d'argent à la fin de l'animation (core).
- Test TS : après `game.phase = {...}` TypeScript rétrécit le type ; relire via une fonction (`const now = (): Game['phase'] => game.phase`).
- Locks de boutique : les tests qui achètent un article doivent poser `game.dollsPlaced` (`SHOP.find(...).unlockDolls`).
- Limite connue du simulateur : `exclude` laisse l'article dans les 3 cartes visibles (la série « sans X » se bloque). Non corrigé, signalé.

## Étape 5 R3 (pièces espérées)
- Erreur : `git stash` pour comparer à l'ancien code alors que d'autres agents écrivent dans le dépôt : le `pop` a échoué (journal modifié entre-temps). Correction : restauré à la main ; ne jamais stasher, lire `git show HEAD:fichier`.
- Erreur : E de la Grande suivant la valeur de ce que la loupe montre (lettre de la fiche) garde tout le tirage ; correction : E += gain espéré de la charge (moyenne exacte sur les contenus possibles, peinture comprise), documenté comme écart à la fiche.
- Méthode : fonctions de politique exportées avec un contexte explicite (`ToolContext`) pour tester la réserve sans lancer une partie ; test d'une seule graine en pièces réelles = piège (loterie de la Grande) : comparer en pièces espérées ou `exclude: ['grande']`.
- `node fichier.cjs` : chemin `C:/...` (pas `/c/...`) ; les ports 5199/5201 sont pris par d'autres agents : prendre 5230 et ne fermer que son PID.

## Révision 3 (corrections relecteur)
- Constantes de réserve/limite : `SIM_PROGRESS.grandeReserveCount` (nom distinct de la fonction `grandeReserve` de progress.ts), `PROGRESS_CRITERIA.expectedBiasStdErrors`. `npm run sim` n'a aucune option (24 s) ; sortie → fichier dans `$TEMP`, puis sed/grep. Une commande composée avec `rm -rf` a été refusée : ne pas contourner, comparer aux chiffres fournis.
- Tests de critères : `Suite` factice via `as unknown as Suite` avec seulement `reports: [{ grandes }]`.
