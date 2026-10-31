# Étape 23b – Choix de la direction artistique

- **Début** : 2026-10-30 21:15 UTC. Quota au début : 5 h non publié (`null`, fenêtre remise à zéro), 7 j 28 %.

## Objectif

Rendre la même machine en 3 styles (`?da=a` jouets en bois peints, `?da=b` cartoon à contours, `?da=c` plan d'ingénieur vivant), capture de chaque, puis faire choisir l'utilisateur (a/b/c), supprimer les styles non retenus, noter la DA dans decisions.md et concept.md.

## Décisions

- 3 styles rendus sur la même machine (`?machine=2`) : a jouets en bois peints, b cartoon à contours (toon + coque inversée), c plan d'ingénieur (traits blancs, accent ambre, interface papier). Formes communes, seul l'habillage change.
- Choix de l'utilisateur (2026-10-31) : **a, comme base provisoire** ; b et c retirés du code ; plus de peaufinage visuel avant la fin des mécaniques ; DA définitive en phase 3 (plan.md, decisions.md, écrits par l'utilisateur).
- Valeurs du style a dans `LOOK` (data/graphics.ts). Captures b et c gardées dans le journal comme trace de la comparaison.

## Problèmes rencontrés

- La lampe est sous la dalle : visible en vue 3/4 seulement depuis le nord (cadrage des captures choisi en conséquence).
- HUD resté sombre en a.

## Résultats mesurés

- 60 i/s pour a, b et c (machine six mécanismes et `?fill`) ; appels de rendu 66/65/66 et 77/76/77.
- Après retrait de b et c : npm test 173, lint, build, prettier OK ; 60 i/s, 66 appels, rendu identique à etape-23b-a.png.
- Captures : captures/etape-23b-{a,b,c}.png et -zoom.png.

## Fichiers modifiés

- Créé : render/materials.ts. Modifiés : data/graphics.ts (LOOK), render/models, instances, animation, lamp, scene, tower ; main.ts ; index.html ; docs/architecture.md. (styles.ts, style.ts, tests/style.test.ts créés puis supprimés.)
- **Fin** : 2026-10-31 18:52 UTC. Quota à la fin : 5 h 12 %, 7 j 42 %.
- **Commit** : 0dc8286.
