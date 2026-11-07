# Mémoire developpeur (Matriochka)

- Three 0.186 : `PCFSoftShadowMap` supprimé ; utiliser `PCFShadowMap` + `light.shadow.radius`.
- Outil Write : paramètre `file_path` (pas `path`) ; Write fonctionne avec accents, pas de heredoc. Pas de python dans Bash (introuvable) : utiliser sed ou Edit.
- Playwright MCP n'écrit les captures que dans le dossier du projet (`.playwright-mcp/`, ignoré par git).
- Serveur Vite lancé en arrière-plan : le fermer à la fin (netstat -ano pour le PID, taskkill //PID n //F).
- `npx prettier --check .` : passe en entier à l'étape 1 ; lancer `prettier --write` sur mes fichiers avant de conclure.
- Méthode qui a marché : `git rm` par liste explicite, puis réécrire les fichiers gardés ; `npm install --package-lock-only` après renommage du paquet.
- Étape 1 : tests d'abord (3 fichiers core), puis code ; les 88 tests sont passés du premier coup. Vérifier le rendu avec `browser_run_code_unsafe` (captures `clip` en boucle + `page.evaluate` sur `window.__matriochka.game` via `?debug`).
- Crédit d'argent à la fin de l'animation (core), pas à l'action : l'UI n'a pas besoin d'un compteur « affiché » séparé.
- Écran 1280×800 : 1 unité de scène ≈ 95 px au socle ; la file de 3 doit tenir entre x = −6 et −2 (sinon la 3e sort de l'écran).
- Après `prettier --write`, l'outil prévient que les fichiers ont changé : c'est mon propre formatage, pas un tiers.
- Révision 1 : modifier un fichier avec `node -e` (pas de backticks dans le texte : bash les exécute) ou l'outil Edit ; vérifier ensuite par grep.
- Poupée en approche : position = ligne droite du bord gauche à la place libre, passée dans le même lissage que la file (pas de saut quand la file change).
- Erreur : `node -e "..."` avec backticks ou `\B`/`\d` dans le texte perd les antislash et exécute les backticks. Correction : écrire un script `.cjs` dans `$TEMP` par heredoc entre guillemets (`<<'EOF'`) puis `node "$TEMP/x.cjs"`.
- Révision 2 : tester une fenêtre courte (0,15 s) = `window.dispatchEvent(new KeyboardEvent('keydown', {code:'Space'}))` dans un `requestAnimationFrame` de `page.evaluate` (pas d'aller-retour Playwright). `?debug` expose `camera` pour projeter les points et mesurer des pixels.
- Les chiffres en pixels d'une fiche (« ≈ 150 px ») sont des calculs à la main : le mesuré donnait 130 px (caméra inclinée). Toujours mesurer et rapporter l'écart.
- Test TS : après `game.phase = {...}` TypeScript rétrécit le type ; relire via une fonction (`const now = (): Game['phase'] => game.phase`).
