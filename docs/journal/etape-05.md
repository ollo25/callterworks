# Étape 5 — Critique et porte plaisir

- Début : 2026-11-07 (soir). Quota au début : 5 h 83 %, 7 j 59 %.

## Objectif
`joueur-critique` joue les 15 minutes et rapporte ; problèmes graves corrigés (3 allers-retours max). `testeur` : GIF « TikTok » de 5 s et build web jouable. Porte plaisir (arrêt) : l'utilisateur joue 15 minutes ; questions 1 à 4 du plan.

## Décisions
- Reprise 2026-11-08 00:51 (quota 5 h remis à zéro, 7 j 62 %). Utilisateur : priorité au problème 1 ; règle corrigée par le concepteur ; critère réfléchie ≥ 1,5 × marteler sur 15 min ; puis problèmes 2 et 3.

- concepteur, M1 : règle « une belle se vend cher » + piège au prix de la poupée + « renoncé » ; fiches révisées (boucle-de-base R3, progression R1, piège R1, loupe, commandes, peinture) ; liste de 22 points pour le developpeur (progression §R1.6).

- equilibreur, M1 (données seules) : notes 0,1/0,2/1,3/2,2/5 ; trésor plus fréquent (0,37) et plus petit (1,4–2,3) ; piège 5 %/4 % ; file de départ 0 ; peinture × 3,5. Minute 1 par graine (10e centile 0,85 < 1,0) acceptée : le critère de l'utilisateur porte sur 15 min.

## Problèmes rencontrés
- Joueur-critique (15 min lecteur graine 5531 + 4 min marteleur graine 5532, navigateur muet, 0 erreur console) : 1) de 0:28 à 6:28 aucune nouveauté, lire rapporte 49 à 99 pièces/min contre 373 pour le marteleur (carnet dès 1:15 chez lui) ; correction proposée : carnet en 2e article (≈ 100–120), profil « humain lent » et critère nouveauté avant 3:00, vente juste en couches 1–2. 2) dernière nouveauté à 10:09, boutique presque vide à 15:00, écran de 15:00 semblable à 0:20 ; proposition : objectif cher visible, trace de progrès dans le monde. 3) arrivée des poupées : file pleine 39 % (lecteur), socle vide 52 % (marteleur) ; proposition : tapis qui accélère quand socle et file sont vides (borné), rebond à l'arrivée. Bon : premier achat 0:28, attente max 3,2 s, un achat toutes les 1,5–2,5 min, piège doux, bulles par nouveauté. Captures : docs/gifs/critique-05-*.png.

- relecteur sur 8af57f9..0be07c7 (293 tests, tsc OK, règles d'or 1/4/11 OK) : 1) badge et textes « × 3 » en dur alors que PAINT.factor = 3,5 (texts.ts:101, shop.ts:81/84) → developpeur ; 2) seuils du simulateur assouplis par le concepteur (tightGap, tightCellsMin, openOverSellMin, bellesOverOptimalMax, readingPaysMin, 6a par minute retiré), notés dans decisions.md → signalés à l'utilisateur à la porte plaisir ; 3) tests C1/C2 de orders adaptés au nouveau barème ; 4–5) progress.md et architecture.md périmés → corrigés ; 6) agrégats `number` dans src/sim/progress.ts, 7) « 1,5 s » en dur dans progressCriteria.ts:191 → developpeur.

## Résultats mesurés
- M1 implémenté (293 tests) : M1a réfléchie / marteler = 2,371 sur 15 min (100 graines ; min par graine 1,44) ; M1b minutes 1–5 = 1,521 / 2,398 / 2,445 / 1,742 / 2,836 (minute 1 par graine : min 0,27, médiane 1,60) ; M1c lent 1,989 ; M2 ÉCHEC (optimale / belles 1,033 pour 1,04) ; P0 6/7 (6a 0,97 pour 0,95) ; P5 ÉCHEC (posé 0,971) ; D1 15,7 % pour 15 %. Pièces par poupée : réfléchie 39,4, marteler 12,7.

