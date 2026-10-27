# Étape 13b : Vitesse des billes et rythme

- **Début** : 2026-10-27 17:04 (Paris). Quota : 5 h = 38 %, 7 j = 87 %.
- **Arrêt** : 2026-10-27 17:31 (Paris). Quota : 5 h = 50 %, 7 j = 89 %. Question posée à l'utilisateur (blocage de design).
- **Reprise** : après mise à jour de CLAUDE.md par l'utilisateur (l'agent tranche seul les chiffres du concept).
- **Fin** : 2026-10-27 19:05 (Paris). Quota : 5 h = 68 %, 7 j = 93 %.
- **Objectif** : vitesse de roulement choisie (échelle 1 case ≈ 5 cm, lisibilité mesurée) ; anneau saturé tranché ; robot du simulateur qui achète étages, grille, capacité d'anneau ; rythme de la première heure réglé au simulateur (± 30 %).

## Décisions

- [agent] Anneau saturé : débordement (surplus sans bonus), même règle dans `tick.ts` et `economy.ts`. Raison : poser un anneau ne peut plus faire baisser le revenu.
- [agent] Réserve de crédit de l'anneau = capacité × durée du trajet ; rafale après sous-utilisation tolérée car bornée (testé). Raison : sans elle, les groupes de billes débordaient à tort (tick 8 % sous la formule).
- [agent] HUD : « Anneau saturé : surplus sans bonus » au lieu de « Limite : anneau saturé ».
- [agent] Vitesse 3 cases/s (15 cm/s). Raison : échelle physique ; mouvement continu mesuré jusqu'à 7,2 cases/s à 30 i/s.

- [agent] Bronze 1 → 0,4 (argent 4,8, or 57,6), bille r 1,15, nouvel étage 150, `START.coins` 0, ascenseur niveau 1 = 14 billes/s, anneau 14, diviseur 1 500 ; docs/concept.md mis à jour. Raison : seule option mesurée qui garde la vitesse physique.

## Problèmes rencontrés

- Relecteur : réserve de crédit sans test ; libellé HUD trompeur ; docs pas à jour. Corrigé (3 tests ajoutés, libellé changé, decisions/progress mis à jour).
- Equilibreur : réglage impossible avec les leviers autorisés. À 3 cases/s, un étage vide encaisse 1 pièce par cycle de 1,243 s (0,80 pièce/s), la bille coûte 10 : 2e bille à 0:07, au mieux 0:12 avec `START.coins` = 0 (limite basse de l'intervalle ± 30 % : 0:21). Les seuls leviers efficaces sont des valeurs du concept ou la vitesse.
- Equilibreur : « ascenseur saturé » fragile : arrive avec l'achat du 1er diviseur ; ascenseur 13 ou 15, ou diviseur 1 400 ou 1 700, le sortent de la fenêtre.
- Non vérifié : date d'achat de l'étage 2 dans la configuration finale (≈ 2:23 lors d'un essai voisin).
- Non vérifié : que les libellés HUD tiennent dans la colonne à 1280×800.

## Résultats mesurés

- `npm test` : 17 fichiers, 155 tests (avec vitesse 3). Lint, build, prettier : OK avant le changement de vitesse ; lint et prettier non relancés après (seule la valeur de vitesse a changé).
- Lisibilité (Chrome 1280×800) : case 90,6 × 71,0 px (caméra de départ), 190,5 px (vue d'édition) ; bille 25,2 px / 45,7 px (0,24 case). Tour de l'étage de départ : 5,20 s à 0,6 ; 0,95 s à 4 cases/s.
- `npm run sim`, vitesse 0,6 (après partie 1) : 2e bille 0:31 (+5 %), 1er anneau 1:41 (+13 %), ascenseur saturé non atteint, 1er diviseur 9:32 (+19 %) ; fin : 63 billes, ascenseur niveau 1, 255/s.
- `npm run sim`, vitesse 3 : 2e bille 0:07 (−75 %), 1er anneau 0:20 (−78 %), ascenseur saturé 0:32 (−89 %), 1er diviseur 2:49 (−65 %) ; fin : 113 billes, ascenseur niveau 4, 65,0 K/s.
- `npm run sim` final (vérifié par l'agent) : 2e bille 0:31 (+4 %), 1er anneau 1:08 (−25 %), ascenseur saturé 6:23 (+28 %), 1er diviseur 6:23 (−20 %), revenu ≥ 100/s 8:06, ≥ 1 K/s 19:09 ; fin : 77 achats, 62 billes, ascenseur niveau 3, 8,13 K/s. `npm test` 155, lint, build, prettier : OK.
- Essai intermédiaire de l'equilibreur : bronze 0,4 + `START.coins` = 0 à 3 cases/s : 2e bille 0:31 (+4 %), anneau 1:03 (−30 %), diviseur 6:47 (−15 %), ascenseur saturé non atteint.

## Fichiers modifiés

`src/core/{economy,tick}.ts`, `src/sim/{run,layouts}.ts`, `src/ui/hud.ts`, `src/data/{balance,materials}.ts`, `tests/{economy,shop,sim,tick,drop}.test.ts`, `docs/concept.md`, docs (architecture, decisions, environnement, progress, journal).

- **Commit** : voir `git log` (message « Etape 13b »).
