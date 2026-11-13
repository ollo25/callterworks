- Etape 1 rev.2 : trésor P=0,22 (2,4-4,0 x base5) + tapis 3,65 s => 7/7. P x moyenne gardé ~46 (seuil du coeur inchangé).
- Levier tapis : 3,6 -> 3,7 monte 6a/min en marge (0,94 -> 0,93) mais mange la marge du critère 7 (3,6 % -> 4,7 %) ; 3,8 casse 7.
- 4c dépend surtout de P (s/poupée optimale ~3,85 limitée par le joueur, pas par le tapis).
- Tests à recalculer après changement : doll.test (treasureBounds, bornes), sim.test (valeur du coeur, 209,5), game.test (ticks du tapis = ticksFor(interval)).
- Méthode : boucle bash sed + grep sur la sortie du sim pour balayer un paramètre vite (npm run sim = 10 s).

## Etape 4 (progression 15 min, 2026-11-07)
- Robustesse : un réglage qui passe sur la graine de base peut échouer sur d'autres (bruit +-5 % sur P5/P6, P3b lent très sensible). Script scratch rob2.ts : runSuite(base)+checkProgressCriteria sur 4 graines de base (20261107, 777000, 31415926, 99991) ; n'accepter que si tout passe sur les 4.
- P2 (écart <= 5:00 incl. dernier écart dorées->15:00, posé ET lent) est structurellement impossible par les données : revenu posé-meilleure graine / lent-pire graine ~2,2 alors que la fenêtre [10:00 ; 15:00] n'admet que 1,5. Ne pas s'y acharner ; rapporter.
- P4 (marteleur <= 35 %) exige tapis <= ~3,0 s, ce qui fait tomber P5 posé (1,03 à 3,0 ; 1,06 si Tapis express avant les derniers articles). Ordre de priorité : P5 gagne.
- P5 monte surtout avec les commandes (gap 2->1 et multiplicateurs o2/o3/o5 2->2,5) : belles+ est limité par le tapis, optimale+ par le joueur ; les outils communs (peinture) réduisent l'écart.
- Dorées négatives = politique de peinture trop avide : seuil `paintGainThresholdGolden` 40 -> 100 les rend positives (le bruit est fort : 60 -> -0,2 %, 80/100 -> +5 %, 130 -> -4,6 %). Delay 40 n'aide pas ; share 1/2 aggrave ; mult 4,5 donne +7 à +10 % sur 4 graines.
- D1 (peinture cœur vs c4 < 15 %) : rechargeDolls pot 15 -> 10 (12 ne suffit pas : 16,5 %).
- Prix : lent-pire-graine a des minutes à 80-120 pièces ; pour P3b <= 3:30 les pas de prix doivent rester <= ~300 passé 3 min. Résultat : joueur posé a tout acheté vers 6 min (pièces non dépensées ~4500) -> le dire au chef.
- Tests de prix : écrire les attentes à partir de SHOP/ORDERS (Math.round(26 * o2.mult)) pour qu'un rééquilibrage ne casse plus.

## M1 marteler ne paie pas (2026-11-08)
- Le marteleur gagne surtout par les trésors (variance) : 5x plus de trésors que le lecteur. Ce qui a marché : trésor plus fréquent et plus petit (P 0,22 -> 0,37, x moyenne 46 gardé), startQueue 2 -> 0, facteurs de note bas aux notes basses et Superbe 5 (vendre vaut moins, lire plus), piège peu utile (amendes ne changent presque rien), Belle 1,3.
- Outil efficace : recherche aléatoire parallèle (11 sandbox node, copie de src/{core,data,sim} dans un dossier du dépôt pour trouver node_modules) + évaluateur JSON ; objectif sur 300 graines (100 seules = surapprentissage du 10e centile). 2,5 s/éval ; ~15 s/tour.
- ERREURS : (1) lancé 2 orchestrateurs sur les mêmes sandboxes (logs mêlés) : toujours TaskStop l'ancien avant ; (2) laissé .sbx/ dans le dépôt (rm refusé) -> ne jamais créer de dossier de travail dans le dépôt, utiliser le scratchpad + junction.
- Tests de valeurs : réécrire les attentes depuis SHOP/PAINT/ORDERS/PRICE_TABLE ; startQueue 0 casse les tests "la suivante arrive" (helper awaitDelivery).
- P5 posé monte avec PAINT.factor (3 -> 3,5 : 1,046 -> 1,072) et D1 (peinture c4 devenait 0 gain) aussi.

## Etape 5 R3.5
- Balayage : sed sur balance.ts + npm run sim dans une boucle bash ; trancher les ex aequo sur 60 graines (SIM_PROGRESS.seeds temporaire) ; toujours restaurer et vérifier git diff. P5 posé est structurel (tapis insuffisant).

## Etape 8a P3b (2026-11-12)
- P3b (écart entre achats) = prix / revenu du moment : le revenu pose vaut ≈ 780/min à 11:00, donc un nœud > ~1 700 casse le lent pire graine (3:30). A3 2500 -> 1500 et M2 2700 -> 1500 : posé 2:16 / lent 3:03. G1 ne dépend pas du prix de la Grande (échelle = prix/26).
- Baisser A3 seul fait empirer le lent (M2 devient le plus long écart après la Grande) : baisser les deux. Le lent pire graine reste fragile sur d'autres graines de base (3:22 à 3:38, écart M3 sur une graine pauvre).
- Outil : scripts scratch dans $TEMP/eq (setp.mjs patche les prix par id depuis une copie .orig ; rob.ts sur 4 graines). ERREUR : sed "s/price: X/.../" de restauration a écrasé un autre nœud au même prix : toujours patcher par id depuis la copie.
- Node sous Git bash : imports absolus = file:///C:/... ; les \s \d d'un heredoc sont mangés : utiliser [^] et [0-9].

## Etape 8 humain (2026-11-13)
- Profil mesuré par le joueur-critique : calibrer decisionSeconds par balayage (prof.ts : mute PLAYER_PROFILES.x à l'exécution). 2,5 s = 373/min = humain réel (362). A3 avant R3 exige prix < 700 (ordre « moins cher d'abord »).
- Contrôle R3 (biais) : profils = mêmes graines => n gonflé, faux échecs ; tester sur plusieurs graines de base avant d'accuser un réglage. Corrigé : série M1 seule.
## Etape 9 (2026-11-13)
- `npm run sim -- --only P3,P2,Ch1,P8,P6,Ch2` = 25 s (le complet 3 min 30). Scratch gaps.ts (runSuite+buyGaps) donne le plus grand écart par graine et la paire de nœuds : indispensable pour P3b.
- P3b : l'écart est prix / revenu du moment ; lent pire graine (19) = A5a -> C4 à ~420/min. Prix 1300/1340/1380/1420/1460 : posé 2:21, lent 3:07 ; fragile sur d'autres graines de base (posé 2:37). Un défaut P6' (C4 +2,8 %) venait du moment d'achat, pas des facteurs : régler les prix d'abord, remesurer P6' après.
- V1'a structurel : refuser à tau=30 exige K_c >= 48 600 ou r_5 <= 0,054 ; leviers data inexistants (poids de note unique). Proposer tau lointain 12 min ou Superbe c5 plus rare (code).
- ERREUR : backticks dans un node -e "..." sous bash = exécutés ; écrire les fichiers par heredoc 'EOF' (fix.mjs).