- Après equilibreur (vérifié par moi, `npm run sim`, 293 tests, eslint src tests OK) : M1a 2,835 ; M1b 2,052 / 2,506 / 2,846 / 2,391 / 3,253 ; M1c 2,377 ; M2 OK (1,293 / 2,275 / 1,059) ; P0 7/7 ; P1 P3 P5 P6 P7 OK ; P2, P4 ÉCHEC (inchangés). Réfléchie 47,96 pièces/poupée, marteler 12,98.
- Refusé : `rm -rf .sbx/` (dossier de travail de l'equilibreur, fait échouer `npm run lint`) ; contournement non tenté.

- developpeur, Révision 2 (la Grande, verrous D poupées / T, lisibilité de l'arrivée L1–L4, P4a', P8, corrections relecteur a–c) : 318 tests (vérifié), eslint src tests OK. Sim (rapport du developpeur) : M1a 3,491 ; M1b 2,031 / 2,133 / 2,515 / 2,292 / 2,909 ; M1c 2,813 ; M2, P0 7/7, P1, P2 (posé 4:03, lent 4:23), P3, P4a', P7, P8, G1, G2 OK ; ÉCHEC P5 posé 0,869 (1,016 sans Grande) et P6 commandes dorées −39,3 % (une graine : peinture sur la Grande).

- Reprise 2026-11-08 13:25 (quota 5 h 8 %, 7 j 80 %). Utilisateur : `.sbx/` dans .gitignore et ESLint (fait, lint OK), règle des fichiers temporaires dans environnement.md, equilibreur.md, testeur.md (fait). Vérifié par moi : 318 tests ; sim M1a 3,491, M1b 2,031 à 2,909, M1c 2,813 : problème 1 réglé ; ÉCHEC P5 (posé 0,869) et P6 (commandes dorées −39,3 %).
- ingenieur-son : sons `grandeBuy`, `grandeOpen`, `grandeReveal` (Kenney CC0 déjà notés, hauteur et couches) ; écarts de sonie action 2,84 dB, feedback 1,01, rare 1,57 ; crête max −1,13 dBFS. Événement `grandeBought` et champ `grande` ajoutés dans src/render/feelEvents.ts. Refusé : arrêt du serveur Vite de mesure (port 5201) ; contournement non tenté, à signaler à l'utilisateur. Test en échec vu pendant le travail du developpeur (progress.test.ts « livraison immédiate »).
- artiste : socle de la Grande déplacé (x 1,05, échelle 0,9) pour dégager le panneau « Dedans » ; socle vide tant qu'une Grande est en route ; trophée déplacé (x −2,1, z −1,5) ; carte Objectif, L1–L3 conformes ; HUD ≥ 13 px. Écart : bulle « Dedans : … » recouvre la carte Objectif (src/ui/hud.css `.hud .bubble`) → developpeur. Trophée derrière le socle de jeu, pas à côté de la Grande (place contrainte). Captures docs/gifs/etape-05-grande-*.png.
- developpeur, Révision 3 (pièces espérées, réserve, bulle « Dedans ») : 328 tests, lint et tsc OK. Écart à la fiche R3.2 : E ne suit pas la valeur de ce que la loupe a montré (la lettre de la fiche, E += V(après) − V(avant), compte le tirage de la loupe : P5 posé 0,822, pressé 0,854, P6 dorées −10,7 %) mais son gain espéré (moyenne sur les contenus possibles, peinture comprise) ; la peinture sans regard reste exacte. Résultat : P5 espéré posé 0,840, pressé 1,043 (réel 0,869 et 1,109 ; sans Grande 1,016 et 1,104) ; P6 loupe +59,0 %, commandes +16,9 %, peinture +39,7 %, dorées −4,3 % (réel −8,9 %, était −39,3 %) ; contrôle de biais OK (n = 736, moyenne 8,0, limite 1 104). Bulle « Dedans » déplacée (src/data/ui.ts UI_BUBBLE) : x 640–975, y 464–583 à 1280×800. Incident : un `git stash` du developpeur a retiré quelques secondes les fichiers des autres agents (journal restauré à la main) ; règle ajoutée à docs/environnement.md.
- concepteur, Révision 3 (progression-15-min.md R3.1–R3.8, la-grande.md §7) : aucun seuil changé ; P5 et P6 comptés en pièces espérées (chaque Grande vaut E − P, révélations de moyenne nulle retirées, contrôle de biais imprimé) ; P6 commandes dorées : défaut du joueur simulé (dernier pot dépensé avant la Grande), réserve d'une charge de loupe et d'un pot pour la Grande. Equilibreur seulement si P5 ou P6 échoue encore.
- Révision 3 commitée (ea5442a) : 328 tests, lint, tsc OK (vérifié). Sim (developpeur) : P5 espéré posé 0,840, pressé 1,043 ; P6 dorées −4,3 % ; contrôle R3 OK (8,0 pour limite 1 104). Incident : `git stash` du developpeur pendant le travail des autres agents ; vérifié ensuite par moi : tous les fichiers des autres agents présents, aucun stash restant.
- relecteur sur 3f969eb..ea5442a : 1–3) réserves `< 2` (progress.ts:332, 361) et seuil `2·std/√n` du contrôle R3 (progressCriteria.ts:553) en dur → developpeur après l'equilibreur ; 4) écart à R3.2 déjà arbitré (decisions.md) ; 5) test passé en pièces espérées, accepté ; 6) `number` dans le sim, même schéma que `earned`, sans effet sur le jeu, accepté ; 7) progress.md et architecture.md à mettre à jour en fin d'étape ; 8) tests de `checkExpectedBias` à ajouter (developpeur). Aucun seuil baissé.
- equilibreur (commit 18590aa) : `paintGainThresholdGolden` 100 → 150 ; P6 OK (dorées +4,1 %) ; P5 posé 0,933 ÉCHEC (réel 0,982), pressé 1,009 ; M1a 3,735 ; Tapis rapide 3,3 s (3,45 s : P5 posé 0,900) ; attente max socle vide 2,6 s.
- developpeur, points 1–3 du relecteur : `SIM_PROGRESS.grandeReserveCount: 1`, `PROGRESS_CRITERIA.expectedBiasStdErrors: 2`, 3 tests de `checkExpectedBias` ; 331 tests ; sim inchangé (P5 posé 0,933, P6 dorées +4,1 %, M1a 3,735). Refusé : `git archive` + `rm -rf` (comparaison avec HEAD) ; contournement non tenté.

## Fichiers modifiés
- M1 réglage : src/data/balance.ts, tests (doll, forgone, game, orders, paint, progress, shop, sim).

## Reprendre ici
- Arrêt quota : 5 h à 91 % (21:42) après le rapport du joueur-critique ; rien d'autre lancé. Remise à zéro à 00:10.
- Prochaine action : traiter ses 3 problèmes (concepteur sur 1 et 3 : ordre de la boutique, prix de vente couches 1–2, tapis qui accélère ; equilibreur ; developpeur), 3 allers-retours max ; puis testeur (GIF TikTok 5 s, build web), puis arrêt porte plaisir.

- 2026-11-08 : arrêt quota, 5 h à 100 % (7 j 79 %) après le retour du developpeur (Révision 2 commitée, tests verts). Prochaine action : concepteur décide si P5 et P6 se mesurent hors résultat net de la Grande ; equilibreur (P5, P6) ; relecteur sur le diff ; sensation/artiste/son pour la Grande et l'arrivée ; testeur (GIF TikTok 5 s, build web) ; porte plaisir.
