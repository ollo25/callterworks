# Étape 11 : Sensations

- **Début** : 2026-10-27 16:16 (Paris). Quota : 5 h = 19 %, 7 j = 84 %.
- **Fin** : 2026-10-27 16:27 (Paris). Quota : 5 h = 26 %, 7 j = 85 %.
- **Objectif** : terminer l'étape (travail du 2026-10-26 déjà présent, non commité) : validation sous Windows (test, lint, build, prettier) et mesure du volume de chaque son (normalisé, pas de saturation à 8 voix).

## Décisions

- [agent] Gains alignés sur « landing » : drop 0,5 → 0,22, hit 0,18 → 0,15, cash 0,16 → 0,155 ; `MASTER_VOLUME` 0,5 → 0,35. Raison : drop 7 dB plus fort que les autres ; 8 voix à +10,1 dBFS.
- [agent] Limiteur `DynamicsCompressorNode` entre le master et la sortie (`LIMITER` dans `data/audio.ts` : seuil −3 dB, knee 0, ratio 20, attaque 2 ms, relâche 100 ms). Raison : aucune protection contre l'écrêtage.
- [agent] Chute sur une pièce à effet : son « hit » et pas « landing » (comportement de `tick.ts`, désormais testé). Raison : un seul son par case.
- Prettier passé sur les fichiers de configuration (`.claude/agents/*.md`, `statusline.mjs`, `CLAUDE.md`, `docs/plan.md`, journal historique) : forme seule, vérifiée par `git diff --word-diff` (relecteur).

## Problèmes rencontrés

- Testeur, 1er passage : `prettier --check` échoue sur 8 fichiers de configuration ; volumes non normalisés (ci-dessus). Corrigé par le développeur.
- Relecteur : 3 règles de `core/tick.ts` sans test (copies bonus du diviseur, bille bonus retirée si le trajet raccourcit, compteur `landing`). Corrigé : 8 tests ajoutés dans `tests/drop.test.ts`.
- Testeur, 2e passage : cash mesuré 7,8 dB trop fort. Cause : le script de mesure démarrait les sons à t = 0 ; le compresseur de Chrome 156 atténue fortement un son qui commence au premier échantillon (−11 dB pour drop, −4 dB pour cash). Mesure refaite avec départ à 0,5 s.
- Non vérifié : si cette atténuation au départ se produit aussi en jeu après un long silence.

## Résultats mesurés

- `npm test` : 15 fichiers, 133 tests. Lint, build (avertissement taille 655 kB), `prettier --check` : OK.
- Sonie (LUFS~ approché, K-weighting sans gating, avec limiteur) : drop −36,5, hit −36,6, landing −36,9, cash −36,9 ; écart max 0,4 dB (critère 1,5 dB). Le limiteur ajoute +1,7 dB de gain de compensation (mesuré).
- Pire cas 8 voix en phase, boost maximal, avec limiteur : 8 drop −0,8 dBFS, 8 hit −0,9, 8 landing −0,8, 8 cash −0,8, 2 de chaque −2,1. Aucun écrêtage.
- Playwright 1280×800 : Espace et clic sur le distributeur lâchent des billes ; M coupe et rétablit le son ; aucune erreur de page (seul un 404 `/favicon.ico`) ; police min 12 px.
- `npm run sim` (1er passage) : inchangé (2e bille +5 %, anneau +15 %, diviseur −8 %, ascenseur saturé non atteint, réglé en 13b).

## Fichiers modifiés

`src/core/tick.ts`, `src/data/{balance,graphics,audio}.ts`, `src/audio/sfx.ts`, `src/input/actions.ts`, `src/main.ts`, `src/render/{balls,editor,tower}.ts`, `src/ui/hud.ts`, `tests/drop.test.ts`, docs (architecture, decisions, environnement, progress, plan, journal), `.claude/agents/*.md`, `.claude/statusline.mjs`, `CLAUDE.md` (mise en forme).

- **Commit** : voir `git log` (message « Etape 11 »).
