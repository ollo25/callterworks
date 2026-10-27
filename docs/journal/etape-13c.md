# Étape 13c : Ambiance minimale et lisibilité

- **Début** : 2026-10-27 19:18 (Paris). Quota : 5 h = 69 %, 7 j = 93 %.
- **Fin** : 2026-10-27 19:24 (Paris). Quota : 5 h = 73 %, 7 j = 94 %.
- **Objectif** : jeu présentable pour les testeurs : éclairage chaud, bois et laiton, billes brillantes, une ombre, un fond ; corriger bille qui traverse la dalle à une cassure, goulotte cachée, chute oblique sur grille paire (si confirmée).

## Décisions

- Montée de l'ascenseur non animée : `tick` ne reçoit pas de temps de montée défini dans `core/motion.ts` (règle du plan : laisser tel quel et le noter).

- [agent] Matériaux simples sans texture : bois (dalles), laiton (rails, pièces, ascenseur : 4 montants + colonne translucide), billes métal (rugosité 0,15, métal 0,95) ; reflets par RoomEnvironment (three 0.186, généré en code).
- [agent] Une ombre (lumière principale, carte 2048, PCF), billes instanciées comprises ; fond en dégradé CSS (canvas transparent) ; pas de cadre bois (gênerait l'entrée des billes).
- [agent] Cassure : dalle extrudée avec un trou carré (demi-côté `BREAK_HOLE_HALF` = 0,3 case) au point de chute ; dalle translucide (0,45) sur les étages cassés pour voir la goulotte ; caméra inchangée.
- Grille paire : décalage d'une case confirmé par calcul ; corrigé dans `render/path.ts` (origine x = colonne d'entrée/sortie, `slabCenterX`), `core/` inchangé ; test sur tailles 3, 4, 5.

## Problèmes rencontrés

- Le développeur n'a pas pu supprimer `.playwright-mcp/` (artefacts du pilote, suppression refusée) : ajouté à `.gitignore`, ce qui le retire aussi de `prettier --check`.
- Relecture : OK, aucun problème.

## Résultats mesurés

- `npm test` : 17 fichiers, 156 tests. Lint, build, `prettier --check` : OK.
- `?debug&balls=1000`, limite illimitée : 131 i/s en moyenne sur 10 s (Chromium de Playwright ; critère ≥ 60). Non mesuré en Chrome natif.
- Captures 1280×800 : `captures/13c-avant-depart.png`, `captures/13c-avant-1000billes.png`, `captures/13c-apres-depart.png`, `captures/13c-apres-1000billes.png`.
- Non vérifié : vue d'édition sur grille paire (dalle peut-être décalée de 0,5 case à l'écran) ; capture d'un trou au milieu d'une dalle ; visibilité de l'ombre de la tour.

## Fichiers modifiés

`src/data/graphics.ts`, `src/render/{scene,tower,path,balls}.ts`, `tests/path.test.ts`, `.gitignore`, docs (decisions, progress, journal + captures).

- **Commit** : voir `git log` (message « Etape 13c »).
