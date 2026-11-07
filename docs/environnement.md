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
- **Navigateur toujours muet (règle de l'utilisateur, 2026-11-07)** : tout navigateur lancé par un agent (Playwright, Chrome en CDP ou autre) l'est avec `--mute-audio`. Mesures de son uniquement par `OfflineAudioContext`, jamais à voix haute. Seule exception : `tests/audio/ecoute.html`, ouverte par l'utilisateur.
  - Serveur MCP du projet `playwright-muet` (`.mcp.json`) : `npx -y @playwright/mcp@0.0.84 --config .claude/playwright-muet.json`, fichier qui passe `browser.launchOptions.args: ["--mute-audio"]`. Vérifié le 2026-11-07 : `--config` existe (`npx @playwright/mcp@latest --help`) et `launchOptions?: playwright.LaunchOptions` figure dans `config.d.ts` du paquet 0.0.84 (cache npx).
  - Non vérifié : que le serveur applique bien l'option. Il ne démarre qu'après redémarrage de Claude Code et approbation du `.mcp.json` ; vérifier ensuite en ouvrant `chrome://version` (ligne de commande) avec `mcp__playwright-muet__browser_navigate`.
  - Les navigateurs Playwright des plugins (`plugin_playwright_playwright`, `@playwright/mcp@latest` sans option ; `plugin_parallax-threejs_playwright-mcp`, `--headless` seulement) ne sont pas lancés avec `--mute-audio` : ne pas les utiliser. Le 2026-11-07, l'ingenieur-son a joué des sons à voix haute dans le premier (page d'écoute, ~50 s de jeu) avant la règle ; fermé ensuite.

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

## Étape 3, sons (2026-11-07, agent ingenieur-son)

