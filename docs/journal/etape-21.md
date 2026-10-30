# Étape 21 – Six mécanismes, une tâche, le réarmement

- **Début** : 2026-10-30 15:47 UTC. Quota au début : 5 h 39 %, 7 j 19 %.

## Objectif

Remplacer les types provisoires par 6 mécanismes en données et en logique (dominos, bille sur rampe, levier, seau, ballon, cloche), une tâche finale (allumer une lampe), réarmement automatique. Vérifier : tests ; une machine de 6 mécanismes se propage du haut vers la tâche et recommence.

## Décisions

- Domino 10 ticks, bille sur rampe 6, levier 14 (virage 90°, miroir par instance, touche T), seau 30, ballon 20, cloche 8 ; tous tout droit sauf le levier. Coûts croissants domino < rampe < levier < ballon < seau < cloche (PROVISOIRES).
- Cloche = amplificateur via un champ de données `scoreMultiplier` (1 + BELL_BONUS 0,2 par cloche déclenchée), sans cas spécial dans la logique.
- Miroir : symétrie est ↔ ouest avant la rotation ; l'orientation automatique à la pose peut le choisir.
- Tâche : allumer une lampe (data/task.ts, `litTicks` 30, visuel seulement), affichée dans le HUD.
- Sauvegarde v4 ; migration v3 → v4 : levierG → levier en miroir.
- Les 6 posables tout de suite (touches 1 à 6) ; déblocage à l'étape 24. Rendu toujours en boîtes, une couleur par type.
- HUD : « N dans la chaîne / M posés » ; durées au format français via `formatSeconds`.

## Problèmes rencontrés

- Relecteur : constantes d'orientation automatique en dur dans core/edit.ts, champs de TASK non lus, ordre miroir/rotation sans test direct. Corrigés (AUTO_ORIENT dans balance.ts, tests/grid.test.ts).
- Testeur : durée absente des boutons du panneau ; HUD « 3 mécanismes » trompeur après une pose hors chaîne. Corrigés. Pose d'un levier en miroir non vérifiée au navigateur (cases occupées) ; couverte par les tests.

## Résultats mesurés

- npm test : 134 tests, 16 fichiers ; lint, build, prettier : OK.
- Sim (revenu/s) : départ 1 ; longue 2,58 ; six mécanismes (9 méca, 6 types, chaîne 7 s, cycle 8 s, score 37,8) 4,72 ; fourche + porte ET 8,33.
- Navigateur 1280×800 : 59-60 i/s, tick 0,01 ms, police min 12 px (boutons 14 px), panneau jusqu'à y = 792 ; lampe : 3 allumages en ~6 s (écarts 2 685 et 2 997 ms, cycle 3 s). Capture : captures/etape-21.png.

## Fichiers modifiés

- Créés : data/task.ts, tests/six.test.ts, tests/grid.test.ts.
- Modifiés : data/mechanisms, balance, graphics, texts ; core/state, grid, machine, economy, edit, save, timing ; render/tower, editor ; input/actions ; ui/editPanel, hud ; main.ts ; sim/machines.ts ; index.html ; tests adaptés ; docs/architecture.md.
- **Fin** : 2026-10-30 15:56 UTC. Quota à la fin : 5 h 50 %, 7 j 21 %.
- **Commit** : 393d6d1.
