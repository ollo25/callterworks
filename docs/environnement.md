# Environnement de développement (faits vérifiés)

Ce fichier ne contient que des faits **vérifiés**, avec leur date et la façon dont ils ont été vérifiés.
Toute session qui vérifie ou change quelque chose sur l'environnement met ce fichier à jour.
Une information non vérifiée n'a rien à faire ici : elle va dans « À vérifier ».

## Machine

| Élément        | Valeur                               | Vérifié le | Comment                                                |
| -------------- | ------------------------------------ | ---------- | ------------------------------------------------------ |
| Système        | Windows, x64                         | 2026-10-26 | infos de l'appareil (app Claude desktop)               |
| Dossier du jeu | C:\Users\User\Documents\matriochka (ex-`clatterworks`, renommé le 2026-11-07) | 2026-11-07 | `git rev-parse --show-toplevel` → `C:/Users/User/Documents/matriochka` ; `ls C:/Users/User/Documents` ne liste plus `clatterworks` (lancé par Claude Code, Git Bash) |
| Terminal       | Windows PowerShell                   | 2026-10-26 | sortie collée par l'utilisateur                        |

## Outils installés

| Outil                       | Version            | Vérifié le | Comment                                                                     |
| --------------------------- | ------------------ | ---------- | --------------------------------------------------------------------------- |
| Node.js                     | v24.22.1           | 2026-10-26 | `node -v` dans PowerShell                                                   |
| npm                         | 11.19.1            | 2026-10-26 | `npm -v` dans PowerShell                                                    |
| Git                         | 2.47.1.windows.1   | 2026-10-26 | `git --version` dans PowerShell                                             |
| Claude Code                 | 2.1.310            | 2026-10-26 | affiché dans l'en-tête de la session Claude Code (relevé par l'utilisateur) |
| TypeScript exécuté par Node | natif (pas de tsx) | 2026-10-26 | `node src/sim/simulate.ts` affiche sa sortie avec Node v24.22.1             |

