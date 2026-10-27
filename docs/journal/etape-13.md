# Étape 13 : Test de charge

- **Début** : 2026-10-27 16:49 (Paris). Quota : 5 h = 33 %, 7 j = 86 %.
- **Fin** : 2026-10-27 17:03 (Paris). Quota : 5 h = 38 %, 7 j = 87 %.
- **Objectif** : touche debug qui ajoute 5 000 billes ; images/s mesurées sur le PC de l'utilisateur (Playwright/CDP + `?debug`).

## Décisions

- Touche B, active seulement avec `?debug` ou `?balls=` ; billes créées réparties sur le trajet (même fonction `spreadBalls` que `?balls=N`) ; `core/` inchangé.
- Compteur `?debug` : « i/s · X en jeu (M en mouvement) · Y affichées · tick Z ms » ; mesure du tick seulement en debug.
- Pas de critère d'images/s fixé par le plan pour 5 000 billes : résultat consigné tel quel.

## Problèmes rencontrés

- Relecteur : `performance.now()` du temps de tick exécuté hors debug. Corrigé.
- Relecteur : une session debug pourrait écrire 5 000 billes dans la vraie sauvegarde quand la sauvegarde automatique sera branchée (aujourd'hui `saveToStorage` n'a aucun appelant). Noté dans docs/progress.md.
- Testeur, 1er passage : les billes de B restaient dans la file de l'ascenseur (5 001 en jeu, ~75 affichées). Corrigé : billes réparties sur le trajet.
- Testeur, 2e passage : après un tour, les billes retournent dans la file de l'ascenseur (M : ~4 000 → ~1 800 en 5 s → 31 à +20 s) : la charge se lit dans les 5 s qui suivent l'appui.
- Testeur : à la limite 60, une mesure à +20 s est tombée à 10 i/s (valeur de `INACTIVE_FPS`). Non vérifié : perte de focus de la fenêtre Chrome pilotée en CDP (`hasFocus()` non journalisé).

## Résultats mesurés

Machine : AMD Ryzen 5 5600, AMD Radeon RX 6800 (Get-CimInstance), écran 165 Hz. Build + `vite preview`, Chrome 156 en CDP, 1280×800.

| Cas            | Limite   | i/s moy | 1 % lents (ms) | En mouvement  | Affichées      | Tick moy/max (ms) |
| -------------- | -------- | ------- | -------------- | ------------- | -------------- | ----------------- |
| départ         | illimité | 165,2   | 6,4            | 1             | 1              | 0,01 / 0,01       |
| B ×1, 0-5 s    | illimité | 165,4   | 7,16           | 3 961 → 1 712 | 4 005 → 1 756  | 0,09 / 0,10       |
| B ×2, 0-5 s    | illimité | 165,3   | 7,3            | 4 037 → 1 762 | 4 081 → 1 806  | 0,07 / 0,09       |
| B ×1, 0-5 s    | 60       | 60,2    | 20,05          | 4 158 → 1 885 | 4 202 → 1 929  | 0,08 / 0,09       |
| `?balls=1000`  | illimité | 165,1   | 8,97           | 1 000         | 1 000          | 0,04              |
| `?balls=5000`  | illimité | 165,1   | 8,75           | 5 000         | 4 568-4 901    | 0,10-0,11         |
| `?balls=10000` | illimité | 165,0   | 8,85           | 10 000        | 5 000 (budget) | 0,18-0,22         |

- Mémoire JS : 7 à 37 Mo selon les cas, sans croissance observée (fuite non vérifiée).
- Aucune erreur console (seul le 404 `/favicon.ico`). Argent cohérent pendant la charge.
- `npm test` : 17 fichiers, 145 tests. Lint, build, `prettier --check` : OK.
- Portable à puce intégrée : reporté à la revue de fin de phase (plan).

## Fichiers modifiés

`src/main.ts`, `src/data/graphics.ts`, `src/input/actions.ts`, docs (architecture, environnement, progress, journal).

- **Commit** : voir `git log` (message « Etape 13 »).
