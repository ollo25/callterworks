# Étape 20 – Branche et modèle des mécanismes

- **Début** : 2026-10-30 15:15 UTC. Quota au début : 5 h 18 %, 7 j 16 %.
- Branche `rube-goldberg` créée depuis main ; docs du pivot commités (d093082).

## Objectif

Modèle des mécanismes dans core/ (entrée, sortie, durée exacte ; graphe de déclenchements ; fourche et porte ET dans le modèle), durées depuis une source unique, économie d'un passage (longueur × variété × combos), revenu/s = score ÷ (durée + réarmement), retrait des billes et de l'ascenseur de la logique, migration de sauvegarde. Vérifier : tests de propagation, durée, score ; revenu exact = tick à ± 5 %.

## Décisions

- Temps en ticks entiers, source unique `core/timing.ts` (machine, economy, tick).
- Une seule propagation (`stepPassage`) pour tick et economy : pas de divergence possible.
- Passage arrêté au tick où la tâche est atteinte ; tâche non atteinte = score 0 ; case de cassure = première sortie sans issue (sinon porte ET en attente).
- Score = base × longueur × (1 + 0,5 × (types − 1)) × (1 + 0,25 × instants simultanés). TIMING : déclencheur 4, chutes 6, réarmement 20 ticks (PROVISOIRES).
- Types provisoires : domino (10), rampe (6), levier (14) posables ; fourche (12), porte ET (8), levierG (14) non posables (tests).
- Achat d'un mécanisme dans edit.ts ; shop.ts = nouvel étage + agrandir la grille.
- Sauvegarde v3 ; v2 → v3 = état de départ (aucune sauvegarde v1 branchée).
- Rendu provisoire : boîtes colorées éclairées au déclenchement ; chiffres flottants, ascenseur, Espace/B, `?balls`/`?speed`/`?layout` retirés.

## Problèmes rencontrés

- Relecteur : progress/decisions/journal à compléter, doc périmée (architecture.md), CSS mort dans index.html, commentaire périmé (editor.ts), sauvegarde non bornée à la lecture. Corrigés (taille hors bornes refusée, mécanismes invalides ignorés, 2 tests).
- Testeur : pose « non vérifiée » d'après son rapport, mais sa capture montre 9 cases remplies et le prix du domino passé de 3,05 à 7,04 : la pose marche. Les mécanismes posés à 0° ne prolongent pas la chaîne (connexion automatique : étape 23).
- Restant : agrandir la grille ou ajouter un étage met le revenu à 0 tant que la chaîne n'est pas reprolongée (étape 23/24). Clic sur le déclencheur sans effet. Action `selectPiece` à renommer.

## Résultats mesurés

- npm test : 113 tests, 14 fichiers ; lint, build (667,56 kB, avertissement > 500 kB), prettier : OK.
- Revenu economy = revenu tick à < 1e-9 près sur 200 cycles, 3 machines (tests/economy.test.ts).
- Sim : départ 1/s (3 méca, cycle 3 s) ; longue 10 méca 2 types 2,58/s ; fourche + porte ET 10 méca 6 types 2 combos, score 52,5, 9,72/s.
- Navigateur 1280×800 : 60 i/s, tick 0,01 ms, police min 12 px, aucune erreur de page (404 favicon, avertissement shader X4122). Capture : captures/etape-20.png.

## Fichiers modifiés

- Créés : core/grid.ts, timing.ts, machine.ts ; data/mechanisms.ts ; sim/machines.ts ; tests/helpers.ts, machine.test.ts, timing.test.ts.
- Réécrits : core/state, economy, tick, edit, shop, save, offline ; data/balance, graphics, audio, texts, geometry ; render/path, tower, editor ; ui/hud, editPanel ; main.ts, input/actions.ts, sim/simulate.ts ; tests adaptés ; index.html ; docs architecture, environnement, decisions, progress.
- Supprimés : core/motion, route ; data/pieces, materials ; render/balls, effects ; ui/floaters, floorLabels ; sim/layouts, run ; tests broken, drop, motion, orient, route, value-display, path.
- **Fin** : 2026-10-30 15:45 UTC. Quota à la fin : 5 h 39 %, 7 j 19 %.
- **Commit** : 1b5e632.
