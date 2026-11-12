# Étape 8 — L'arbre, monde 1 jusqu'à la Grande

## Dates et quota
- Début : 2026-11-12 14:00 (heure du PC). Quota lu dans `.claude/usage.json` : 5 h = null (non renseigné), 7 j = 20 %.

## Objectif
- Voir docs/plan.md, étape 8. Découpage du chef de projet : 8a = données + core + sauvegarde + simulateur ; 8b = panneau de l'arbre (UI), achat souris / clavier / manette, plongée sous le HUD.

## Décisions
- [agent] Étape 8 découpée en deux passes du `developpeur` (8a logique, 8b interface) : raison, taille de l'étape (data, core, sauvegarde, sim, UI) trop grande pour une seule passe sûre.

- 8a (developpeur, 2026-11-12) : consigne = données + core + sauvegarde + simulateur ; l'interface existante (boutique) reste en liste minimale cliquable, pas de panneau.
- [agent] 8a : **A3 = achat de la 1re Grande** (prix = `GRANDE.firstPrice`, 2 500) ; les suivantes sont offertes dès que la précédente est finie (`grande.finished`) ; plus de compteur de poupées ni d'offre à 12:00. Raison : fiche §4.4, une seule règle.
- [agent] 8a : **Deux mains = 2e main d'animation** (`Game.phase2`), pas seulement une limite de poupées fermées : la fiche §2.2 ter demande deux ouvertures en même temps. Le rendu ne dessine que `game.phase` : la 2e main sera visible à l'étape 8b. Dans le simulateur la poupée à ouvrir est posée sur le feutre (`SIM_PROGRESS.moveSeconds` = 0,4 s) pour libérer le socle.
- [agent] 8a : **coin de garde** = zone du feutre (`GUARD` dans data/workbench.ts), poupée gardée = posée au centre d'un coin ouvert ; elle ne compte plus devant soi et n'est plus visée par défaut. Commande `keep` (R, bouton Y).
- [agent] 8a : **Secouer** dure 0,6 s dans le core (`SHAKE.seconds`) : le geste paie son temps pour la souris, le clavier et la manette.
- [agent] 8a : **sauvegarde** : aucune sauvegarde n'existait dans le jeu (vérifié : pas de `localStorage`, architecture.md). Format v2 (arbre) créé ; v1 = la boutique, reconstituée depuis l'ancien état du `Game` pour que la migration soit testée. **Migration : convertir** les articles qui ont un équivalent exact (loupe, recharge, carnet, peinture, 2e pot, commandes dorées ; la Grande déjà achetée devient A3), **rembourser au prix payé** ceux qui n'en ont pas (Tapis rapide 400, Clients patients 490, Troisième pot 520, Loupe géante 580 ; Loupe grande 350 seulement sans la recharge, sinon R2 la contient) ; un nœud sans ses parents reçoit ses parents gratuitement. Poupées en route non gardées : on repart de la plus ancienne non finie ; la mise d'une Grande pas finie est rendue. Écriture sûre : next, relecture, prev, principale. **Pas branchée dans main.ts** : à décider (8b ou chef) car un jeu qui recharge change les tests de départ.
- [agent] 8a, équilibreur : **A3 2 500 → 1 500 et M2 2 700 → 1 500** pour P3 (b). Mesure (graine 20261107) : écart C2 → A3 posé 3:12, lent pire graine 4:58 à 2 500 ; A3 2 200 → lent 5:53 (M2 à 2 700 devient le plus long écart), 1 700 → 3:38, 1 500 → 3:03 avec M2 1 500. G1 ne bouge pas (échelle de la Grande = prix / 26). Autres graines de base (777000, 31415926, 99991) : posé 2:34 / 2:21 / 2:10 (OK), lent pire 3:22 / 3:38 / 3:29 : 3:38 vient d'un écart M3 (850) sur une graine à faible revenu, pas de A3. La fiche arbre §5 (A3 à 2 500, 16:00) est à corriger : A3 tombe à ≈ 10:50 posé.
- [agent] 8a : prix de départ (pièces) R1 70, C1 300, R2 380, M1 450, A1 600, R3 700, M3 850, C2 1 000, A2 950, A3 2 500, M2 2 700 : ordre « moins cher d'abord » = ordre de la fiche §5, revenu mesuré de `pose` (≈ 420 à 750 par minute). Seuil de secousse `SIM_PROGRESS.shakeGainThreshold` = 5 pièces (la fiche disait 6,5 et 3 cases oui / 7 non : le calcul exact donne 1 case à 6,5).
- [agent] 8a : durée du simulateur 15 → 20 minutes (P2' jusqu'à 20:00) ; P5, P6, P8 et G2 supprimés (P6' et P8' à l'étape 9) ; P2' : le temps qui reste jusqu'à 20:00 ne compte que s'il reste une nouveauté à acheter (l'arbre n'a plus de nouveauté après A3).

## Problèmes rencontrés
- Relecteur (8a) : 6 points. (1) Secouer et Garder sans action souris visible, (2) coins de garde non dessinés ni nommés → traités en 8b. (3) sauvegarde : comptage double possible des atterrissages et vente en cours perdue, (4) migration lue par notation d'objet (`constructor`) → renvoyés au developpeur. (5) série `earned` du sim en Float64Array (choix de performance, préexistant) → noté dans decisions.md. (6) sauvegarde non branchée → 8b.
- `git mv src/data/shop.ts src/data/tree.ts` a laissé le renommage dans l'index (non commité) : à inclure au commit.
- Un accent grave échappé cherché avec GNU sed est lu comme « début de tampon » et préfixe chaque ligne d'un accent grave : fichier recomposé abîmé, corrigé par un script Node.
- Sans les types de Node, `process` est inconnu de `tsc` : `simulate.ts` déclare seulement `process.argv`.
- D2 : le joueur simulé qui doit lâcher sa poupée sur le feutre pour libérer le socle ; un ordre refusé (`busy`, les deux mains prises) est réessayé au tick suivant au lieu d'être perdu.
- Relecteur 8a, point 3 (corrigé, tests/save.test.ts) : une sauvegarde relisait toutes les poupées en route depuis la plus ancienne non finie. Leur pose, déjà comptée (`dollsPlaced`, loupe, pots, commandes), l'était une 2e fois ; une vente en cours était rejouée (commande livrée deux fois, gain perdu) ; une poupée déjà finie mais plus récente que la plus ancienne non finie était revendue. Correction : `SaveData.replay` liste les numéros en route (tapis, socle, feutre, mains) avec `counted` ; `Game.replay` est consommé par `depart` et la pose d'une poupée `counted` n'avance aucun compteur ; `nextIndex` n'est plus ramené en arrière ; une vente en cours est terminée dans l'instantané (gain ajouté à l'argent, chaîne non rejouée, Grande vendue comptée finie) ; l'amende d'un piège déjà retirée est rendue. Limite connue : une Grande pas finie qui était déjà posée recompte son arrivée quand on la rachète.
- Relecteur 8a, point 4 (corrigé) : `LEGACY_SHOP[id]` prenait « constructor » ou « toString » pour des articles : `Object.hasOwn` ; un article en double compte une fois ; `decodeSave` et `migrate` attrapent toute exception et renvoient null ; validation ajoutée (carnet de commandes complet, numéros entiers, `replay` ordonné et inférieur à `nextIndex`, Grandes finies ≤ achetées, argent ≥ 0).
- tests/grande.test.ts : les prix de la Grande en dur (2 500, 5 000, 10 000) cassaient quand l'equilibreur a changé `GRANDE.firstPrice` : ils sont calculés depuis les données.
- P3b : l'écart avant A3 (2 500 = 5 minutes de revenu, fiche) dépasse 2:30 (posé) et 3:30 (lent) ; non corrigé (prix de l'equilibreur). **Résolu par l'équilibreur (A3 et M2 à 1 500) : posé 2:16, lent 3:03.**

