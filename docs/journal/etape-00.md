# Étape 0 — Nettoyage et base technique

- Début : 2026-11-07 01:45 (heure du PC). Quota au début : 5 h 22 %, 7 j 10 % (`.claude/usage.json`).

## Objectif (consigne au developpeur, résumée)
Retirer l'ancien jeu (Clatterworks) avec `git rm`, garder la base réutilisable listée dans docs/plan.md après vérification de ses imports, retirer Rapier, page 3D vide (fond, sol, lumière, caméra) avec limite d'images, `npm run sim` qui tourne à vide.

## Décisions
- [agent] Avant l'étape : chemins de docs/environnement.md mis à jour (dossier renommé `matriochka`) et kit `.claude/` vérifié contre la doc officielle (voir docs/environnement.md, section « Kit d'agents et de skills »).
- [agent] `src/platform/pacing.ts` (limite d'images, 10 i/s fenêtre inactive, pas de rendu fenêtre cachée) est gardé s'il est indépendant de l'ancien jeu : il applique la règle d'or 7, que la page vide doit déjà respecter.
- [agent] Critère `git grep -i "bille\|rube\|clatter"` : exceptions ajoutées pour CLAUDE.md, docs/decisions.md et docs/journal/etape-00.md, qui citent l'ancien projet à titre historique (CLAUDE.md ne se modifie pas pour un nettoyage).
- [agent] Les docs propres à Clatterworks (anciens journaux, captures, GIF marketing, concept v1, retours phase 1, test joueurs) sont retirés avec `git rm` : ils restent dans la branche `rube-goldberg`.

- [agent] `.prettierignore` créé avec `**/*.md` : les 23 docs en prose (agents, skills, CLAUDE.md, docs) n'avaient jamais été formatés ; les reformater toucherait CLAUDE.md et les fiches de l'utilisateur sans gain. Prettier reste sur le code et la configuration.
- [agent] `docs/plan.md` ajouté aux exceptions du `git grep` : il cite la branche `rube-goldberg` et le critère lui-même.
- developpeur : `tests/audio/loudness.*` retiré (mesurait les sons de l'ancien jeu) ; `src/audio/synth.ts` et `src/data/audio.ts` réduits aux briques génériques.

- [agent] Pas de `joueur-critique`, `sensation`, `artiste` ni `ingenieur-son` : la page est vide, rien à jouer ni à juger.
- [agent] `Math.random` de `src/audio/synth.ts` laissé (décalage du souffle, pas une règle de jeu) ; à encadrer à l'étape 3.

## Problèmes rencontrés
- Mise à jour de docs/environnement.md par `python - <<'PY'` : échec (`unicodeescape` sur `C:\Users`), piège déjà noté ; refait avec l'outil Edit.
- developpeur : `npx prettier --check .` échouait sur 23 fichiers .md jamais formatés → `.prettierignore` (décision ci-dessus). `git grep` trouvait docs/plan.md → ajouté aux exceptions.
- relecteur (1er passage, échec) : `antialias: true` et `shadowMap.enabled = true` en dur dans src/render/scene.ts:26-27 → déplacés dans `RENDERER` de src/data/graphics.ts ; décisions [agent] manquantes dans docs/decisions.md → ajoutées ; journal incomplet → complété ici ; `Math.random` dans synth.ts → reporté (étape 3).
- testeur : 10 i/s sans focus non vérifié (Chrome lancé seul démarre sans focus, la 2e fenêtre rend l'onglet caché).

## Résultats mesurés
- `npm test` : 54 tests (4 fichiers) ; `npm run lint` OK ; `npm run build` OK (avertissement 530 kB > 500 kB) ; `npx prettier --check .` OK ; `npm run sim` : « simulateur : aucune mécanique ». Relancés après la correction du relecteur : mêmes résultats.
- Navigateur (testeur, Playwright 1280×800, `?debug`) : 0 erreur console ; 60 i/s (300 images en 5 s, rAF brut à 165 Hz) ; 1 appel de rendu, 2 triangles ; mémoire 1 géométrie, 3 textures, stable sur 10 s ; onglet caché : 0 image en 5 s. Capture : docs/gifs/etape-00.png.
- `git grep -il "bille\|rube\|clatter"` : CLAUDE.md, docs/decisions.md, docs/environnement.md, docs/memoire-coordination.md, docs/plan.md (+ ce journal).
- Dépendance retirée : `@dimforge/rapier3d-compat`. Aucune ajoutée.

## Fichiers modifiés
- Retirés (`git rm`) : 187 fichiers de l'ancien jeu (src/, tests/, docs/journal anciens, captures, marketing, concept v1, retours, test joueurs, tests/audio/loudness.*).
- Créés : .prettierignore, src/core/clock.ts, src/data/palette.ts, src/data/timing.ts, tests/clock.test.ts, docs/gifs/etape-00.png, docs/journal/etape-00.md, .claude/agent-memory/developpeur/MEMORY.md.
- Modifiés : index.html, package.json, package-lock.json, src/main.ts, src/render/scene.ts, src/sim/simulate.ts, src/audio/synth.ts, src/data/audio.ts, src/data/graphics.ts, tests/imports.test.ts, docs/architecture.md, docs/decisions.md, docs/environnement.md, docs/progress.md.

- Fin : 2026-11-07 01:56. Quota à la fin : 5 h 30 %, 7 j 11 %.
- Commit : voir `git log` (hash ajouté au commit suivant).
