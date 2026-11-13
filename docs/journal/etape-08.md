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
- Relecteur (8b) : aucune violation bloquante. (1) nombre de raccourcis 1 à 3 en dur dans treeModel.ts → corrigé par le chef (`KEYS.buy.length`). (2) tessellation 8 de l'anneau de garde en dur, (3) `saveNow()` sort tôt si le tick n'a pas avancé (achat sauvé au tick suivant), (4) panneau recalculé à chaque image (coût faible) → reportés, gravité très basse.
- Commande `python -` lancée par erreur par le chef : attendait l'entrée standard, arrêtée ; aucun effet.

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

## 8b : panneau de l'arbre, boutons, 2e main, plongée, sauvegarde (developpeur, 2026-11-12 14:52 à 15:20)

### Dates et quota
- Quota lu dans `.claude/usage.json` au début et à la fin : 5 h = 45 %, 7 j = 28 % (le fichier n'a pas changé : `updatedAt` identique).

### Objectif
- Panneau de l'arbre (4 états sans la couleur, silhouettes, 3 objectifs lointains, textes >= 12 px) ; achat souris, clavier et manette ; Secouer et Garder visibles à la souris ; coins de garde dessinés et nommés ; 2e main dessinée ; plongée de caméra hors du HUD ; sauvegarde branchée (`?neuf`). Pas de changement de prix.

### Décisions (copiées dans docs/decisions.md)
- [agent] Panneau à droite, 480 px (fiche : environ 35 %), 2 colonnes ; ouvert il recouvre « Dedans » et cache la carte de la Grande et le bouton « Arbre ». Raison : tous les nœuds tiennent à 1280×800 sans défilement (mesuré : 763 px de contenu pour 767 px de hauteur de panneau).
- [agent] T1 et P★ = cartes « Bientôt » sans prix (`FAR_GOALS`). Raison : la fiche §3 demande trois objectifs lointains dès 0:00, seule la Grande existe en nœud.
- [agent] Secouer et Garder : un bouton chacun + clic droit pour secouer (fiche §2.3). Poser sur un coin garde déjà (8a).
- [agent] `?neuf` et `?seed=N` ne lisent ni n'écrivent la sauvegarde ; écriture toutes les 10 s si la partie a avancé, après un achat, à `visibilitychange` caché et `pagehide`.
- [agent] Plongée : `diveScale` plus faible loin du socle (`offCenterEase` 0,6, `offCenterRadius` 2). Au socle, aucun changement.
- Les chiffres (prix, objectifs) ne changent pas.

### Problèmes rencontrés
- Panneau trop haut (873 px pour 776) : noms qui passaient à la ligne à cause de la lettre de nature et des cases vides, cartes lointaines trop longues. Corrigé : lettre de nature seulement sur les silhouettes, cases vides cachées, cartes lointaines à deux lignes (effet et état retirés quand le chemin les dit).
- Mesure de la plongée sans effet au premier essai : le module `graphics.ts` importé par la page n'était pas celui que lit `cameraDive.ts` (Vite ajoute `?t=` après une modification). Corrigé en important l'URL relevée dans `performance.getEntriesByType('resource')`.
- Budget d'appels : 40 avec deux maillages par coin de garde ; 38 avec deux `InstancedMesh` (disques, anneaux).
- Test « Garder » : `putAtSocle` vide l'établi (il avait sorti la poupée du coin) ; `putAt` au socle.
- `createFeelEvents` ne lisait que `game.phase` : un détecteur par main (`{ hand: 2 }`), seule la main 1 annonce les événements de la partie ; `juice.ts` additionne les pièces en vol et les amendes des deux mains.

### Résultats mesurés
- `npm test` : 475 tests (28 fichiers, +36 : arbre-ui, autosave, mains-rendu) ; `npm run lint`, `npx tsc --noEmit`, `npx prettier --check src tests`, `npm run build` passent. `npm run sim -- --only P1,P2,Ch1,P3,D2,S1,A1` : tous OK, résultats identiques à 8a (6,4 s).
- Navigateur (Chrome muet relu dans `chrome://version`, 1280×800, `?debug&neuf&seed=289`) : 0 erreur, 0 avertissement. Achat à la souris (clic sur la carte Loupe : 5 000 → 4 930, R1 acheté), au clavier (T, Entrée sur R1 puis ↓ Entrée sur R2 : R1, R2), à la manette simulée (Menu, A, ↓ A, → ↑ A : R1, R2, C1) ; touche 1 panneau fermé achète C1. Panneau en niveaux de gris (`filter: grayscale(1)`) : les 5 états se lisent (docs/gifs/etape-08b-arbre-gris.png). Texte le plus petit : 12 px (sous-titre de Peindre, existant), panneau 13 à 18 px.
- Panneau ouvert, 6 s d'ouvertures en boucle : 60,1 i/s, 38 appels de rendu au plus, 19 géométries, 4 textures.
- Sauvegarde : écrite juste après un achat ; rechargement = mêmes achats, même argent, même graine ; `?neuf` et `?seed=5` : sauvegarde inchangée après 11,5 s ; une écriture = 0,1 ms.
- Plongée : 483 places × 5 couches, comptoir et coins de garde sous le HUD 137 cas → 0, hors écran 354 → 0. Reste 28 têtes de poupée sous « Dedans » (fond droit du feutre, 14 à la couche 1).
- 2e main : deux ouvertures en même temps dessinées (docs/gifs/etape-08b-deux-mains.png), pièces des deux mains, 0 erreur.

### Fichiers modifiés (8b)
- Nouveaux : `src/ui/treeModel.ts`, `src/ui/treePanel.ts`, `src/input/tree.ts`, `tests/arbre-ui.test.ts`, `tests/autosave.test.ts`, `tests/mains-rendu.test.ts`, quatre captures `docs/gifs/etape-08b-*.png`.
- Modifiés : `src/core/game.ts` (`freeGuardSlots`, `canKeep`), `src/data/` (controls, workbench, save, texts, tree, ui, board, feel, graphics), `src/input/` (controls, gamepad, gestures), `src/platform/saveStore.ts`, `src/render/` (board, cameraDive, feelEvents, juice), `src/ui/hud.ts`, `hud.css`, `src/main.ts`, `docs/architecture.md`, `docs/decisions.md`, `docs/environnement.md`.

### Limites connues, à juger
- Manette physique non essayée (simulée dans la page). Les textes jaillissants des deux mains se posent au même endroit de l'écran (ils se recouvrent si les deux révélations coïncident). Le panneau ouvert cache le comptoir et « Dedans ». Le curseur du panneau revient sur la première carte achetable à chaque ouverture.

## Testeur, critère de l'étape 8 (2026-11-12)

- `npm test` : 475 tests (28 fichiers) OK ; test « aucun nœud n'a de condition de temps ni de poupées posées » (tests/tree.test.ts) présent, 1 passé sur 1 lancé seul (`-t "aucun nœud"`). `npm run lint` OK, `npm run build` OK (avertissement 500 kB habituel).
- `npm run sim` complet (31,6 s) : aucun ÉCHEC. P0 7/7, M1 a à d OK (M1a 4,5 sur 20:00 selon 8a ; M1b minute 1 à 5 de 2,13 à 2,88 ; M1d tranches 2,50 / 3,93 / 5,78 / 3,69 ; M1c OK), M2, P1 (posé 12,4 s médiane, pire 40,8 s ; lent pire 53,8 s), P2' (plus grand écart posé 4:24, lent 4:46, jusqu'à 20:00, aucune nature à la suite ; A3 posé 10:51 médiane, lent 12:48), Ch1 (posé 97,8 % médiane, pire graine 88,7 % ; lent 97,3 %), P3 (a : 0,0 s ; b : posé 2:16, lent 3:03), A1, D2, S1, G1, Contrôle R3, P7.
- Navigateur : Chrome 156 `--mute-audio` relu dans `chrome://version` (vrai), `npx vite --port 5271`, 1280×800, `?debug&neuf&seed=289`. Console : 0 erreur, 0 avertissement sur toutes les parties.
- Textes : plus petite taille calculée 13 px (74 éléments avec texte, panneau fermé ou ouvert ; 62 dans le panneau).
- Niveaux de gris (`filter: grayscale(1)`) : états lisibles par le contour (double = curseur, épais = achetable, pointillé = verrouillé) et par les mots « Acheter » / « Après : … » / « Bientôt » ; capture de la mesure en gris non rangée dans docs/gifs (voir etape-08b-arbre-gris.png).
- Achat : souris (clic sur la carte Loupe : R1, 100 000 → 99 930) ; clavier (T ferme, T rouvre, ↓ jusqu'à une carte achetable, Entrée : R2 ; Échap ferme) ; manette simulée (`navigator.getGamepads` remplacé) : Menu ouvre, croix ↓, A achète M1, B ferme. Le curseur peut se poser sur une carte verrouillée (Secouer) : Entrée / A n'achète alors rien (attendu).
- Images/s, panneau ouvert, 2 × 5 s : fenêtre active 60,0 et 59,9 i/s ; fenêtre inactive 10,0 et 10,0 i/s (hasFocus forcé à faux par script : voir « Non vérifié »). 23 appels de rendu, 14 géométries, 4 textures, stables.
- Rechargement (`?debug`, sauvegarde réelle, 2 achats) : mêmes achats R1 R2, même graine, même argent (99 550), tick 82 → 113 ; `?debug&neuf` : 0 achat, autre graine.
- GIF : docs/gifs/etape-08-arbre.gif (960×540, 5,0 s, 76 images, 2,3 Mo) : ouvrir l'arbre (T), survoler et acheter la Loupe (70 pièces), fermer, utiliser la loupe (L : charges 3 → 2, « Loupe : une Belle (21) »).
- Non vérifié : manette physique ; perte de focus réelle de la fenêtre (le script force `document.hasFocus()` à faux ; la méthode CDP à deux fenêtres de docs/environnement.md n'a pas été rejouée) ; 28 têtes de poupée sous « Dedans » (limite déjà notée par le développeur).

## Joueur-critique (2026-11-12)
- 2 parties de 12 min, joueur réfléchi (0,9 à 2 s par décision) ; la 1re est invalide (erreur de clic de son script). Note 6/10. 0 erreur console.
- (1) La Grande n'arrive pas en 12 min : 362 pièces/min mesurées contre 420 à 750 supposées par le sim ; il manque 1 451 à 12:00 ; la carte dit « arrive bientôt » au lieu de sa condition (Peinture dorée).
- (2) « Garder » ne rapporte rien : poupée gardée de 2:17 à 12:00, jamais livrée ; rien n'indique quoi garder.
- (3) Deux mains peu visible au clavier : aucune double ouverture échantillonnée de 9:11 à 12:00.
- Ce qui marche : aucune attente morte > 3 s ; 8 achats en 12 min (écart max 2:51) ; secouer lisible.
- Question pour l'humain : « À la 12e minute, avais-tu vu la Grande ? Sinon, as-tu eu envie d'économiser pour elle ? »
- Les 3 problèmes ne sont pas encore traités (arrêt quota).

## Reprendre ici
- Arrêt quota : 5 h = 91 %, 7 j = 36 % (lu le 2026-11-12 vers 15:57, heure de Paris) ; remise à zéro à 19:00. 8a (77947da) et 8b (44e8010) commitées ; critère du testeur entièrement OK.
- Prochaine action : traiter les 3 problèmes du joueur-critique (≤ 3 allers-retours) : (1) equilibreur : profil réfléchi lent à décider (0,9 à 2 s) dans le sim, A3 avant 10:00 pour lui ; developpeur : la carte de la Grande affiche sa condition (`shopSoon` dans texts.ts). (2) concepteur puis developpeur : signaler une poupée gardée utile à une commande (ou la marquer inutile), sinon reporter à l'étape 9 (vitrine, collectionneur) avec raison. (3) concepteur : avec M3, la chaîne ouverte glisse-t-elle seule sur le feutre ? Puis commit et étape 9.

## Reprise (2026-11-13 14:27, heure de Paris)
- Quota : 5 h = null (non renseigné), 7 j = 36 %. Traitement des 3 problèmes du joueur-critique : equilibreur (problème 1) et concepteur (problèmes 2 et 3) en parallèle, fichiers séparés.

## Équilibreur : problème 1 du joueur-critique (2026-11-13)
- Le sim avait déjà un temps de décision par profil (`PLAYER_PROFILES`, src/data/balance.ts : pose 0,8 s, lent 1,5 s). Aucun profil ne rendait 362 pièces par minute : `lent` donne 482 sur 12 min. Balayage de `decisionSeconds` (20 graines, optimale+, 12 min, ancien arbre) : 0,8 → 632 ; 1,5 → 482 ; 2 → 441 ; **2,5 → 373** ; 3 → 301 ; 4 → 221. Profil `humain` = 2,5 s (achats médiane R1 0:24, C1 1:37, R2 2:27, M1 3:41, A1 5:50, R3 8:09, M3 10:19, A2 12:05 ; A3 16:04).
- Code minimal dans src/sim : série `humain` dans `runSuite`, critère **H1** (`checkHumain` : A3 avant `PROGRESS_CRITERIA.humainGrandeMinutes` = 10 min, médiane ; imprime revenu, écart max et achats), 3 tests Vitest.
- A3 (prix de la 1re Grande, `GRANDE.firstPrice`) 1 500 → 650. Balayage pour `humain` (A3 médiane) : 1 500 → 16:04 ; 800 → 10:12 ; 750, 700 → 10:12 ; 650 → 7:59 ; 600 → 7:48 ; 500 → 7:14. Seuil net à 700 (prix de R3 : en dessous, A3 passe avant R3). Valeurs finales pour les profils (médiane / pire graine) : humain 7:54 / 11:45 ; pose 4:32 / 6:29 (10:51 / 13:08) ; lent 5:48 / 8:29 (12:48 / 15:29).
- Mesures finales `humain` : 387 pièces par minute sur 12 min (373 avant, la Grande rapporte), plus grand écart entre achats médiane 2:49, pire graine 3:38, socle vide 0,0 s (plus longue attente sans choix : aucune attente de plus de 3:38 sans achat possible ; Ch1 posé 97,6 %).
- **Contrôle R3 échouait** (n = 693, moyenne 236, limite 169) pour tout prix testé de 600 à 675. Cause : les profils jouent les mêmes graines, leurs Grandes sont presque les mêmes (n gonflé). Vérifié : même avec 1 500, 3 graines de base sur 5 échouent ; `humain` sur 10 graines de base × 20 : moyenne 134,5, erreur-type 158, z = 0,85. Correction dans `checkExpectedBias` (src/sim) : la série M1 réfléchie (100 graines) seule quand elle est présente ; passe sur les 5 graines de base. Test ajouté.
- Robustesse sur d'autres graines de base : 99991 tout OK ; 777000 P3b lent 3:30 (échec) et 31415926 P1 pire 52 s lent 66,8 s (échec) : les deux échouent déjà avec A3 à 1 500 (777000 : posé 2:34, lent 3:22), non causés par ce réglage. Marteleur : paie A3 à 10,8 min (6,0 pour pose) ; test « le marteleur n'a jamais de Grande » réécrit.
- Problème 1, partie carte : `TEXTS.shopSoon` supprimé ; `grandeLockText(game)` (src/ui/treeModel.ts) : « Après : Peinture dorée » (parents de A3 non possédés) ou « Après : la Grande en cours » (2e Grande) ; la carte du HUD l'affiche. 1 test.
- `npm test` 478 tests OK ; `npm run lint`, `tsc --noEmit`, `prettier --check` OK ; `npm run sim` complet : aucun ÉCHEC.

## Correction des problèmes 2 et 3 du joueur-critique (developpeur, 2026-11-13)
- Consigne : RG1 à RG3 et RM1 à RM3 de la fiche (Révision étape 8), tests RG-T1, RG-T2, RM-T1, RM-T2, critères D2 (sans déplacement), K1, K2. Quota lu : 5 h 32 %, 7 j 43 % (.claude/usage.json, 2026-11-13).
- Fait : `ORDERS.keptShare` 0,34 et 3e nombre `tailor` (`kind` et `which` inchangés, testé sur 3 000 numéros) ; `demandOf`, `ui/keepModel.ts` (texte RG1) ; action `deliver` (touche C, croix ←, bouton de la carte) ; `SOCLE2` et ses règles (core, rendu, silhouette sans M3) ; étiquette stable (`defaultTarget`, `syncSelection`, `endChainSelection`) ; simulateur sans `toSecondHand`, avec la politique de garde. Détail : docs/architecture.md, « Garder rapporte et 2e socle ».
- Décisions : voir docs/decisions.md (2026-11-13, developpeur). Écart à la fiche : place du 2e socle (x = −1,8, feutre étendu, tapis raccourci) ; sauvegarde non versionnée de plus (aucun champ ajouté).
- Problèmes : le 1er essai (2e socle à −1,5) faisait chevaucher les piédestaux ; la ligne « ce que dit la poupée gardée » placée sous le coin recouvrait le 2e socle, donc placée au-dessus de la tête (ancrée sur les points de note).
- Résultats : `npm test` 507 tests (30 fichiers) OK, dont `tests/orders-gardees.test.ts` (RG-T1, 7 tests) et `tests/garde-deux-socles.test.ts` (RG1, RG-T2, RM1, RM-T1, RM2 = RM-T2, 22 tests) ; `npm run lint` et `npm run build` OK (avertissement 500 kB habituel) ; `npm run sim` complet (35 s) sans ÉCHEC : D2 réfléchie 1 437 → 1 779 poupées (+ 23,8 %), marteleur + 0,0 %, 71,8 poupées au 2e socle par partie, aucun déplacement ; K1 148 livrées sur 165 gardées (89,7 %, 8,3 gardées par partie, 20 graines de 10 min) ; K2 93 244 → 101 632 pièces espérées (+ 9,0 %) ; M1, H1, A1, P7 inchangés.
- Navigateur (Chrome `--mute-audio` relu dans `chrome://version`, 1280×800, `?debug&neuf&seed=289`) : garder une poupée de couche 3 (R), carte « ✓ ta poupée gardée convient » + « [C] Livrer 83 », clic sur le bouton : argent + 83, commande remplie, coin libéré ; avec M3, deux poupées posées (socle et 2e socle), Espace puis Espace donne deux ouvertures en même temps (`phase` et `phase2` à `opening`), l'étiquette passe seule à la 2e poupée ; 33 appels de rendu au plus, texte le plus petit 13 px, 0 erreur et 0 avertissement console. Captures dans le scratchpad (k3-convient.png, m1-deux-poupees.png, m3-deux-ouvertures.png).
- Non vérifié : manette physique (la croix ← n'est vérifiée que par `padCommands`) ; ressenti réel du pouls de la poupée gardée (pas de GIF) ; lecture en niveaux de gris des nouvelles lignes (mots et symboles « ✓ », « ∅ », « 🔒 » présents, pas de capture grise).
- Reprendre ici : relecteur, puis joueur-critique ; question à l'humain à la porte plaisir : « Après le coin de garde, as-tu gardé une poupée pour un client, et l'as-tu livrée ? » et « Après Deux mains, as-tu ouvert deux poupées en même temps sans le chercher ? ». Pas de commit fait.

## Testeur : Garder (RG) et Deux mains (RM) (2026-11-13)

- `npm test` 507 (30 fichiers) OK ; `npm run lint` OK ; `npm run build` OK (avertissement 500 kB habituel).
- Navigateur : Chrome 157 `--mute-audio` relu dans `chrome://version` (vrai), 1280×800, `?debug&neuf&seed=289`, argent donné par `game.money` (750 puis 850), achats au clavier (T, chiffre, T). Joueur simulé au clavier seul (KeyR, KeyC, Space ; 0,9 à 2 s de lecture ; jamais de souris, de saisie ni de déplacement).
- Livraison d'une poupée gardée : 2 livrées sur 3 gardées en 310 s de jeu après M1 + C1 ; la 1re à 73,6 s (critère : ≥ 1 en 5 min) OK.
- Doubles ouvertures après M3 : 23 en 177 s sur la fenêtre de 3 min (la 1re à 3,5 s ; critère : ≥ 3) OK.
- Textes nouveaux (taille calculée, contraste luminance texte/fond du panneau) : « ✓ ta poupée gardée convient » 15 px, 13,7:1 ; « [C] Livrer 320 » 17 px, 15:1 ; « ✓ Un client la paiera jusqu'à × 2 » sous la poupée gardée 14 px, 13,7:1 ; « Un client la paiera… » / « ∅ Aucun client ne demande la couche N » 13 px, 9,7:1 ; bouton « [R] Garder » 17 px. Plus petit 13 px (≥ 12) OK. Niveaux de gris (`filter: grayscale(1)`) : lignes lisibles, sens porté par ✓ / ∅ et les mots (capture gris-5, vue).
- Images/s (10 s sans autre mesure) : 59,9 (phase Garder) et 59,9 (phase Deux mains) ; appels de rendu 25 à 37, géométries 23, textures 4. Console : 0 erreur, 0 avertissement ; 0 exception du script.
- Défaut mineur vu en niveaux de gris : la pastille de note « ●●●○○ » de la poupée gardée chevauche le bord bas de la ligne « ✓ ta poupée gardée convient » (carte à gauche).
- GIF : docs/gifs/etape-08-garder-deux-mains.gif (960×600, 95 images à 12 i/s, 6,8 Mo) : 3 extraits collés (garder 2,2 s ; livrer 3,0 s, « LIVRÉ +42 » ; deux ouvertures 2,6 s), même partie, coupures entre extraits.
- Non vérifié : manette physique ; que le joueur humain trouve le geste (mesuré avec un script) ; le script lit l'état du core (`bestDelivery`, `canKeep`) pour décider, les touches sont envoyées en `KeyboardEvent` sur `window`.

## Commit
- 77947da (8a), 44e8010 (8b), cf82189 (progress).
- 49c4f1a (critique 1), 0b5c046 (critiques 2 et 3).

## Fin
- 2026-11-13 vers 15:50 (heure de Paris). Quota à la fin : 5 h = 1 % (nouvelle fenêtre), 7 j = 48 %. 507 tests, sim complet sans échec.