- `curl` vers kenney.nl renvoie **403 Forbidden** (page HTML nginx). `WebFetch` lit les pages (licence « Creative Commons CC0 » sur les 3 packs) mais ne donne pas le lien du zip. Téléchargement réussi avec Playwright (plugin) : ouvrir la page du pack, puis dans `browser_run_code_unsafe` `page.waitForEvent('download')` + clic sur `#donate-text` (« Continue without donating… », lien officiel du site) ; le fichier arrive dans `.playwright-mcp/kenney-<pack>.zip` (ce dossier est ignoré par eslint). `unzip` existe dans Git Bash. Les packs sont en `.ogg` (casino 57 fichiers, impact 132, interface 102) ; `ffmpeg` et `sox` absents (`which`), donc aucun re-découpage : les fichiers retenus sont copiés tels quels dans `public/audio/` (Chrome 156 décode l'ogg : `decodeAudioData` a réussi sur les 30 fichiers).
- **Mesure de sonie** (remplace l'ancienne méthode, dont la page a été supprimée avec Clatterworks) : ouvrir `http://localhost:5173/tests/audio/loudness.html` (Vite dev ; `npm run dev` écoute sur `[::1]:5173`, vérifié avec `netstat`). Rend chaque son avec `OfflineAudioContext` et le même moteur que le jeu (`src/audio/engine.ts`), après le limiteur ; résultat dans `window.__loudness` (familles, sons, fichiers). Sonie = RMS maximal sur 0,4 s glissantes, en dBFS : **ce n'est pas du LUFS**.
- **Piège vérifié** : dans un `OfflineAudioContext` neuf, un son qui démarre à t = 0 est écrasé d'environ 14 dB par le `DynamicsCompressorNode` (impact bois de crête −4,2 dBFS → −18 dBFS en sortie, quels que soient threshold, knee, ratio testés ; démarré à t = 0,2 s : −2,5 dBFS, soit +1,7 dB de gain de rattrapage). La mesure démarre donc les sons à 0,25 s (`LOUDNESS.leadInSeconds`). Le gain d'égalisation des fichiers se calcule **avant** le limiteur (volume général seul), pas après.
- Les sources Kenney sont normalisées à ≈ −1 dBFS de crête avant le volume général (−4,2 après ×0,7).
- Un `AudioContext` créé hors geste utilisateur n'est pas testé ici : `playCue` appelle `resume()` si le contexte est suspendu. Non vérifié : le démarrage réel après un clic dans le jeu (à vérifier une fois le son branché).
- `npm test` (141), `npm run lint`, `npx prettier --check` sur les fichiers audio passent. `npx tsc --noEmit` n'a pas d'erreur dans `src/audio`, `src/data/audio.ts`, `tests/audio` ; il signale `maxCoins` absent de `FEEL` dans `src/render/board.ts` (travail en cours de l'agent sensation, hors son).

## Étape 3, sensation (2026-11-07, branche matriochka)

- `?debug&seed=N` expose aussi `juice` (`getIntensity`, `setIntensity`, `subscribe`) et `events` (200 derniers événements de sensation avec l'instant en secondes de jeu). `?shake=0..1` et `?flash=0..1` règlent l'accessibilité ; une valeur invalide est ignorée avec un avertissement. Mesuré (Playwright, treasure graine 71, ouvertures enchaînées) : `shake=0&flash=0` → caméra immobile (|x| max 0), éclair 0, compteur à l'échelle 1 ; défaut → |x| max 0,04, éclair 0,32, compteur ×1,29 ; 0,5 → moitié.
- Graines utiles (première poupée, tout ouvrir) : 12 (pièces, 5), 20 (vide à la couche 1), 18 (poupée puis 9 pièces), 101 (cœur : 50 pièces), 1 (cœur vide), 71 (cœur : trésor de 160). Trouvées avec `drawDoll`.
- Les captures Playwright prennent 30 à 50 ms de temps réel chacune et le jeu avance de 0,6 à 1 tick par capture : une ouverture de trésor (48 ticks) se filme en ≈ 75 images, sans GIF. `py` + Pillow assemblent une planche (6 planches dans docs/gifs/etape-03-*.png).
- Mesures de rendu : 60 i/s du jeu pendant les ouvertures, 17 à 23 appels au repos, 27 au plus (trésor) ; `renderer.info.memory.geometries` passe de 10 à 12 en 45 s de jeu continu (premiers affichages des variantes de pastilles et des objets de sensation) puis reste à 12 sur les 20 dernières secondes ; textures 4 stables. Non vérifié : un plateau plus long que 45 s.
- Les heredocs Bash avec apostrophes et accents échouent encore (« unexpected EOF ») : écrire le script avec l'outil Write puis le lancer.

## Étape 3, sons branchés dans le jeu (2026-11-07, agent ingenieur-son)

- `src/audio/gameAudio.ts` (appelé par `src/main.ts` : `bindGameAudio((l) => juice.subscribe(l))`) : `initAudio` au premier `pointerdown` ou `keydown` ; événements → sons : openStart→shake, impact→open, sell→sell, reveal trésor→treasure, emptyLand→empty, boutons (`pointerdown` sur un `<button>`)→click. Pièces ordinaires : au plus `GAME_AUDIO.coinTicksMax` (6) petits sons d'arrivée par vague (un `coinHit` sur `ceil(count/6)`, jamais le dernier) puis un son gradué par le montant à `coinsArrived`. Trésor : aucun son d'arrivée (la cascade est dans `treasure`).
- Vérifié sur `http://localhost:5173/?debug&seed=289` (Playwright, clic puis ~70 appuis, 49 s) : `AudioContext` démarre (temps du contexte 0,82 s → 57 s, 1er son joué à 0,82 s), 0 erreur et 0 avertissement console. Journal `window.__matriochka.cues` (200 derniers sons) : 36 shake, 35 open, 8 empty, 1 treasure, 18 petits sons de pièce + 6 sons gradués (valeurs 4 à 8, palier léger) pour 7 `coinsArrived` ; le trésor a eu 1 seul son `treasure` et aucun son de pièce (la partie compte 70 `coinHit` au total). Le clic de bouton a ajouté exactement 1 `click`. Les appuis clavier ne jouent pas `click`.
- Mesure des chevauchements (page `loudness.html`, tableau « Scénarios », 6 graines) : ouverture de trésor (shake+open+treasure) sonie −23,2 dBFS, crête −3,7 ; ouverture de pièces avec 6 petits sons et un gros −23,8, crête −1,4 ; 6 gros sons de pièce à 0,2 s −23,3, crête −1,3 ; pire cas naïf (40 sons de pièce à 0,03 s, 6 voix max) −21,6, crête −2,0 (≈ 6 dB plus fort qu'un son seul). Toutes les crêtes < −1 dBFS.
- Non vérifié : si un vrai utilisateur entend les premiers sons après un clic (le chargement des 30 fichiers se fait au premier appui ; un tout premier appui peut donc être muet). À écouter.

## Étape 3, preuves du testeur (2026-11-07)

- **Mode muet prouvé** : `playwright-core` 1.65.0-alpha se trouve dans le cache npx (`C:\Users\User\AppData\Local\npm-cache\_npx\9833c18b2d85bc59\node_modules`), importable par `createRequire` depuis un script du dossier temporaire de session. `chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })` : `chrome://version` affiche Chrome 156.0.8078.80 et sa ligne de commande contient `--mute-audio` (vérifié en lisant la page avant d'ouvrir le jeu ; ce lancement est aussi `--headless`). Non vérifié : le serveur MCP `playwright-muet`.
- Captures `page.screenshot({ type: 'jpeg' })` en boucle à 1280×720 en Chrome headless : ≈ 38 à 40 images/s, pendant que le jeu tourne à 60 i/s ; GIF Pillow (`py`) 960×540, 128 couleurs, une image toutes les 50 ms : 3,3 à 6,0 Mo pour 4,2 à 5 s. Pilote en page : `setInterval` qui envoie `KeyboardEvent('keydown', { code: 'Space' })` à `window` 250 ms après chaque `phase.kind === 'choice'`.
- `?debug` n'ajoute aucun élément à l'écran (expose seulement `window.__matriochka`) : on peut filmer avec `?debug`.
- Mesures (graines 71, 101, 12, 18, 1, 289, 12 s ou 60 s) : 59,7 à 59,9 i/s ; appels de rendu 15 à 23 au repos, 29 au plus (ouverture) ; géométries 8 ou 9 → 15 en 12 s puis 15 à 60 s, textures 4 ; 0 erreur et 0 avertissement console ; tailles de police du DOM visible 13 à 28 px ; secousse de caméra (|x| max) : poupée 0,009 à 0,010, pièces 0,015 à 0,023, trésor 0,057, vide 0. `AudioContext` : `cues[0].time` 0,13 s, dernier 58,9 s sur 60 s (contexte en marche, navigateur muet).

## Ton général des sons (2026-11-07, agent ingenieur-son)

- Mesure spectrale ajoutée à `tests/audio/loudness.html` (FFT 2048, Hann, énergie sur le rendu hors ligne après le limiteur) : part d'énergie > 4 kHz (brute et pondérée A), centroïde, bandes par fichier ; résultats dans `window.__loudness` (`cues[].highSharePct`, `highShareAPct`, `centroidHz` ; `files[].bands` ; `tones` = tous les préréglages). La page prend ≈ 77 s à s'afficher. Mesure lancée avec `playwright-core` (cache npx) en `channel: 'chrome'` et `--mute-audio` relu dans `chrome://version` (vérifié). Le serveur MCP `playwright-muet` n'était pas disponible dans cette session.
- Ton : préréglages A à D dans `TONE_PRESETS` (`src/data/audio.ts`), `ACTIVE_TONE` choisit celui du jeu (A) ; filtres `BiquadFilter` highshelf + lowpass sur le bus des effets (`src/audio/engine.ts`, `engine.setTone`). Sonie moyenne (moyenne des sons) après compensation : A −27,78, B −27,81, C −27,77, D −27,80 dBFS (écart ≤ 0,04 dB). Mesure spectrale : `shake` n'a aucune énergie > 1 kHz (0,0 % > 4 kHz) ; les aigus viennent des jetons (`chip*`, `chips-*` : 78 à 98 % > 4 kHz) et du carton de `open` (`cards-pack-open-*`).

## Étape 4a (2026-11-07, agent developpeur)

- `new Decimal(0).sub(0)` de break_eternity.js peut donner `-0` (`toNumber()` renvoie -0, `Object.is(-0, 0)` faux) : vérifié par un test Vitest qui échouait (« expected -0 to be +0 »). Toute soustraction d'argent passe par `subFloorZero` (`src/core/numbers.ts`, jamais sous zéro, jamais -0).
- Chrome 156 piloté par `playwright-core` du cache npx (`createRequire` vers `C:\Users\User\AppData\Local\npm-cache\_npx\9833c18b2d85bc59\node_modules`) avec `channel: 'chrome'`, `args: ['--mute-audio']` : `chrome://version` contient `--mute-audio` (lu dans le script avant d'ouvrir le jeu). `npx vite --port 5199 --strictPort` + `?debug&seed=48` en 1280×800 : 0 erreur et 0 avertissement console ; appels de rendu 23 à 30 pendant l'ouverture d'un piège (budget 40). Captures écrites dans `.playwright-mcp/`.
- `npm run sim` met ≈ 3,5 s avec le mode progression (9 séries de 20 parties de 15 minutes).
- Un `cat <<'XEOF'` dans l'outil Bash dont le texte contient apostrophes, accents et backticks échoue encore (« unexpected EOF while looking for matching `'` ») quand le texte est long ; l'outil Edit ou Write n'a pas ce défaut (vérifié en le lançant).

- 2026-11-07, étape 4b (developpeur) : `npm test` (255), `npm run lint`, `npx tsc --noEmit`, `npx prettier --check .`, `npm run build` et `npm run sim` passent (le simulateur complet dure ≈ 7 s, comparaison D1 de 3 × 2 parties de 600 min comprise). Chrome 156 piloté par `playwright-core` (cache npx) avec `--mute-audio` relu dans `chrome://version` (vrai), `npx vite --port 5199 --strictPort`, `?debug&seed=289`, 1280×800 : 0 erreur et 0 avertissement console ; touche 1 achète l'article visible (8 achats d'affilée avec 9 999 pièces donnés via `window.__matriochka.game.money`) ; captures écrites dans le dossier temporaire de session (pas dans `.playwright-mcp/`). Dans l'outil Bash, un `cat <<'XEOF'` contenant apostrophes, accents et backticks a échoué plusieurs fois (« unexpected EOF ») pour les gros scripts : utiliser l'outil Write pour écrire le script `.cjs`.
