# Étape 12 : Énergie

- **Début** : 2026-10-27 16:28 (Paris). Quota : 5 h = 26 %, 7 j = 85 %.
- **Fin** : 2026-10-27 16:48 (Paris). Quota : 5 h = 33 %, 7 j = 86 %.
- **Objectif** : limite d'images (30/60/illimité), 10 i/s fenêtre inactive, aucun rendu onglet caché ; temps perdu au-delà de 0,25 s par image rattrapé par `economy.ts` (`catchUp` dans `core/offline.ts`), pas par des ticks.

## Décisions

- [agent] Onglet caché : ni rendu ni tick ; rattrapage à 100 % de `incomePerSecond`, sans plafond (l'onglet caché n'est pas le hors ligne).
- [agent] Limite d'images par défaut 60, dans localStorage (pas dans la sauvegarde), touche F + bouton du HUD.
- Fenêtre sans focus détectée par `document.hasFocus()` à chaque image (choix du développeur, mesuré : 10,0 i/s).
- Limiteur à échéance qui garde la phase (`platform/pacing.ts`) après l'échec du premier limiteur.

## Problèmes rencontrés

- Testeur, 1er passage : sur l'écran 165 Hz, limite 60 → 54,9 i/s, limite 30 → 27,5 i/s. Cause : le seuil « intervalle − 2 ms » tombait sur le vsync suivant. Corrigé par `pace()` (échéance + intervalle, recalage si retard).
- Relecteur : valeur vide en localStorage → illimité au lieu de 60. Corrigé dans `platform/prefs.ts` (non testé : pas de simulation de localStorage dans les tests).
- Playwright force `document.hasFocus()` à vrai : le testeur a piloté Chrome en CDP brut pour les mesures sans focus et onglet caché (noté dans docs/environnement.md).

## Résultats mesurés

- `npm test` : 17 fichiers, 145 tests. Lint, build (avertissement 656 kB), `prettier --check` : OK. `npm run sim` : inchangé (32,69/s à 30 min).
- Chrome 156, 1280×800, écran 165 Hz : 30,1 / 60,0 / 165,1 i/s (touche F et bouton) ; limite conservée après rechargement.
- Sans focus : 9,99 i/s. Onglet caché : 0 rendu sur 30 s et sur 150 s.
- CPU du processus de la page (`SystemInfo.getProcessInfo`, `?balls=200`) : 10,5 % au premier plan, 5,2 % sans focus, ≤ 0,2 % caché. Charge GPU réelle : non vérifiée.
- Rattrapage après 150,6 s caché : +141,52 pièces pour 140,06 attendus (+1,0 %, cible ± 5 %). Test Vitest 600 s : `catchUp` 2306,79 contre 12 000 ticks 2303 (0,16 %).

## Fichiers modifiés

`src/core/offline.ts`, `src/platform/{pacing,prefs}.ts`, `src/data/graphics.ts`, `src/input/actions.ts`, `src/ui/hud.ts`, `index.html`, `src/main.ts`, `tests/{offline,pacing}.test.ts`, docs (architecture, decisions, environnement, progress, journal).

- **Commit** : voir `git log` (message « Etape 12 »).