- 2026-10-26 : `node src/sim/simulate.ts` **échoue** dès que le fichier importe `core/` avec des imports relatifs sans extension (`'../core/state'`) : `ERR_MODULE_NOT_FOUND` sous Node v24.22.1 (sortie de `npm run sim` collée par l'utilisateur).

- 2026-10-26 : avec tous les imports relatifs en `.ts`, `npm run sim` (Node v24.22.1) exécute `core/` ; `npm test` (63), `npm run lint`, `npm run build`, `npx prettier --check .` passent sous Windows (sortie collée par l'utilisateur).

- 2026-10-26, étape 8 : `npm test` (72), `npm run lint`, `npm run build` passent sous Windows (sortie collée par l'utilisateur). Le build avertit d'un fichier JS de 630 kB (> 500 kB) : avertissement seulement.
- 2026-10-26 : `npm run dev` sert le jeu sur `http://localhost:5173/` (Vite 8.3.5, sortie collée par l'utilisateur).

- 2026-10-26, étape 8 : `/?balls=1000` tourne à 60 i/s stables (6 relevés sur 6 s) dans Chrome, page 1920×937, devicePixelRatio 1, affichage à 60 Hz (mesuré avec requestAnimationFrame) ; aucune erreur console sur `/?layout=3`. Mesuré par Claude via l'extension Claude in Chrome. Le compteur est plafonné par la fréquence de l'écran : la marge au-delà de 60 i/s n'est pas mesurée.
- 2026-10-26, étape 8b : dans le conteneur cloud de Claude, Node v22.23.4 exécute `npm run sim` (TypeScript natif) ; test (80), lint, build, prettier passent sur une copie du projet (`npm ci`). `vite preview` + Playwright : page chargée sans erreur avec `/?speed=3&g=50&layout=3` ; `?speed=abc` est ignoré avec un avertissement. Validation sous Windows à faire par l'utilisateur.
- 2026-10-26, étape 8b : `npm test` (80), `npm run lint`, `npm run build`, `npx prettier --check .`, `npm run sim` passent sous Windows (sortie collée par l'utilisateur) ; résultats du simulateur identiques au conteneur cloud.

- 2026-10-26, étape 9 : dans la VM Linux de l'app desktop, `npx vitest run` échoue dans le dossier du jeu (`Cannot find module '@rolldown/binding-wasm32-wasi'` : `node_modules` installé sous Windows). Vérifié en le lançant. Pré-vérification faite dans le conteneur cloud (`npm ci` puis test (90), lint, build, prettier, sim ; Playwright 1280×800 sur `vite preview`).
- 2026-10-26, étape 9 : `npm run lint` et `npm run build` passent sous Windows (sortie collée par l'utilisateur ; build : avertissement 642 kB > 500 kB, sans gravité). `npm test` (90) passe sous Windows (sortie collée par l'utilisateur).
- 2026-10-26, étape 9b : pré-vérification dans le conteneur cloud : test (94), lint, build, prettier, sim ; Playwright sur `vite preview` sans erreur console.
- 2026-10-26, étape 9b : `npm test` (94), `npm run lint`, `npm run build`, `npm run sim` passent sous Windows ; résultats du simulateur identiques au conteneur cloud (sortie collée par l'utilisateur).
- 2026-10-26, étape 10 : pré-vérification dans le conteneur cloud : test (121), lint, build, prettier, sim ; Playwright 1280×800 sur `vite preview` (police min 12 px, aucune erreur console hors messages « GPU stall » du pilote WebGL logiciel du conteneur). Validation sous Windows à faire par l'utilisateur.
- 2026-10-26, étape 10 : sous Windows, test, lint, build, prettier, sim et `npm run dev` fonctionnent (confirmé par l'utilisateur).
- 2026-10-26 : si un `npm run dev` tourne déjà, Vite prend le port suivant (5174, 5175…) et l'affiche (sortie collée par l'utilisateur).
- 2026-10-26, étape 11 : pré-vérification dans le conteneur cloud : test (125), lint, build, prettier, sim ; Playwright 1280×800 sur `vite preview` sans erreur de page. Le son n'a pas été écouté (impossible dans le conteneur). Validation sous Windows à faire par l'utilisateur.
- 2026-10-27, étape 11 : sous Windows, test (125), lint, build passent ; `npx prettier --check .` signale 8 fichiers hors `src/` (.claude/agents/*.md, .claude/statusline.mjs, CLAUDE.md, docs/journal/etape-00-a-11-historique.md, docs/plan.md). Chrome 156 installé (`channel: 'chrome'`) : `playwright-core` installé dans le dossier temporaire (pas dans le projet) pilote Chrome ; `OfflineAudioContext` y rend la vraie classe `Sfx` (via Vite dev, import de `/src/audio/sfx.ts`). `/favicon.ico` renvoie 404 (seule erreur console). Vérifié en le lançant.
- 2026-10-27, étape 12 : Playwright force `document.hasFocus()` à vrai (même avec une 2e fenêtre ; `Emulation.setFocusEmulationEnabled` false sans effet). Pour mesurer sans focus et onglet caché : lancer `chrome.exe --remote-debugging-port=9333 --user-data-dir=<temp>` soi-même et le piloter en CDP brut (WebSocket de Node 24) ; 2e fenêtre `Target.createTarget {newWindow:true}` + `Target.activateTarget` => `hasFocus()` faux, `hidden` faux ; nouvel onglet dans la même fenêtre => `document.hidden` vrai. CPU par processus : `SystemInfo.getProcessInfo` (cpuTime cumulé). Écran de la machine : 1920×1080, rAF à 165 Hz (mesuré : limite illimitée = 165 i/s). Scripts dans le dossier temporaire de session.
- 2026-10-27, étape 13 : machine AMD Ryzen 5 5600 (6 coeurs), AMD Radeon RX 6800 (Get-CimInstance Win32_Processor / Win32_VideoController ; un adaptateur Parsec Virtual Display aussi listé). Chrome lancé seul en CDP (script load.mjs, fenêtre 1280×800 via Emulation.setDeviceMetricsOverride) : `hasFocus()` vrai. Temps d'image mesuré en crochetant `WebGLRenderingContext.clear` (une fois par rendu). `npm test` 145, lint, build, prettier passent.

- 2026-10-27, étape 13b : mesure à l'écran en CDP : `WebGLRenderer.render` est une méthode d'instance (absente du prototype), donc non crochetable ; on crochète `Scene.prototype.updateMatrixWorld` et `PerspectiveCamera.prototype.updateMatrixWorld` via `import()` de l'URL `deps/three.js` de Vite dev (même instance que l'app). Si un autre agent modifie `src/`, Vite recharge la page (HMR) et perd les crochets : il faut détecter et recommencer. `npx vite --port N --strictPort` lance un dev sur un port choisi.

- 2026-10-30, étape 20 (branche rube-goldberg) : sous Windows, dans un script lancé par l'outil Bash (Git Bash), un `python - <<'PY'` ou `cat <<'EOF'` dont le texte contient des apostrophes et des accents peut échouer (« unexpected EOF while looking for matching `'` ») ; l'outil Write n'a pas ce défaut (vérifié en le lançant). `cat > /dev/null` sans entrée attend indéfiniment. `npx vite --port N --strictPort` + Playwright (MCP) : la page charge, seules erreurs console : `favicon.ico` 404 et un avertissement du compilateur de shaders (X4122). Playwright n'écrit les captures que dans le dossier du projet ou `.playwright-mcp`.
- 2026-10-30, étape 20 : `npx prettier --check .` signale 4 fichiers de docs (concept.md, decisions.md, plan.md, retours-phase-1.md), non modifiés par cette étape.

- 2026-10-30, étape 22 : mesure de sonie = ouvrir `http://localhost:<port Vite>/tests/audio/loudness.html` (Vite dev, Chrome ou Playwright) : rend chaque son avec `OfflineAudioContext` (même code que le jeu), affiche crête et sonie (RMS maximal sur 0,4 s) et le verdict ; résultat aussi dans `window.__loudness`. Mesuré : écart 1,28 dB, crête max −8,28 dBFS (volume général 0,7). Le `DynamicsCompressorNode` ajoute un gain de rattrapage (un son faible peut dépasser son niveau d'entrée) : toujours mesurer après le limiteur. Appels de rendu (`renderer.info.render.calls`, affichés par `?debug`) : 28 au départ, 75 pour 3 étages 6×6 pleins (`?debug&fill`) ; 60 i/s à 1280×800 dans Chrome sous Playwright (écran 60 Hz du navigateur piloté). `BufferGeometryUtils.mergeGeometries` existe dans three 0.186 (`three/examples/jsm/utils/BufferGeometryUtils.js`). Playwright MCP : `page.screenshot({ path })` accepte un chemin dans le dossier du projet.

- 2026-10-31, étape 25 (captures animées) : `ffmpeg` absent du PC (`which ffmpeg` et `where.exe ffmpeg` ne trouvent rien). L'enregistrement vidéo de Playwright (`recordVideo`) échoue : « Executable doesn't exist … ms-playwright\ffmpeg-1011\ffmpeg-win64.exe », il demande `npx playwright install ffmpeg` (téléchargement, non fait). Pillow 12.3.0 (Python) est installé : GIF animé fait avec des captures `page.screenshot({ path, type: 'jpeg' })` en boucle (≈ 27 images/s à 1280×720, mesuré), assemblées par un script Pillow (redimensionnement 960×540, 256 couleurs, 15 images/s). Dans `browser_run_code_unsafe` : `require`, `import()` et `process` ne sont pas disponibles, `fetch` et `Buffer` le sont ; écrire des fichiers = `page.screenshot({ path })` dans le dossier du projet. GIF produits : 6,2 Mo et 5,9 Mo. Un serveur local de réception de fichiers et `rm -rf` sur des dossiers ont été refusés par le contrôle de permissions de la session.
- 2026-10-31, étape 25 : paramètres d'essai `?clean` (cache l'interface), `?follow` (caméra qui suit dès le départ), `?machine=N` (0 courte, 1 longue, 2 six mécanismes, 3 fourche + porte ET, 4 grande à 3 étages), `?cam=x,y,z,tx,ty,tz`, `?coins=N`, `?fill`, `?debug`.
- 2026-11-07 : dans Git Bash (outil Bash de Claude Code), `TZ=Europe/Paris date` affiche l'heure **UTC** (« GMT ») : le fuseau n'est pas reconnu. `date -d @<secondes>` sans TZ donne l'heure locale du PC (= heure de Paris, UTC+1 en novembre). Vérifié en comparant `date -u`, `TZ=Europe/Paris date` et `date`.

## Kit d'agents et de skills (.claude/)

- 2026-11-07 : les 9 fichiers de `.claude/agents/` et les 7 `SKILL.md` de `.claude/skills/` ont été lus par Claude Code. Champs comparés aux pages officielles https://code.claude.com/docs/en/sub-agents et https://code.claude.com/docs/en/skills (lues le 2026-11-07 par un sous-agent web-fetch) :
  - Agents : `name`, `description` (obligatoires), `tools`, `disallowedTools` (chaîne séparée par des virgules acceptée), `model` (`sonnet`, `opus`, `haiku` valides), `effort` (`high` valide), `memory` (`project` valide, stockée dans `.claude/agent-memory/<agent>/`), `skills` (liste ; contenu complet injecté au démarrage du sous-agent), `color` (pink, purple, blue, green, cyan, red, orange, yellow valides). Tous reconnus. Selon la doc, un champ inconnu est ignoré sans erreur.
  - Skills : `name`, `description`, `user-invocable: false` reconnus (`false` = caché du menu `/`, Claude peut toujours l'invoquer). Seul `disable-model-invocation: true` empêche le préchargement dans un sous-agent ; aucun skill ne l'utilise.
  - Les 7 skills cités dans les agents existent : design-incremental, direction-artistique, mesure-et-preuve, revue-joueur, sensation-de-jeu, son-synthese, threejs-artisan (`ls .claude/skills`).
  - Écart de contenu (hors frontmatter) : `relecteur.md` cite `physics/`, absent de CLAUDE.md.
  - `.claude/settings.json` : la barre d'état pointe vers `C:/Users/User/Documents/matriochka/.claude/statusline.mjs` ; `.claude/usage.json` est écrit (lu le 2026-11-07, `updatedAt` à 10 s de l'heure système).

## Étape 0 (2026-11-07, branche matriochka)

- `PCFSoftShadowMap` est supprimé dans three 0.186.1 (`WebGLShadowMap.js` : avertit et utilise `PCFShadowMap`, constante marquée obsolète depuis r186) ; la douceur de l'ombre se règle avec `light.shadow.radius`, lu par le shader PCF (`shadowmap_pars_fragment.glsl.js`). Vérifié en lisant `node_modules/three/src`.
- `npm uninstall @dimforge/rapier3d-compat` a réussi ; `package-lock.json` garde `@dimforge/rapier3d-compat` 0.12.0 comme dépendance imbriquée de `@types/three` (types seulement). `npm audit` signale une alerte modérée (minimatch via eslint 10), antérieure à l'étape ; non traitée.
- Dans l'outil Bash des agents, `npx vite --port 5199 --strictPort` lancé en arrière-plan sert la page ; Playwright (plugin) la charge : 1 appel de rendu (`renderer.info.render.calls`), aucune erreur console (après ajout d'une icône `data:,` : sans elle, `/favicon.ico` renvoie 404). Les captures Playwright doivent être écrites dans le dossier du projet (`.playwright-mcp/`).

## Étape 1 (2026-11-07, branche matriochka)

- `npm test` (88), `npm run lint`, `npx tsc`, `npm run build` (avertissement : fichier JS de 614 kB > 500 kB), `npx prettier --check .` et `npm run sim` (≈ 1,3 s, Node v24.22.1) passent sous Windows (lancés par l'agent développeur).
- `LatheGeometry`, `CircleGeometry`, `TorusGeometry` et `mergeGeometries` (`three/examples/jsm/utils/BufferGeometryUtils.js`, types dans `@types/three`) fonctionnent avec three 0.186.1 : fusion lathe + disque vérifiée à l'écran (Chrome via Playwright).
- Playwright (plugin) : `browser_run_code_unsafe` avec `page.keyboard.press`, `page.screenshot({ clip })` et `page.evaluate` pilote la page ; une capture prend ≈ 25 à 50 ms de jeu (1 à 2 ticks), donc une ouverture de 20 ticks se découpe en ≈ 16 à 40 captures. Un `python`/`python3` lancé depuis l'outil Bash affiche « Python est introuvable » (raccourci du Microsoft Store) : ne pas compter dessus.
- Mesure de rendu à l'étape 1 : 21 appels au repos, 23 au plus pendant une ouverture avec pièces, mémoire three stable (8 géométries, 3 textures), 60 i/s demandés (rAF à ≈ 160 Hz sur la machine, rendu limité par `pace`).

- 2026-11-07, étape 1 révision 2 : `npm test` (137), `npm run lint`, `npx tsc --noEmit`, `npm run build` (avertissement 620 kB > 500 kB), `npx prettier --check .` et `npm run sim` passent sous Windows (lancés par l'agent développeur). Playwright 1280×800 sur `npx vite --port 5199 --strictPort` (`?debug&seed=289`) : 0 erreur et 0 avertissement console ; un `KeyboardEvent('keydown', { code: 'Space' })` envoyé à `window` depuis `page.evaluate` déclenche l'action (les touches du jeu écoutent `window`), ce qui permet de viser une fenêtre de 0,15 s sans la latence des allers-retours Playwright. Poupée posée mesurée à l'écran (projection avec `camera` exposée par `?debug`) : 130, 129, 127, 126, 125 px aux couches 1 à 5 ; pastilles 10,7 à 10,9 px.

## Réglages faits

- 2026-10-26 : `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` exécuté dans PowerShell. Avant, `npm` échouait (« l'exécution de scripts est désactivée »). Après, `npm -v` fonctionne.

## Règles de travail établies

- Le code et les fichiers du jeu se travaillent depuis l'**application Claude desktop** (dossier connecté), jamais depuis claude.ai dans le navigateur, qui n'a pas accès aux fichiers du PC.
- Les commandes npm et git s'exécutent **sous Windows** (Claude Code dans PowerShell), pas dans la VM Linux de l'app desktop : `node_modules` contient des paquets propres au système, et la VM ne peut pas supprimer de fichiers dans le dossier (git y laisse des fichiers .lock).
- Git : identité (`user.name`, `user.email`) définie (vérifié le 2026-10-26 par l'utilisateur avec `git config` dans PowerShell).
- 2026-11-07 : les mentions de `clatterworks` ci-dessous désignent le même dossier avant son renommement en `matriochka` ; même dépôt, historique intact (`git log` montre les commits de Clatterworks).
- **Dépôt du jeu initialisé** le 2026-10-26 : `git init -b main` dans `clatterworks`, puis `git rev-parse --show-toplevel` → `C:/Users/User/Documents/clatterworks`.
- Le `.git` de C:\Users\User ne suit pas `Documents/` (vérifié le 2026-10-26 : le `git status` de début de session, lancé depuis `clatterworks` avant le `git init`, listait `Documents/` comme non suivi, `?? ../`).
- **Dépôt Git dans C:\Users\User** (vérifié le 2026-10-26 avec `git -C $env:USERPROFILE status`) : branche `main`, relié à un dépôt distant `origin`, aucun fichier du dossier personnel suivi en dehors de ce qui est déjà commité ; `Documents/`, `.ssh/` et le reste apparaissent comme non suivis. Conséquences :
  - Dans un dossier sans son propre dépôt, git remonte jusqu'à ce dépôt. Le **premier** git du jeu doit donc être `git init` dans `clatterworks`, avant toute autre commande git.
  - Ne **jamais** lancer `git add .` depuis C:\Users\User : cela ajouterait tout le dossier personnel, y compris `.ssh/`, à un dépôt qui a un distant.
- 2026-10-26 : `npm ci` dans une copie du projet dans la VM Linux (hors du dossier) n'a pas fini en 180 s, limite d'une commande (vérifié en le lançant). Vérifications npm : sous Windows.
- 2026-10-26 : une copie du projet dans le conteneur cloud de Claude (`npm ci` puis test, lint, build, prettier) a donné les mêmes résultats que Windows à l'étape 4 (41 tests). Pré-vérification possible, mais la validation reste sous Windows.
- Syntaxe PowerShell : variables d'environnement en `$env:NOM` (par exemple `$env:USERPROFILE`), pas `%NOM%`.

## À vérifier

- 2026-10-26 : pendant l'étape 1, un programme non identifié a réécrit `src/core/numbers.ts`, `tests/numbers.test.ts` et `docs/decisions.md` (`\u00A0` remplacé par le caractère, fins de ligne CRLF). Disparu ensuite. Si ça revient : vérifier quels éditeurs sont ouverts sur le dossier.
- Origine et utilité du dépôt Git de C:\Users\User (`git -C $env:USERPROFILE remote -v` et `git -C $env:USERPROFILE log --oneline -5`). Décision de le garder ou non : à l'utilisateur.

## Étape 2, propositions de style (2026-11-07, branche matriochka)

- `?style=1..4` (ou l'identifiant `bois`, `papier`, `laque`, `argile`) choisit un style d'essai ; sans paramètre : gris de l'étape 1. Vérifié en chargeant `npx vite --port 5199 --strictPort` dans Playwright 1280×720, `?debug&seed=8` : 0 erreur console par style ; `laque` (matière `MeshPhysicalMaterial`) affiche un avertissement du compilateur de shaders (X4122, pilote Windows), sans effet visible.
- `py` (lanceur Windows) exécute Python avec Pillow 12.3.0 depuis l'outil Bash (`python` et `python3` non). Une sortie Node redirigée vers un fichier depuis Git Bash est en cp1252 (accents abîmés) : ne pas passer de texte accentué par ce canal.
- `RoomEnvironment` + `PMREMGenerator` (three 0.186.1) fonctionnent en code, sans image. `taskkill //PID <pid> //F` arrête le serveur Vite lancé en arrière-plan (PID trouvé avec `netstat -ano`).
- `npm test` (137), `npm run lint`, `npm run build` (avertissement 500 kB), `npx prettier --check .` passent. Rendu : 23 appels de rendu en gris au repos.