## Résultats mesurés
- 8a : `npm test` 433 tests (25 fichiers), `npm run lint`, `npx tsc --noEmit`, `npm run build` passent ; `npm run sim` ≈ 33 s ; `npm run sim -- --only P1,P2,Ch1,P3,D2,S1,A1` ≈ 8 s.
- Simulateur (graine 20261107, 20 min, 20 graines) : OK M1a (4,52), M1b (≥ 2,1 par minute), M1c (4,27), M1d (≥ 2,5 par tranche de 5 min), M2, P0 (1 à 7), P1 (pose 12,4 s médiane, pire 40,8 s ; lent pire 53,8 s), P2' (pose 4:40, lent 4:59), Ch1 (pose 89 % médiane, pire graine 65 % ; lent 81 %), A1 (1,000), D2 (réfléchie + 23,4 %, marteleur + 0,0 %), S1 (3 cases / 17), G1 (1,147 et 0,494), Contrôle R3, P7. ÉCHEC : P3 (b) écart entre deux achats posé 3:17 (> 2:30), lent 4:59 (> 3:30) ; (a) OK (0,0 s).
- Navigateur (Chrome muet, 1280×800) : liste de 4 nœuds + carte de la Grande, clic et touche 1 achètent, objectif de Secouer écrit (« Regarde 3 poupées à la loupe (0/3) »), 0 erreur console.

## Fichiers modifiés
- 8a, data : `src/data/tree.ts` (remplace shop.ts), `save.ts` (nouveau), `balance.ts`, `workbench.ts`, `controls.ts`.
- 8a, core : `src/core/game.ts`, `tree.ts` et `save.ts` (nouveaux), `bench.ts`, `doll.ts` (import).
- 8a, platform / input : `src/platform/saveStore.ts` (nouveau), `src/input/controls.ts`, `gamepad.ts`.
- 8a, sim : `progress.ts`, `progressCriteria.ts`, `simulate.ts`, `strategies.ts`.
- 8a, compilation seulement : `src/ui/hud.ts` (liste minimale), `src/render/feelEvents.ts`, `src/render/board.ts` (imports).
- 8a, tests : `tree`, `mains`, `save`, `sim-arbre` (nouveaux) ; `shop`, `grande`, `progress`, `orders`, `paint`, `forgone`, `feel-nouveautes` (adaptés). Docs : `docs/architecture.md`, `docs/environnement.md`, ce journal, `docs/decisions.md`.

## Commit
