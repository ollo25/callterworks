# Fiche : squelette du gameplay — établi, arbre de compétences, prestige (étape 6)

Auteur : concepteur, 2026-11-11 (fini le 2026-11-12). Origine : retour de la porte plaisir du 2026-11-08 (docs/decisions.md, 1re ligne, points 1 à 8 ; docs/retours/2026-11-08-porte-plaisir-5-min.md).
Toutes les valeurs sont des **cibles de départ** (l'equilibreur les règle au simulateur). Les **minutes visées sont des estimations de conception** pour le profil `pose` (0,8 s par décision), pas des mesures ; le profil `lent` est compté × 1,25 (règle de ma méthode). Tous les calculs sont **à la main, non simulés**.
Fiches liées : [table-machine.md](table-machine.md) (devient la branche Atelier, révisée le 2026-11-11), [boucle-de-base.md](boucle-de-base.md), [loupe.md](loupe.md), [piege.md](piege.md), [peinture-doree.md](peinture-doree.md), [commandes.md](commandes.md), [la-grande.md](la-grande.md), [progression-15-min.md](progression-15-min.md).

## Révision étape 9 (2026-11-13) — fiche de construction à part
Voir [etape-09.md](etape-09.md) : elle fait foi pour V1, R4, C3a/C3b, A4, A5a/A5b, C4, les copeaux, la chronologie du §5 jusqu'à 35:00 (sans la machine) et les critères de l'étape 9. Changements du §4 : objectif de R4, C3a voit la commande suivante, A4 multiplie les prix de sa chaîne (pas les pièces), C4 × 4 toutes les 60 poupées, R ne range plus en vitrine (touche E), vitrine définitive, M2 1 050 proposé ; V1' remplacé par V1'a (plafond structurel).

## Révision étape 8 (2026-11-13) — garder rapporte, deux mains sans déplacer
Origine : joueur-critique du 2026-11-12 (docs/journal/etape-08.md, problèmes 2 et 3, note 6/10). Code relu le 2026-11-13 : `src/core/orders.ts`, `src/core/game.ts` (`keep`, `targetPlaced`, `advanceBelt`, `socleTaken`, `finishPhase`), `src/sim/progress.ts` (l. 921-934), `src/data/controls.ts`. Aucune Fondation touchée. Calculs à la main, non simulés. Les minutes visées (M1 ≈ 4:30, M3 ≈ 11:00) et la chronologie du §5 ne changent pas (aucun nœud ajouté ni déplacé).

### RG — Garder rapporte dès M1 (remplace la ligne « Coin de garde » du §2.2 bis pour l'étape 8)
**Diagnostic (code relu)** : livrer une poupée gardée marche déjà (la sélectionner, puis V : `begin` → `matchingOrderFor`), mais (a) aucune commande ne vise la couche 1 (table `ORDERS.table` : couches 2 à 5), donc la Très belle de couche 1 gardée par le critique ne pouvait jamais servir ; (b) les commandes sont tirées sans regarder les coins ; (c) rien ne le dit, ni avant de garder, ni après.
**Phrase du joueur** : « Je garde cette Très belle de couche 3 : le coin me dit qu'un client la paiera jusqu'à × 2,5. Deux poupées plus tard, la carte s'allume : ✓ ta poupée gardée. C : livrée. »
**Type** : Combinaison (garde × commandes). **Enjeu** : quelle poupée occupe le seul coin (deux avec M2) ; la garder, c'est renoncer à l'ouvrir maintenant.
- **RG1 [CODE] Information avant de garder.** Le bouton « Garder » (et l'aide de la touche R) affiche une ligne sur la poupée visée : si elle remplit ≥ 1 commande de la table normale (`fillsOrder`, sa peinture comprise), « Un client la paiera jusqu'à × {M max} » ; sinon « ∅ Aucun client ne demande la couche {L} ». Même ligne sous chaque poupée du coin, tant qu'elle y est. Texte ≥ 12 px, icône + mot (jamais la couleur seule) ; textes dans `src/data/texts.ts`. La Grande et ses poupées intérieures : « ∅ ».
- **RG2 [CODE] + [RÉGLAGE] Commandes tirées en partie parmi les poupées gardées.** `drawOrder` reçoit la liste des poupées gardées (couche, note, peinte), lue au moment du tirage, coins dans l'ordre. Le flux tire **toujours trois nombres** : `kind`, `which` (inchangés, dans cet ordre), puis `tailor`. Si la commande n'est pas dorée **et** `tailor < ORDERS.keptShare` **et** au moins une entrée de `ORDERS.table` est remplie par une poupée gardée, la commande est choisie **parmi ces seules entrées**, poids renormalisés (`which` × Σ poids éligibles, seuils cumulés comme `pick`). Sinon, tirage actuel. Multiplicateurs, délais, Clients patients : inchangés. `keptShare` de départ **0,34** [RÉGLAGE], plage permise [0,25 ; 0,5]. Les commandes dorées ne sont jamais taillées (reporté, voir plus bas).
- **RG3 [CODE] Signal et livraison en une touche.** Quand une poupée gardée remplit la commande en cours : la carte affiche « ✓ ta poupée gardée convient » et un bouton « [C] Livrer {gain} » ; la poupée du coin pulse et porte ✓ (comme la poupée qui correspond aujourd'hui). **Livrer** = nouvelle action `deliver` : touche **C** (`KEYS.deliver`, libre : vérifié dans controls.ts), manette **croix ←** (libre : ↑ loupe, ↓ peinture, → Grande), souris : clic sur le bouton de la carte. Candidats : la poupée visée si elle remplit (posée, ne sortant pas d'une chaîne), et les poupées gardées qui remplissent ; on livre celle au gain le plus haut (égalité : la poupée visée, puis le coin de plus petit numéro) ; même chemin que vendre (`begin(…, 'sell')`, gain `arrondi(M × prix)` en Decimal, peinture de la poupée : `placed.painted`). Aucune main libre : refusé comme une vente (« une main à la fois »). Aucun candidat : rien.
- **Pourquoi pas seulement le signal** (RG1 + RG3 sans RG2) : une poupée de couche 3 gardée attend qu'une commande de couche 3 sorte (o2 + o3 = 40 % des tirages), soit ≈ 2,5 commandes, chacune durant jusqu'à son délai (12 à 18 poupées) : de l'ordre de 1 à 2 min sans rien, ce que le critique a vu. Avec RG2 à 0,34, une commande sur trois environ vise d'emblée la poupée du coin : livrée en quelques poupées.
- **Avocat du diable.** (1) « Garder devient automatique : je garde toute Belle de couche 3. » — Garder est voulu comme une option gratuite (c'est ce que M1 vend, §2.2 ter) ; le choix est **laquelle** occupe le coin : la Très belle de couche 4 (jusqu'à × 2,5) chasse-t-elle la Belle de couche 3 déjà gardée ? Et une poupée gardée n'est pas ouverte : la Superbe de couche 2 gardée pour o1 renonce à sa descente. Le marteleur ne garde jamais : tout ce gain va au réfléchi (M1 se renforce). (2) « Le jeu me sert des commandes sur mesure : plus de défi. » — Deux sur trois restent tirées comme aujourd'hui (cas serrés o1, o4 intacts, critère C1 / C2) ; une commande taillée peut rester une erreur à livrer (chaîne peinte : W peinte plus haute, commandes.md §2.1).
- **Reste pour l'étape 9** : V1 (une Superbe de couche 1 gardée affiche alors « pour la vitrine » au lieu de « ∅ ») ; C4 le collectionneur ; commandes dorées taillées sur une poupée gardée peinte (à décider avec C2 et A2) ; échange de poupée au coin dans la politique simulée ; maudites gardées (A4, plus tard).

### RM — Deux mains : un 2e socle, sans rien déplacer (remplace la ligne « Feutre, à côté du socle » du §2.2 bis et le point M3 du §2.2 ter)
**Diagnostic (code relu)** : avec M3, la suivante attend **sur le tapis** derrière le socle tant que celui-ci est pris (`socleTaken` compte la chaîne qui s'anime au socle) ; sur le tapis elle n'est ni sélectionnable ni ouvrable. Le joueur au clavier doit sortir la poupée du socle (Entrée, flèches, Entrée) pour ouvrir deux poupées : le simulateur, lui, paie ce geste 0,4 s (`SIM_PROGRESS.moveSeconds`), d'où D2 réussi (+ 23,4 %) alors que l'humain ne le fait pas.
**Décision** : je ne retiens pas « la chaîne ouverte glisse seule sur le feutre » (proposition du critique) : elle déplace la poupée qu'on est en train de jouer, casse l'ouverture en boucle au socle et fait sauter l'étiquette. Je retiens : **avec M3, le tapis a deux bouts.** Seule la poupée qui arrive bouge seule (elle le fait déjà) ; celle qu'on joue ne bouge jamais sans le joueur ; déplacer reste facultatif.
**Phrase du joueur** : « J'ouvre au socle ; pendant qu'elle s'anime, la suivante est déjà posée à côté, son étiquette s'affiche : je l'ouvre aussi. Deux poupées s'ouvrent en même temps. »
**Type** : Échelle (inchangé). **GIF de 3 s** : deux poupées côte à côte, l'une qui se sépare pendant que l'autre tremble ; Espace, Espace.
- **RM1 [CODE] + [RÉGLAGE] Le 2e socle.** Une 2e cible fixe à gauche du socle, côté feutre (`SOCLE2 {x, z, radius, magnetRadius}` dans `src/data/workbench.ts`, place [RÉGLAGE] : les deux poupées ≥ 140 px, sans se toucher, le comptoir reste collé au 1er socle). **Avec M3** : la tête du tapis se pose sur le socle s'il est libre, sinon sur le 2e socle s'il est libre (même glissement g), sinon elle attend sur le tapis comme aujourd'hui (les deux libres au même tick : le socle). Elle compte comme posée (`onDollPlaced`, une seule fois). Le 2e socle a l'aimant doux et le refus « occupé » du socle ; une chaîne ouverte au 2e socle y reste. **Sans M3** : silhouette en pointillé + cadenas + « Deux mains » (≥ 12 px), ni cible ni aimant ; rien ne s'y pose (la règle « une main à la fois » du §2.2 ter reste entière). Règle d'arrivée (§2.4) inchangée : ≤ 2 fermées devant soi avec M3, ≥ A entre deux départs.
- **RM2 [CODE] L'étiquette ne saute pas (avec M3 seulement).** Ici, « fermée » = posée sur l'établi, hors coin, et qui ne sort pas d'une chaîne (`emerging` faux). (a) Quand la cible par défaut désigne une poupée **fermée**, elle devient la sélection (comme un clic). Elle ne change ensuite qu'après une action du joueur sur elle (ouvrir, vendre, livrer, garder, saisir), par Tab / clic / LB-RB, ou si elle quitte l'établi ; avec M3, `finishPhase` n'efface pas une sélection qui désigne une autre poupée encore posée. (b) Ordre de la cible par défaut, sélection vide : la poupée fermée du socle, puis celle du 2e socle, puis la poupée intérieure qui sort (appui retenu, comme aujourd'hui), puis la plus ancienne du feutre hors coins. Effet : on ouvre au socle → l'étiquette passe d'elle-même à la poupée du 2e socle → on la joue → elle revient à la chaîne du socle. Une chaîne seule boucle toujours au socle sans rien toucher. La garde de lecture `INPUT.minReadSeconds` reste (un appui juste après un changement est ignoré).
- **RM3 [CODE] Simulateur.** Supprimer le geste `toSecondHand` (l. 921-934 de progress.ts) : avec M3, le joueur simulé joue `targetPlaced` tel quel, sans aucun déplacement ; `moveSeconds` ne sert plus à D2 (A1 garde `moveAllSpot`).
- **Effet attendu (calcul à la main, non simulé)** : **D2** réfléchi ≥ + 15 % (le geste de 0,4 s payé aujourd'hui disparaît ; borne haute : la cadence plafonne à A = 4,0 s, §2.2 ter) ; **marteleur ≤ + 2 %** (déjà limité par A, p + g = 2,3 s < 4,0 s : le 2e socle ne lui donne aucun départ de plus). **M1** : inchangé avant M3 (rien ne change sans le nœud) ; après M3, le rapport des cadences passe de 0,85 à ≈ 1,0 en faveur du réfléchi, donc M1 se renforce. **A1** inchangé (il se mesure sans M3).
- **Avocat du diable.** (1) « L'étiquette change pendant que je lis : je vais ouvrir la mauvaise. » — RM2 (a) : elle ne change jamais toute seule tant que la poupée affichée est fermée et posée ; elle change seulement après mon action. (2) « Un 2e socle, c'est un poste : vous aviez promis le placement libre. » — Rien n'est imposé : on ouvre où l'on veut, on déplace quand on veut ; le 2e socle est le 2e bout du tapis, comme le socle est le 1er, et n'existe qu'avec M3. Si l'utilisateur le juge contraire à sa décision (placement libre, 2026-11-12), repli : même règle sans dessin de socle (une « place d'attente ») ; ce n'est pas une Fondation de concept.md.

### Critères (numérotés ; priorité pour l'equilibreur : D2 > K1 > K2)
| N° | Type | Critère |
|---|---|---|
| RG-T1 | [CODE] Vitest | `drawOrder` sans poupée gardée (ou seulement couche 1, ou Grande) = résultat actuel pour les numéros 0 à 2 999 (non-régression du flux) ; avec `keptShare` = 1 et une Belle de couche 3 gardée : toujours o2 ; avec une Très belle de couche 3 : o2 ou o3 ; part taillée = `keptShare` ± 2 points sur 3 000 tirages ; une commande dorée n'est jamais taillée ; même graine, mêmes poupées gardées → même commande |
| RG-T2 | [CODE] Vitest | `deliver` : poupée gardée qui remplit → vendue × M (Decimal), commande remplie, coin libéré ; deux candidates → la plus chère ; aucune main libre → `busy` ; aucune candidate → rien ; texte RG1 « ∅ » pour une couche 1, « × M max » sinon |
| RM-T1 | [CODE] Vitest | avec M3, socle pris : la suivante se pose sur le 2e socle (comptée une fois) ; sans M3 : jamais ; deux socles pris : elle attend sur le tapis ; au clavier seul, ouvrir au socle puis appuyer sur Espace (après `minReadSeconds`) donne deux ouvertures animées en même temps, sans saisie ni déplacement |
| RM-T2 | [CODE] Vitest | avec M3, la poupée du 2e socle affichée ne change pas quand la chaîne du socle révèle, finit ou est vendue ; après l'avoir ouverte, la cible est la poupée fermée du socle ; sans M3, `targetPlaced` inchangé (tests existants) |
| D2 | [RÉGLAGE] sim | inchangé : réfléchi ≥ + 15 %, marteleur ≤ + 2 %, **sans aucun geste de déplacement** (RM3) |
| K1 | [RÉGLAGE] sim | réfléchi `optimale+` avec M1 + C1 : ≥ 60 % des poupées gardées sont livrées (20 graines, somme). Politique simulée : garder si un coin est libre et `M max × prix` ≥ 1,1 × W(continuer) ; livrer (C) une gardée qui remplit si `M × prix` ≥ son W ; sans échange |
| K2 | [RÉGLAGE] sim | même joueur, avec garde contre sans garde (mêmes nœuds, mêmes graines) : pièces espérées ≥ + 2 % sur les 10 min qui suivent M1 (plafond estimé à la main ≈ + 3 à + 5 %, non simulé : si le sim montre moins, l'equilibreur monte `keptShare` jusqu'à 0,5 puis le signale, sans baisser le seuil). C1, C2, P6 (commandes ≥ + 8 %) et M1 doivent tenir |
| Testeur | mesure | script réfléchi (0,9 à 2 s) au clavier seul : ≥ 3 doubles ouvertures dans les 3 min après M3 ; ≥ 1 livraison d'une poupée gardée dans les 5 min après M1 + C1 ; textes RG1 ≥ 12 px et lisibles en niveaux de gris ; GIF de 3 s de chaque |
- **Questions à l'humain** : « Après le coin de garde, as-tu gardé une poupée pour un client, et l'as-tu livrée ? » (réussi : oui, avec un exemple) ; « Après Deux mains, as-tu ouvert deux poupées en même temps sans le chercher ? » (réussi : oui).

## 0. Ce que cette fiche remplace (le 2026-11-11)
- **Boutique** (`src/data/shop.ts`, 11 articles + la Grande) : remplacée par l'arbre du monde 1 (§4). Les outils existants (loupe, carnet, peinture, commandes dorées, la Grande) deviennent des nœuds, **règles inchangées**.
- **Verrous de temps et de poupées** (`unlockDolls`, `unlockSeconds`, `GRANDE.firstUnlockSeconds`, `GRANDE.firstUnlockDolls`, `GRANDE.everyDolls`, progression-15-min §R2.2) : **supprimés**. Plus aucun déblocage par la seule attente (§8.1).
- **Socle + boutons Vendre / Ouvrir + file de 3** : remplacés par l'établi et ses gestes (§2). Les touches actuelles restent valables.
- **Tapis rapide** (article 6) : **supprimé** (il ne payait que les joueurs plus rapides que le tapis, dont le marteleur ; progression-15-min §R1.5).
- **Articles « chiffres » Loupe : grande, Troisième pot, Loupe : géante** : supprimés ; « Clients patients » devient une branche d'un carrefour (C3a).
- **Critères P2, P3b, P4a', P4b, P5, P6, P8, G2** : réécrits ou supprimés (§10).

## 1. Résumé

- **Phrase du joueur** : « J'attrape la poupée au bout du tapis, je la secoue : ça sonne. Double-clic : une Très belle. Je la glisse dans ma vitrine, parce qu'il m'en manque une de couche 3. Les autres, je les ouvre en boucle sur le socle sans les toucher. Dans l'arbre, il me reste deux nœuds possibles, et je ne peux pas tout prendre avant le recul. »
- **Forme retenue : un arbre de compétences par monde (« l'arbre de l'atelier »), plus un petit arbre permanent (« l'arbre des mains »).** Pourquoi un arbre et pas une liste : (1) c'est la préférence de l'utilisateur ; (2) un arbre montre les nœuds suivants, donc l'envie (« j'ai hâte d'avoir ça ») que la porte plaisir n'a pas trouvée ; (3) les **nœuds Combinaison ont deux parents dans deux branches** : la forme rend visible la combinaison elle-même ; (4) les **carrefours** (deux nœuds exclusifs) donnent le choix stratégique qui manque à Keep on Mining!. Je n'ai pas trouvé mieux qui tienne les exigences 1 à 3.
- **Ce qu'on évite de Keep on Mining!** (critiques notées dans docs/retours/2026-11-08, disposition de son arbre NON vérifiée) : nœuds répétitifs (ici, **aucun nœud à niveaux** : chaque nœud est unique, les « chiffres » ont 1 niveau, 2 au plus) ; peu de choix (ici, 4 carrefours, des nœuds plus nombreux que l'argent d'un monde, et un arbre permanent dont on ne prend qu'environ les deux tiers) ; pas de prestige (ici, 2 reculs qui changent les règles).
- **Les « 4 piliers »** : docs/concept.md ne contient pas ce nom (vérifié : le mot « pilier » n'y figure pas). J'ai pris ce qui en tient lieu, sans rien inventer : les 3 dernières lignes de la section Fondations, plus la « formule » de la section « Pourquoi ce concept » (« une progression qui change la façon de jouer, une fin ») jointe à la 1re ligne des Fondations (« court et actif, 3 à 6 h, vraie fin ») :
  - **PA — Action** : vendre (valeur connue) ou ouvrir (Fondation 2).
  - **PB — Enjeu** : risque, suspense, révélation au cœur de chaque ouverture (Fondation 3).
  - **PC — Récompense visible dans le monde** : poupées ouvertes, pièces, étagère de collection (Fondation 4).
  - **PD — Progression qui change la façon de jouer, jusqu'à une vraie fin** (Fondation 1 + « Pourquoi ce concept »).
  Chaque nœud indique le pilier qu'il sert.
- **Durée visée** (estimation de conception) : monde 1 ≈ 55 min, monde 2 ≈ 58 min, monde 3 ≈ 50 min, la Mère (fin) ≈ 20 min : **≈ 3 h 03 posé, ≈ 3 h 50 lent**. **50 nouveautés « façon de jouer »** (§7).
- **GIF de 3 s du squelette** : le curseur maintient la poupée du socle, la tire sur le feutre en l'agitant (« ♪ ça sonne ») ; double-clic, les moitiés s'écartent, une Très belle sort ; le curseur la glisse dans une case vide de la vitrine, qui s'allume d'un trait.

## 2. L'établi : la poupée se manipule à la main

### 2.1 Ce que je sais de Scritchy Scratchy (recherche du 2026-11-12)
**Je ne peux pas regarder de vidéo** : tout vient de pages écrites. Rien n'a été trouvé en transcription.

| Fait | Source | Statut |
|---|---|---|
| « scratch card incremental game where luck is your weapon » ; aide mécanique « Scratch Bot » qui gratte pour toi ; améliorations « boosted odds and payouts, faster and easier scratching, new scratch card variants with unique rules » ; prestige : « reset your run to earn Jack Points », dépensés en améliorations permanentes ; avis très positifs (94 % de 9 364 avis en anglais, lu le 2026-11-12) ; prix 5,99 € | [page Steam](https://store.steampowered.com/app/3948120/Scritchy_Scratchy/) | vérifié (page officielle) |
| Début : on frotte une assiette sale (2 $) ; la poubelle permet de jeter les tickets perdants, « a neat time-saver » ; un réglage « auto scratch » évite de tenir le bouton de la souris ; défaut : jeu répétitif | [The Escapist (démo)](https://www.escapistmagazine.com/scritchy-scratchy-demo/) | vérifié (article de presse, démo) |
| On gratte en **glissant la souris** sur la zone grise ; gratter **en partie** (les coins d'abord) pour repérer les symboles pièges est une tactique ; amélioration « Spacebar confirm » ; arbres en 6 catégories (chance, force de grattage, surface, multiplicateurs, automatisation, confort) | [guide de fans](https://scritchy-scratchy.pages.dev/game) | **non officiel** : à prendre comme indice |
| Objets sur la table : poubelle (2 $), Scratch Bot (1 000 $), ventilateur qui pousse les tickets vers le bot, « Sticky Mat » qui **épingle un ticket sur la table pour le garder** pour plus tard, Mundo qui ramasse les tickets finis, robot d'abonnement qui achète les tickets | [guide Neon Lights](https://www.neonlightsmedia.com/blog/scritchy-scratchy-gadgets-automation-guide) | **non officiel** |
| Avis : addictif, se finit en « a couple of hours to about a day » ; devient répétitif en fin de partie ; prestige jugé déséquilibré ; « poor controller support » | [VaporLens](https://vaporlens.app/app/3948120/scritchy_scratchy) | résumé automatique d'avis : **non vérifié** avis par avis |
| « can keep you engaged for a handful of hours » ; « there isn't a lot for you to ponder » | [gaming.net](https://www.gaming.net/reviews/scritchy-scratchy-review-pc) | vérifié (critique) |

**Non vérifié** : si l'on prend et déplace les tickets à la main sur la table (un commentaire de joueur sur itch.io parle de glisser un ticket dans la poubelle, rien d'officiel) ; la disposition exacte de la table ; la prise en charge de la manette (le résumé VaporLens dit « mauvaise »). L'article de PC Gamer n'a pas pu être lu (page tronquée). Pour vérifier : regarder la bande-annonce de la page Steam (humain) ou jouer la démo.

**Ce que j'en reprends** : le geste **est** l'action (gratter = glisser) ; un geste partiel qui informe (gratter un coin → ici **secouer**) ; des **objets posés sur la table** qu'on achète (poubelle, tapis collant → ici le coin de garde, la vitrine, la machine) ; le prestige en monnaie permanente. **Ce que j'évite** : « la chance est ton arme » (ici, lire doit payer : critère M1) ; la répétition en fin de partie (ici, chaque monde change une règle) ; la manette négligée (ici, obligatoire dès l'étape 7).

> **Correction de l'utilisateur du 2026-11-12 (fait foi ; remplace l'ancienne version de §2.2 à §2.4 et la question de goût 3)** : placement libre, aucun poste imposé, aucun bouton ; maintenir le clic pour déplacer, double-clic pour ouvrir ; la poupée du socle (bout du tapis) s'ouvre sur place, en boucle, sans rien déplacer ; déplacer est facultatif. Calculs ci-dessous à la main, non simulés.

### 2.2 L'espace de jeu (de gauche à droite = sens du flux)
- **Tapis** (gauche) : il amène les poupées jusqu'au **socle**, au bout du tapis. Le socle est un lieu de jeu complet : on y ouvre, on y vend, la poupée intérieure y reste.
- **Établi** (le **feutre**, l'espace principal, vu de trois quarts) : **placement libre**, aucun poste. Une poupée lâchée sur le feutre reste exactement où on l'a lâchée. Seules les **cibles** (socle, comptoir, coins de garde, carte du client, vitrine, entrée de la machine) ont un **aimant doux** (le socle ajouté le 2026-11-12 à l'étape 7 : lâchée dans son rayon, la poupée se pose en son centre ; refusée s'il est occupé) (rayon [RÉGLAGE]) qui aide à viser ; ailleurs, aucun aimant.
- **Comptoir** : collé à droite du socle (le geste vendre depuis le socle est court, §2.3). **Outils** posés comme des objets (loupe, pinceau, dès qu'on les possède).
- **Coins de garde** (zones dessinées au bord du feutre, nœuds M1, M2) ; **carte du client** (C1) ; **vitrine** (au fond, V1) ; **table-machine** (entre le tapis et l'établi, branche Atelier) ; **trophées** de la Grande (fiche la-grande §3).
- **Coquilles** : après une chaîne, les moitiés ouvertes vont en pile sur le côté de l'établi (récompense visible, PC) ; au monde 2 elles deviennent une ressource (K1).
- Taille : la poupée du socle et toute poupée qu'on ouvre ≥ 140 px (critère de l'étape 1) ; poupées rangées (coins, vitrine) ≥ 70 px [RÉGLAGE], textes ≥ 12 px.

### 2.2 bis À quoi sert de déplacer la poupée (décision du 2026-11-12, pour que ce ne soit pas du décor)
**Principe : déplacer une poupée, c'est choisir sa sortie.** Chaque sortie de la liste X5 (§9) est un **endroit** de l'établi ; on y pose la poupée, comme on jette un ticket dans la poubelle de Scritchy Scratchy (indice non officiel, §2.1). Le reste du feutre est un plan de travail neutre : y poser une poupée ne rapporte rien et ne coûte rien, tant qu'on ne la laisse pas fermée pendant qu'on en joue une autre (règle d'arrivée, §2.4).
| Où on la pose | Ce que ça fait | Dès | Pourquoi ce n'est pas du décor |
|---|---|---|---|
| Comptoir | vendre | 0:00 | l'action de base à la souris |
| Carte du client | livrer la commande | C1 ≈ 2:30 | la commande se remplit en y posant la poupée |
| Coin de garde | **garder** (3e réponse) : la poupée ne compte plus dans la règle d'arrivée, le tapis continue | M1 ≈ 4:30 | garder pour une commande, la vitrine, une maudite ; **sans coin, garder coûte du temps** (§2.4) : le nœud a une vraie valeur |
| Feutre, à côté du socle (**révisé : 2e socle, voir « Révision étape 8 » RM**) | 2e lieu d'ouverture : avec **Deux mains** (M3), on ouvre une poupée sur le feutre pendant que celle du socle s'anime | M3 ≈ 11:00 | le seul gain de cadence du monde 1, réservé au joueur qui lit (§2.4) |
| Case de vitrine | exposer une Superbe | V1 ≈ 22:30 | copeaux au recul |
| Entrée / cases de la table-machine | confier une poupée à la machine, ou en reprendre une | T1 ≈ 19:30 | R1.4 de table-machine.md |
| Coquilles, corbeille | emboîter (monde 2), jeter (monde 3) | plus tard | sorties X5 suivantes |
Écartés : **trier** sur le feutre (ranger par couche ou par note sans effet) : ce serait du décor, sauf à le faire payer, ce que le coin de garde fait déjà ; **placer près d'une machine pour la nourrir** autrement que par son entrée : deux façons de faire la même chose.

### 2.2 ter Règle d'arrivée sans poste : vérification de M1 (recalcul du 2026-11-12, à la main, non simulé)
Notations : A = 4,0 s ; p = temps de jeu d'une poupée au socle (marteleur ≈ 2,0 s, réfléchi ≈ 4,4 s, valeurs de l'ancienne §2.4) ; g = 0,3 s [RÉGLAGE], glissement de la poupée qui attend derrière le socle quand il se libère.
- **Jeu au socle, sans rien déplacer** : intervalle par poupée T = max(A, p + g). Marteleur : max(4,0 ; 2,3) = **4,0 s** ; réfléchi : max(4,0 ; 4,7) = **4,7 s**. Rapport des cadences 4,0 / 4,7 = **0,85** (avant, avec un poste : 0,83 ; le geste prendre-poser de 0,4 s a disparu). **M1 tient, un peu mieux** : la valeur par poupée du réfléchi doit être ≥ 1,5 / 0,85 ≈ 1,76 × celle du marteleur (avant : 1,81).
- **Déplacer ne donne aucune cadence** : la suivante part quand il ne reste qu'une poupée fermée devant soi, et jamais moins de A après le départ précédent (§2.4) : où que soit la poupée jouée, au socle ou sur le feutre, T est le même. Le marteleur qui déplace tout reste à 4,0 s.
- **Le piège évité** (calcul fait) : sans l'écart minimal A entre deux départs, deux poupées en route donnent T = max((p + A) / 2, p + g), soit **3,0 s** pour le marteleur et un rapport 0,64 : M1 casserait. D'où la règle « jamais moins de A entre deux départs ».
- **Garder sans coin** (avant M1) : une poupée fermée laissée sur le feutre compte ; tant qu'on en joue une autre, il y en a 2 : la suivante ne part qu'à la fin de la chaîne jouée, puis met A à venir : T = p + A, soit **8,4 s** pour le réfléchi (− 44 % de poupées) et 6,0 s pour le marteleur. Garder est possible dès 0:00 mais coûte cher ; M1 le rend gratuit : « garder dès ≈ 4:30 » tient.
- **Deux mains (M3)** (**complété par « Révision étape 8 » RM : la suivante se pose sur un 2e socle, aucun déplacement nécessaire**) : la limite passe de 1 à 2 poupées fermées devant soi (hors celle qui arrive) et deux ouvertures peuvent s'animer en même temps : le réfléchi joue l'une pendant que l'autre s'anime et descend à **A = 4,0 s** (**+ 17 %** de poupées, contre + 20 % annoncés avec les postes) ; le marteleur ne gagne rien (déjà limité par A). Critère D2 (§10) inchangé (≥ + 15 %, marteleur ≤ + 2 %).
- **Avant M3, une seule ouverture s'anime à la fois** : un double-clic sur une **autre** poupée pendant une ouverture est refusé (elle frémit, texte « une main à la fois ») ; sur la poupée intérieure de la chaîne en cours, il est pris dès qu'elle est sortie. Sans ce refus, lire pendant l'animation de l'autre donnerait M3 gratuitement. **[à juger au test humain]** : si le refus agace, on le remplace par une mise en attente et on retire M3 (le calcul du réfléchi est alors à refaire).

### 2.3 Gestes (règle d'or 8 : souris, clavier ET manette pour chacun)
Le geste ne fait que **déclencher** : la durée de chaque phase (tremblement, séparation, révélation) reste celle de `src/data/` ; aucun geste à la souris ne doit coûter plus de **0,3 s** de plus que la touche (mesure du testeur). Toute information d'un geste s'affiche aussi en texte et en icône (jamais par la couleur ni le son seuls).

| Geste | Souris | Clavier (existant en gras) | Manette | Quand |
|---|---|---|---|---|
| **Choisir la poupée** | un clic simple sur une poupée la sélectionne (aussitôt, sans attendre un 2e clic) ; par défaut, la sélection est la poupée du socle, et y revient à la fin de chaque chaîne | Tab / Maj+Tab | LB / RB | dès 0:00 |
| **Ouvrir** | **double-clic** sur la poupée, au socle ou sur le feutre ; la poupée intérieure sort à la même place : on rouvre en boucle au socle sans rien déplacer | **Espace / O / →** (poupée sélectionnée) | A | dès 0:00 |
| **Déplacer** (facultatif) | **maintenir le clic** sur la poupée, la déplacer (le geste démarre après 6 px [RÉGLAGE], en dessous c'est un clic), la lâcher où l'on veut sur le feutre ; aimant doux seulement sur les cibles (§2.2) | Entrée saisit la poupée sélectionnée, les flèches la déplacent par pas de 1/8 du feutre, Entrée la pose ; dans ce mode, les flèches ne vendent ni n'ouvrent | gâchette droite maintenue + stick gauche, relâcher pour poser | dès 0:00 |
| **Vendre** | la déplacer sur le comptoir (collé au socle : geste court) | **V / ←** | X | dès 0:00 |
| **Annuler un déplacement** | la lâcher hors de l'établi : elle revient où elle était | Échap | B | dès 0:00 |
| **Regarder** (loupe) | glisser la loupe sur la poupée | **L** | croix ↑ | dès R1 |
| **Peindre** | glisser le pinceau sur la poupée | **P** | croix ↓ | dès A1 |
| **Ranger** (garder) | la déplacer sur un coin de garde ou une case de vitrine | R (coin libre le plus proche, ou la case de sa couche si c'est une Superbe et V1) | Y | dès M1 |
| **Livrer** | la déplacer sur la carte du client | C (nouvelle : `src/data/controls.ts` n'a pas de touche de livraison, vérifié le 2026-11-12) | croix ← | dès C1 |
| **Secouer** | pendant un déplacement, agiter (3 allers-retours en 0,6 s) ; ou maintenir le clic droit 0,6 s sur la poupée | S maintenu 0,6 s | gâchette gauche maintenue 0,6 s | dès R3 |
| **La Grande** | double-clic sur la Grande, sur son socle (elle ne se déplace pas) | **G** | croix → | dès A3 |
| **Arbre** | clic sur le bouton « Arbre » | T | Menu | dès 0:00 |
| **Construire** (machine) | bouton « Construire » | B (fiche table-machine) | Vue | dès T1 |
| Emboîter (monde 2), jeter (monde 3) | déplacer sur la coquille / la corbeille | M / J | à attribuer (croix ← est pris par Livrer) | plus tard |

- **Non vérifié** : le délai du double-clic (réglage du système d'exploitation, souvent autour d'une demi-seconde, non mesuré ici) : l'ouverture part au 2e clic, donc l'écart souris − touche dépend de la vitesse du joueur ; le testeur le mesure (seuil 0,3 s). Repli si « vendre au comptoir » dépasse 0,3 s : rapprocher le comptoir, pas de bouton.

- **Non vérifié** : la lecture d'une manette par le navigateur et par Electron (API Gamepad), la vibration ; le développeur vérifie dans la documentation officielle (MDN, Electron) avant l'étape 7. Repli si la vibration n'existe pas : rien (elle ne porte jamais seule une information).
- Le cœur **ne se secoue pas** et **ne se regarde pas** (comme la loupe aujourd'hui, `LOUPE.lastPeekLayer` 4) : le suspense du cœur reste entier (PB).

### 2.4 Règle d'arrivée (exigence 6 : plus de file pleine subie ; révisée le 2026-11-12, sans poste)
- **Phrase du joueur** : « La suivante arrive quand je n'ai plus qu'une poupée fermée devant moi. »
- **Devant soi** = poupées **fermées** (jamais ouvertes, ou poupée intérieure sortie d'une chaîne) sur le socle, sur le feutre, ou en route sur le tapis. **Ne comptent pas** : coins de garde, vitrine, cases de la table-machine, la Grande.
- **Départ** : la suivante part du début du tapis quand il reste **≤ 1 poupée fermée devant soi** (≤ 2 avec M3, hors celle qui part) **et** qu'il s'est écoulé **≥ A** depuis le départ précédent. Elle met **A** secondes à venir (on la voit glisser tout du long). Si le socle est occupé, elle s'arrête juste derrière et glisse dessus en **g = 0,3 s** dès qu'il se libère.
- **Aucun message « file pleine », aucun « tapis arrêté »**. Quand une poupée gardée hors coin retient la suivante, une petite étiquette sur le tapis le dit en texte et icône (« la suivante attend : 2 poupées fermées devant toi ») : c'est une information, pas une alarme.
- **A de départ = 4,0 s** [RÉGLAGE] (gardé : le temps de jeu `pose` mesuré à l'étape 5 est 3,6 s ; + g = 3,9 s, arrondi à 4,0 pour ne pas déplacer les réglages du simulateur ; calcul à la main). Début de partie : aucune réserve (`startQueue` 0, inchangé) ; 1re poupée à 0:01.
- **Vérification de M1, de la garde et de M3** : §2.2 ter (rapport des cadences 0,85, M1 tient).
- Avec la machine (T1), l'entrée de la machine a son propre débit (table-machine, R1.3) ; la **sortie main** de la machine devient la source du socle, avec la **même règle** (≤ 1 poupée fermée devant soi, ≥ A entre deux départs) : la règle de la main ne change pas.

## 3. L'arbre : règles communes

- **Écran** : panneau à droite (≈ 35 % de la largeur), ouvert par T / Menu / bouton ; **le jeu continue** (rien ne s'accumule : règle d'arrivée §2.4). Navigation : flèches + Entrée, croix + A, souris.
- **Ce qu'on voit d'un nœud** (jamais la couleur seule) :
  - acheté : pastille pleine + ✓ ;
  - achetable : contour plein, prix ;
  - trop cher : contour fin, « encore N » ;
  - objectif à remplir : contour pointillé + objectif écrit + avancement (« 1/3 ») ;
  - **visible avant** : les **enfants** de tout nœud acheté ou achetable sont montrés avec nom, effet, prix et objectif ; les **petits-enfants** en silhouette « ? » avec l'icône de leur nature ;
  - **trois objectifs lointains visibles dès 0:00** (comme la carte de la Grande aujourd'hui) : la Grande (A3), la table-machine (T1), la Poupée du monde (P★), avec leur chemin en pointillé.
- **Conditions** : toujours des **pièces** (choisir quoi acheter parmi plusieurs nœuds visibles) ; pour un tiers des nœuds, en plus, un **objectif** qui demande un choix ou un risque, jamais un compteur qui monte tout seul (§8.1). Règle de ma méthode : **aucun objectif compté en ouvertures ou en couches** (il paierait le marteleur).
- **Prix** : donnés en **minutes de revenu à la minute visée** (ordre de grandeur de conception) ; le prix des existants est rappelé. L'equilibreur fixe les montants pour que le chemin « le moins cher d'abord » suive la chronologie du §5.
- **Carrefour** : deux nœuds reliés par « ou » ; en acheter un grise l'autre **jusqu'au prochain recul** (rechoisi à chaque monde ; le nœud permanent H3 en garde un ouvert des deux côtés).
- **Combinaison** : un nœud à deux parents dans deux branches.
- **Aucun nœud à niveaux** ; aucun « +x % » sauf 3 nœuds justifiés (§8.3).

## 4. Monde 1 « L'atelier » : les nœuds (28)

Natures (skill design-incremental §3) : **I** Information · **R** Risque · **Co** Collection · **Cb** Combinaison · **Ct** Contrainte · **E** Échelle · **A** Automatisation · **Rv** Révélation · **N** chiffre (+x %, capacité, vitesse).
Racine **E0 « L'établi »** (possédée, gratuite) : tapis, socle, feutre libre, comptoir, gestes ouvrir (double-clic) / déplacer / vendre, une ouverture à la fois, piège dans le contenu (existant).

### 4.1 Branche Regard (information)
| ID | Nœud | Nat. | Condition | Prix (min de revenu) | Effet | Visible avant | Pilier |
|---|---|---|---|---|---|---|---|
| R1 | Loupe | I | E0 + pièces | 0,3 (existant : 70) | regarder dedans avant de choisir, 3 charges (règle existante) | dès 0:00 | PA |
| R2 | Sacoche de loupe | N | R1 + pièces | 1,5 (existants : 220 et 350) | recharge toutes les 5 poupées au lieu de 8 et 4 charges au maximum (réunit 2 articles) | dès R1 | PA |
| R3 | Secouer | I | R1 + pièces + objectif « regarder 3 poupées à la loupe » | 2 | geste illimité (0,6 s) : « ♪ ça sonne » ou « silence » (vide) ; le cœur ne se secoue pas | dès R1 (silhouette dès 0:00) | PA |
| R4 | Oreille fine | I | R3 + pièces + objectif « vendre une poupée dont la loupe montrait un piège » | 2,5 | secouer distingue « cliquetis » (pièces), « toc » (poupée), « tic-tac » (piège), « silence » (vide) | dès R3 | PA, PB |

Pourquoi Secouer est un vrai choix (calcul à la main, non simulé, valeurs de loupe.md R1) : secouer une poupée qu'on allait ouvrir rapporte P(vide) × prix : c4 Belle 0,26 × 41 ≈ **10,7**, c4 Très belle 0,26 × 82 ≈ **21**, c3 Très belle 0,18 × 51 ≈ **9,2** ; mais c3 Belle 0,18 × 26 ≈ 4,7, c2 Très belle 0,10 × 32 ≈ 3,2, toute la couche 1 < 1. Ses 0,6 s valent ≈ 6,5 pièces au revenu du réfléchi (≈ 650 par minute). Donc on secoue en bas, pas en haut ; et avec Deux mains (M3) on secoue pendant que l'autre poupée s'anime : le temps devient gratuit (combinaison M3 + R3). Secouer se fait aussi pendant un déplacement (§2.3) : la poupée qu'on emporte vers le comptoir peut être secouée en chemin.

### 4.2 Branche Mains (l'établi)
| ID | Nœud | Nat. | Condition | Prix | Effet | Visible avant | Pilier |
|---|---|---|---|---|---|---|---|
| M1 | Coin de garde | Cb | E0 + pièces | 1,5 | une zone dessinée au bord du feutre : une poupée qu'on y pose (ou R) n'est ni vendue ni ouverte et **ne compte plus dans la règle d'arrivée** (§2.4) ; on la reprend quand on veut ; **la 3e réponse, garder** (une Belle de couche 3 pour une commande, une Superbe pour la vitrine). Sans coin, garder coûte − 44 % de poupées au réfléchi (§2.2 ter) | dès 0:00 | PA, PC |
| M2 | Deuxième coin | N | M1 + pièces | 2 | 2 places de garde | dès M1 | PA |
| M3 | Deux mains | E | M1 + pièces | 2,5 | deux ouvertures peuvent s'animer en même temps et la règle d'arrivée passe à 2 poupées fermées devant soi ; on ouvre sur le feutre pendant que la poupée du socle s'anime (§2.2 ter : réfléchi + 17 %, marteleur + 0) | dès M1 | PD |

### 4.3 Branche Clients (contrainte)
| ID | Nœud | Nat. | Condition | Prix | Effet | Visible avant | Pilier |
|---|---|---|---|---|---|---|---|
| C1 | Carnet de commandes | Ct | E0 + pièces | 1,5 (existant : 290) | règle existante (commandes.md) ; « Livrer » se fait aussi en posant la poupée sur la carte du client | dès 0:00 | PA |
| C2 | Commandes dorées | Cb | **C1 + A1** + pièces + objectif « livrer 3 commandes » | 2,5 (existant : 460) | règle existante | dès C1 ou A1 | PA |
| C3a | Clients patients | Ct | C1 + pièces + objectif « livrer 6 commandes » ; **carrefour avec C3b** | 3 (existant : 490) | délais × 1,5 (existant) | dès C2 | PA |
| C3b | Clients pressés | Ct | idem ; carrefour avec C3a | 3 | délais × 0,5, commandes × 1,5 | dès C2 | PA, PB |
| C4 | Le collectionneur | Ct | C2 + V1 + pièces + objectif « vitrine ≥ 2 cases » | 3 | une fois par 10 poupées, un client propose d'acheter **une pièce de ta vitrine** × 6 ; accepter vide la case | dès V1 | PA, PC |

### 4.4 Branche Audace (risque)
| ID | Nœud | Nat. | Condition | Prix | Effet | Visible avant | Pilier |
|---|---|---|---|---|---|---|---|
| A1 | Peinture dorée | R | E0 + pièces | 2 (existant : 390) | règle existante | dès 0:00 | PB |
| A2 | Second pot | N | A1 + pièces | 2 (existant : 440) | 2 pots | dès A1 | PB |
| A3 | La Grande | E | A1 + pièces | 5 (existant : 2 500) | règle existante (la-grande.md) ; **la Grande suivante est offerte dès que la précédente est finie** (vendue ou ouverte jusqu'au bout), prix × 2 : plus de compteur de 40 poupées ni d'offre à 12:00 | **dès 0:00** (objectif lointain) | PB, PC |
| A4 | Poupées maudites | R | A3 + pièces + objectif « avoir ouvert une Grande » | 3 | à l'achat, 1 poupée sur 12 arrive **maudite** (symbole ☾ + mot « maudite ») : contenu × 4, mais l'ouvrir déclenche un **malus annoncé sur l'étiquette avant d'ouvrir** (pendant 8 poupées : loupe aveugle, ou pinceau sec, ou commandes absentes) ; vendue × 0,5 ; on peut la garder | dès A3 | PB |
| A5a | Vernis | R | A2 + pièces + objectif « avoir peint 5 poupées » ; **carrefour avec A5b** | 4 | peinture × 2,5 au lieu de × 3,5, mais une poupée peinte vide **rend le pot** | dès A2 | PB |
| A5b | Dorure fine | R | idem ; carrefour avec A5a | 4 | peinture × 5, mais seulement sur les couches ≥ 3 | dès A2 | PB |

### 4.5 Branche Collection (au monde 1, un seul nœud ; elle grandit au monde 2)
| ID | Nœud | Nat. | Condition | Prix | Effet | Visible avant | Pilier |
|---|---|---|---|---|---|---|---|
| V1 | Vitrine des Superbes | Co | M1 + pièces + objectif « avoir gardé une Superbe au coin de garde » | 3 | 5 cases au fond de l'établi, une par couche ; y poser une **Superbe** de la bonne couche (geste ranger) : elle y reste, visible ; chaque case pleine = **+1 copeau** au recul ; les 5 = **+3** de plus. Raison de ne **ni vendre ni ouvrir** une Superbe | dès M1 | PC, PA |

### 4.6 Branche Atelier (automatisation : table-machine, fiche révisée le 2026-11-11)
| ID | Nœud | Nat. | Condition | Prix | Effet | Visible avant | Pilier |
|---|---|---|---|---|---|---|---|
| T1 | La table-machine | A | **M3** + pièces | 3 | tranche A de table-machine.md : table 3 × 2 montée (tapis, ouvreur « ose jusqu'à 3 »), prime de la main × 3, entrée de la machine à 1 poupée / 1,5 s ; les pièges grillent l'ouvreur 15 s | **dès 0:00** (objectif lointain) | PD |
| T2 | Aiguillage et caisse | Cb | T1 + pièces | 2 | aiguillage (note ≥ k, couche ≥ k) et caisse | dès T1 | PA, PD |
| T7 | Ouvreur rapide | N | T1 + pièces | 2 | ouverture de l'ouvreur 0,6 → 0,4 s | dès T1 | PD |
| T3 | Agrandir la table | E | T2 + pièces | 4 | + colonnes / rangées (jusqu'à 6 × 4), 2e entrée, règles « main libre » et « alterner » | dès T2 | PC, PD |
| T4 | Poste loupe | I | **T2 + R1** + pièces | 3 | pastille « vide / pièces / poupée » sur la poupée qui passe ; règle « dedans : … » | dès T2 | PA |
| T8 | Main d'or | N (+x %) | T3 + pièces | 3 | prime de la main × 3 → × 4 | dès T3 | PA |
| T5 | Désamorceur | A | T3 + pièces + objectif « un de tes ouvreurs a été grillé par un piège » | 3 | poste qui rend sûre une poupée piégée (2 s) : la décision « que faire d'une poupée piégée » passe à la machine | dès T3 | PB |
| T6 | Sortie client | A | **T2 + C1** + pièces | 3 | la machine livre elle-même la commande en cours (× du client) | dès T2 | PA |

### 4.7 Le recul (prestige du monde 1)
| ID | Nœud | Nat. | Condition | Prix | Effet | Visible avant | Pilier |
|---|---|---|---|---|---|---|---|
| P★ | La Poupée du monde | Rv | **T1 + V1 + A3** + pièces + objectif « vitrine ≥ 3 cases » | 6 | une poupée immense arrive sur le tapis ; l'écran de confirmation montre **les copeaux gagnés** ; l'ouvrir = le recul (§6.1) | **dès 0:00** (objectif lointain) | PD, PC |

## 5. Monde 1 : chronologie (chemin « le moins cher d'abord ») et règle des 5 minutes

Estimation de conception, profil `pose` ; `lent` = × 1,25. Ligne en italique = amélioration « chiffre » (ne compte pas comme nouveauté).

| Minute | Nœud | Type | Écart (posé / lent) |
|---|---|---|---|
| 0:00 | E0 établi (ouvrir au socle, déplacer, vendre) | action de base | — |
| 0:20 | R1 Loupe | I | 0:20 / 0:25 |
| ≈ 1:30 | 1er piège vu (contenu, pas un achat) | R | 1:10 / 1:28 |
| 2:30 | C1 Carnet | Ct | 1:00 / 1:15 |
| *3:30* | *R2 Sacoche* | *N* | |
| 4:30 | M1 Coin de garde | Cb | 2:00 / 2:30 |
| 6:30 | A1 Peinture | R | 2:00 / 2:30 |
| 9:00 | R3 Secouer | I | 2:30 / 3:08 |
| 11:00 | M3 Deux mains | E | 2:00 / 2:30 |
| 13:30 | C2 Commandes dorées | Cb | 2:30 / 3:08 |
| *14:30* | *A2 Second pot* | *N* | |
| 16:00 | A3 La Grande | E | 2:30 / 3:08 |
| *17:30* | *M2 Deuxième coin* | *N* | |
| 19:30 | T1 La table-machine | A | 3:30 / 4:22 |
| 22:30 | V1 Vitrine | Co | 3:00 / 3:45 |
| 26:00 | T2 Aiguillage et caisse | Cb | 3:30 / 4:22 |
| *28:00* | *T7 Ouvreur rapide* | *N* | |
| 29:30 | R4 Oreille fine | I | 3:30 / 4:22 |
| 32:00 | C3 carrefour clients | Ct | 2:30 / 3:08 |
| 35:00 | T3 Agrandir la table | E | 3:00 / 3:45 |
| 38:00 | A4 Poupées maudites | R | 3:00 / 3:45 |
| 41:00 | T4 Poste loupe | I | 3:00 / 3:45 |
| *43:00* | *T8 Main d'or* | *N* | |
| 44:30 | A5 carrefour peinture | R | 3:30 / 4:22 |
| 47:00 | T5 Désamorceur | A | 2:30 / 3:08 |
| 50:00 | C4 Le collectionneur | Ct | 3:00 / 3:45 |
| 52:00 | T6 Sortie client | A | 2:00 / 2:30 |
| 55:00 | P★ La Poupée du monde | Rv | 3:00 / 3:45 |

- **Plus grand écart : 3:30 posé, 4:22 lent** : la règle des 5 minutes tient sur tout le monde 1, pas seulement les 30 premières minutes.
- **Jamais deux nouveautés du même type à la suite** sur ce chemin (vérifié ligne à ligne).
- **Pourquoi la règle des 5 min tient cette fois pour rapide et lent** : l'étape 5 avait une fenêtre fixe de 15 min et une boutique trop courte (fenêtres de prix disjointes, progression-15-min §R2.1). Ici le contenu continue au-delà : le joueur rapide finit le monde plus tôt, il ne tombe pas dans un vide. Le critère se mesure en **écart**, pas en minute absolue (§10, P2').
- Le chemin n'est pas imposé : les autres ordres sont permis ; le critère Ch1 vérifie qu'il y a toujours ≥ 2 choix.

## 6. Prestige, mondes 2 et 3, fin

### 6.1 Le recul : règle retenue (permanent ou non, tranché)
- **Ce qui repart à zéro** : les pièces, l'**arbre de l'atelier** (tous les nœuds du monde), la table-machine (sauf nœud H2), les coins de garde.
- **Ce qui est permanent** : l'**arbre des mains** (§6.2, payé en **copeaux**), le **monde atteint** (on ne revient pas en arrière), les trophées de la Grande ; la vitrine seulement avec H5.
- **Copeaux gagnés** = ⌊ √(pièces gagnées dans le monde / C₀) ⌋ + vitrine (+1 par case, +3 si pleine) [RÉGLAGE] ; C₀ tel que le 1er recul vers 55 min donne ≈ **8 copeaux** et qu'attendre 10 min de plus n'en donne que ≈ 1 (choix « reculer maintenant ou plus tard »). Montré **avant** de confirmer (skill §6).
- **Pourquoi pas tout permanent** : un arbre permanent sans prestige, c'est Keep on Mining! (critiqué : pas de renouvellement). **Pourquoi pas tout perdu** : sans monnaie permanente, recommencer punit. Le modèle « on remet la partie à zéro, une monnaie paie des améliorations permanentes » est celui de Scritchy Scratchy (page Steam, vérifié) ; je refuse son défaut signalé (« prestige déséquilibré », non vérifié) en limitant le jeu à **2 reculs** qui changent les règles, pas une boucle de reculs à répéter.
- **Pas de répétition** : H1 (Mémoire) divise par 10 le prix des nœuds déjà achetés au monde précédent et H12 les rachète en une action ; la règle nouvelle du monde est visible sur la toute 1re poupée. Cible du skill : retrouver l'état de la minute 20 en **2:00 à 6:40** (3 à 10 fois plus vite, critère Pr1). Les carrefours se rechoisissent.
- **Chaque recul débloque une nouveauté façon de jouer** : les maisons (monde 2), les états (monde 3).
- **Ce qu'on voit au recul** (concept, amélioration 10) : la Poupée du monde s'ouvre, la caméra recule, l'établi entier était posé dans sa moitié inférieure ; on se retrouve un niveau au-dessus.

### 6.2 Arbre des mains (permanent, copeaux ; 12 nœuds, on en prend ≈ 8)
Visible au 1er recul, entier (le joueur choisit avec tout sous les yeux). Prix 1 à 4 copeaux ; ≈ 8 copeaux au 1er recul, ≈ 12 au 2e : **on ne peut pas tout prendre**.
| ID | Nœud | Nat. | Prix (copeaux) | Effet | Pilier |
|---|---|---|---|---|---|
| H1 | Mémoire | N (prix) | 1 | nœuds déjà achetés au monde précédent ÷ 10 (justifié : skill §6, redémarrage 3 à 10 fois plus vite) | PD |
| H2 | Plan de montage | A | 3 | la table-machine revient montée comme au recul | PD |
| H3 | Deux chemins | Cb | 3 | un carrefour au choix garde ses deux branches | PA |
| H4 | Sacoche de départ | N | 1 | chaque monde commence avec 3 charges de loupe et 1 pot | PA |
| H5 | Vitrine héritée | Co | 2 | la vitrine garde ses poupées d'un monde à l'autre | PC |
| H6 | Main d'orfèvre | N (+x %) | 2 | prime de la main + 1 (justifié : garder la main au centre quand la machine grandit, table-machine T1) | PA |
| H7 | Client fidèle | Ct | 2 | une commande spéciale par monde, connue dès la 1re minute (× 10), objectif long | PA |
| H8 | Oreille absolue | I | 2 | secouer marche sur la Grande et sur les maudites | PA, PB |
| H9 | Ouvreur prudent | A | 2 | les ouvreurs ne touchent pas une poupée qui remplit la commande en cours | PD |
| H10 | Talisman | R | 2 | le 1er malus de maudite de chaque monde est annulé | PB |
| H11 | Grand établi | E | 3 | un coin de garde et une case de machine en plus dès le départ | PC |
| H12 | Refaire mon chemin | confort | 1 | une action rachète, dans l'ordre, le chemin du monde précédent, tant que l'argent suffit | PD |

### 6.3 Monde 2 « La poupée-maison » (≈ 55 à 113 min ; 15 nœuds ajoutés à l'arbre de l'atelier)
Après le monde 1, une nouveauté toutes les ≈ 4:30 (posé ; lent ≈ 5:40) : le skill ne demande les 5 min que pendant les 30 premières minutes ; le critère P2' garde 6:00 au plus (§10).
Règle du monde (Rv, gratuite, dès la 1re poupée) : chaque poupée porte une **maison** parmi 4 (Fleurs, Oiseaux, Neige, Soleil : motif peint + nom écrit, jamais la couleur seule) ; la poupée intérieure est de la même maison 3 fois sur 4. **2e axe de rareté**, indépendant de la note.
| ID | Nœud | Nat. | Condition | Prix | Effet | Min. |
|---|---|---|---|---|---|---|
| K1 | Bac à coquilles | Co | E0 + pièces | 1,5 | les coquilles des 3 dernières chaînes sont gardées, par chaîne | 60 |
| K2 | Emboîter | Cb | K1 + pièces | 2 | geste : remettre une poupée **fermée** dans les coquilles de sa chaîne → « matriochka complète », vendue cher ou exposée. **Au cœur, le choix devient : ouvrir (trésor ?) ou garder fermé pour compléter** | 64 |
| K3 | Familles | Co | K2 + pièces + objectif « avoir emboîté 1 matriochka » | 2,5 | une matriochka d'une seule maison = **famille** (× 3 de plus) ; raison de trier et de garder | 68 |
| R6 | Loupe : maison | I | R1 + K1 + pièces | 2 | la loupe montre aussi la maison de la poupée intérieure | 73 |
| C5 | Commandes de maison | Ct | C1 + pièces | 2 | « une Oiseaux de couche 3 » | 77 |
| A6 | Pochoir | R | A1 + K3 + pièces | 3 | peindre un motif change la maison d'une poupée ; 1 fois sur 4, la note baisse d'un cran (annoncé) | 82 |
| T9 | Trieur de maisons | A | T2 + K1 + pièces | 3 | aiguillage « maison = … » et tri des coquilles | 86 |
| V2 | Mur des familles | E | K3 + V1 + pièces | 4 | un mur d'étagères pousse dans la pièce, une place par famille ; copeaux au recul | 91 |
| J1 | Jumelles | Rv | K2 + pièces + objectif « famille complète » | 3 | contenu nouveau : une poupée en contient deux | 95 |
| C6a | Grossiste | Ct | C5 + pièces ; **carrefour avec C6b** | 3 | les matriochkas mélangées se vendent × 2 tout de suite | 100 |
| C6b | Musée | Ct | idem ; carrefour avec C6a | 3 | chaque famille exposée = +1 copeau au recul | 100 |
| A7 | La Grande maison | E | A3 + K3 + pièces | 5 | Grande dont toutes les couches sont d'une même maison | 104 |
| T10 | Monteur | A | T9 + K2 + pièces | 4 | la machine emboîte les matriochkas mélangées (jamais les familles) | 109 |
| K4 | Grand bac | N | K1 + pièces | 2 | 5 chaînes gardées | 111 |
| P★2 | La Poupée du monde II | Rv | V2 + T9 + pièces + objectif « 2 familles au mur » | 6 | 2e recul | 113 |

### 6.4 Monde 3 « La foire » (≈ 113 à 163 min ; 13 nœuds)
Règle du monde (Rv) : 3e axe de rareté, l'**état** : scellée (cadenas dessiné + « scellée »), fêlée (fissure + « fêlée »), intacte.
| ID | Nœud | Nat. | Condition | Prix | Effet | Min. |
|---|---|---|---|---|---|---|
| S1 | Clés | Ct | E0 + pièces | 2 | une scellée ne s'ouvre qu'avec une clé (nouveau contenu) ; contenu × 3 | 118 |
| E1 | Enchères | R | E0 + pièces | 2,5 | vendre aux enchères : prix caché de 0,5 à 2,5 × , révélé au marteau ; **la vente a son propre suspense** | 122 |
| S3 | Colle | Cb | S1 + K1 + pièces | 3 | réparer une fêlée avec une coquille : note + 1 | 127 |
| E2 | Commissaire-priseur | I | E1 + pièces | 3 | voir la fourchette d'enchères de la maison du jour | 131 |
| S2 | Crochetage | R | S1 + pièces + objectif « avoir ouvert 1 scellée avec une clé » | 3 | ouvrir une scellée sans clé par un geste (tourner jusqu'au cran, cran montré par une encoche et un déclic) ; raté = poupée bloquée, vendue × 0,5 | 136 |
| T11 | La foire | E | T3 + pièces | 4 | 2e table-machine, 3e entrée | 140 |
| C7 | Contrats | Ct | C1 + pièces | 3 | « 3 familles de Neige avant 40 poupées » : gros paiement + copeaux | 145 |
| V3 | Vitrine de foire | Co | V1 + S1 + pièces | 3 | cases pour une scellée intacte, une fêlée réparée, une maudite gardée | 149 |
| A8a | Joueur | R | A4 + pièces ; **carrefour avec A8b** | 4 | maudites 2 fois plus fréquentes, contenu × 6 | 154 |
| A8b | Prudent | R | idem | 4 | plus aucune maudite, + 1 coin de garde | 154 |
| T12 | Ouvreur à clé | A | T11 + S1 + pièces | 4 | la machine ouvre les scellées si elle a une clé | 158 |
| M5 | Trois mains | N | M3 + pièces | 3 | 3 ouvertures à la fois, 3 poupées fermées devant soi | 161 |
| P★3 | La Mère | Rv | T11 + V3 + pièces + objectif « 3 contrats remplis » | 8 | la poupée finale arrive (§6.5) | 163 |

### 6.5 La fin : la Mère (≈ 163 à 183 min ; un événement, pas un nœud)
- Amélioration 9 du concept : poupée géante de **100 couches** (nombre à régler : la cible est ≈ 15 à 20 min de jeu), qui remplit la pièce. Chaque couche est une ouverture courte ; **une couche sur 10 est un événement** qui reprend une mécanique apprise (piège, commande, maison, scellée, maudite, enchère…). La machine ne peut pas l'ouvrir (la main seule, PB).
- Son cœur s'ouvre une fois : moment spectaculaire, générique, écran « Tu as fini » avec le temps de partie et la vitrine. Après la fin, on peut continuer à jouer le monde 3 (rien ne s'efface).
- Fiche détaillée à écrire en phase Contenu.

## 7. Durée et nouveautés « façon de jouer » (exigence 2)
Estimation de conception, posé (lent × 1,25).
| Partie | Minutes | Nouveautés façon de jouer | Plus grand écart |
|---|---|---|---|
| Monde 1 | 0 – 55 | **23** (E0, R1, piège, C1, M1, A1, R3, M3, C2, A3, T1, V1, T2, R4, C3, T3, A4, T4, A5, T5, C4, T6, P★) | 3:30 |
| Recul 1 + arbre des mains | 55 | (choix des nœuds permanents, compté dans le monde 2) | — |
| Monde 2 | 55 – 113 | **14** (règle des maisons, K1, K2, K3, R6, C5, A6, T9, V2, J1, C6, A7, T10, P★2) | 4:30 |
| Monde 3 | 113 – 163 | **12** (règle des états, S1, E1, S3, E2, S2, T11, C7, V3, A8, T12, P★3) | 4:30 |
| La Mère | 163 – 183 | **1** (+ 10 événements qui reprennent les mécanismes) | — |
| **Total** | **≈ 3 h 03** (lent ≈ 3 h 50) | **50** | |
- Seule exception à « jamais deux types identiques à la suite » : le recul (Rv) et la règle du monde suivant (Rv) arrivent au même moment ; c'est voulu (c'est le changement de monde).
- Contenu répété : la reprise des nœuds au début des mondes 2 et 3, ≈ 2 × 3 min avec H1 et H12, soit ≈ 3 % de la partie.
- **≥ 2 h de contenu réel** : tenu pour tous les profils posés et lents ; le joueur le plus rapide (pressé) n'est **pas estimé** (Non vérifié : sa vitesse à la main sur l'établi ; critère Pr3).

## 8. Vérification des exigences

### 8.1 Exigence 1 : aucun déblocage par la seule attente
Chaque nœud des tableaux §4 et §6 a pour condition des **pièces**, parfois un **objectif**. Pourquoi ce n'est pas de l'attente :
| Sorte de déblocage | Nœuds | Pourquoi ce n'est pas de l'attente | Le marteleur l'obtient-il sans lire ? |
|---|---|---|---|
| Pièces seules | R1, R2, M1, M2, M3, C1, A1, A2, A3, T1, T2, T7, T3, T4, T8, T6 ; K1, K2, R6, C5, A6, T9, V2, C6a, C6b, A7, T10, K4 ; S1, E1, S3, E2, T11, C7, V3, A8a, A8b, T12, M5 | l'argent se gagne par des choix vendre/ouvrir, et **dépenser ici, c'est ne pas acheter ailleurs** (critère Ch1 : ≥ 2 nœuds possibles dans 2 branches) | oui, mais moins vite (M1 : il gagne ≤ 1/1,5 du réfléchi) |
| Pièces + objectif | R3 (3 regards), R4 (éviter un piège), C2 (3 livraisons), C3 (6 livraisons), C4 (vitrine ≥ 2), A4 (ouvrir une Grande), A5 (peindre 5 fois), V1 (garder une Superbe), T5 (ouvreur grillé), P★ (vitrine ≥ 3) ; K3, J1, P★2, S2, P★3 | chaque objectif est une action **choisie** (regarder, livrer, garder, peindre, risquer la Grande, monter une machine qui prend des risques) ; aucun ne compte les poupées posées, les ouvertures ou les couches | non : il ne regarde, ne livre, ne garde ni ne peint jamais |
| Carrefours | C3, A5, C6, A8 | un choix exclusif | — |
| Mondes 2, 3 et la Mère | P★, P★2, P★3 | un achat cher + un objectif de collection ou de contrats ; reculer est un choix (copeaux montrés avant) | non (vitrine, familles, contrats) |
| Arbre des mains | H1 à H12 | copeaux, gagnés au recul ; on n'en a pas assez pour tout | — |
| **Supprimés** | `unlockDolls`, `unlockSeconds`, offre de la Grande à 12:00 et « 40 poupées après », Tapis rapide | c'étaient des verrous d'attente (temps, ou poupées posées au rythme du tapis) | — |
| Restent, et ne sont pas des déblocages | recharges de loupe (par poupées posées), pots (par poupées posées), délai des commandes | ce sont des **ressources qui se rechargent en jouant**, pas des accès ; aucun nœud ne les attend | — |

### 8.2 Exigence 2 : ≥ 2 h sans répétition, aucune attente sans choix
- Durée : ≈ 3 h 03 posé, ≈ 3 h 50 lent (§7) ; 50 nouveautés ; plus grand écart 3:30 au monde 1 (lent 4:22), 4:30 ensuite (lent ≈ 5:40).
- Prestige : 2 reculs (≈ 55 et 113 min) + la Mère ; arbre de l'atelier remis à zéro, arbre des mains permanent (§6.1).
- Attente sans choix : au plus 1 poupée fermée devant soi (2 avec M3) plus celle qui arrive, rien ne s'accumule ; pendant qu'une ouverture s'anime, il reste des choix (secouer, garder, l'arbre) ; critères P3a et P8' (§10).

### 8.3 Exigence 3 : natures des nœuds (68 nœuds ; la Mère est un événement, pas un nœud)
| Nature | Monde 1 | Monde 2 | Monde 3 | Mains | Total |
|---|---|---|---|---|---|
| Information | 4 (R1, R3, R4, T4) | 1 (R6) | 1 (E2) | 1 (H8) | **7** |
| Risque | 4 (A1, A4, A5a, A5b) | 1 (A6) | 4 (E1, S2, A8a, A8b) | 1 (H10) | **10** |
| Contrainte | 4 (C1, C3a, C3b, C4) | 3 (C5, C6a, C6b) | 2 (S1, C7) | 1 (H7) | **10** |
| Combinaison | 3 (M1, C2, T2) | 1 (K2) | 1 (S3) | 1 (H3) | **6** |
| Automatisation | 3 (T1, T5, T6) | 2 (T9, T10) | 1 (T12) | 2 (H2, H9) | **8** |
| Collection | 1 (V1) | 2 (K1, K3) | 1 (V3) | 1 (H5) | **5** |
| Échelle | 3 (M3, A3, T3) | 2 (V2, A7) | 1 (T11) | 1 (H11) | **7** |
| Révélation | 1 (P★) | 2 (J1, P★2) | 1 (P★3) | | **4** |
| Confort | | | | 1 (H12) | **1** |
| **Chiffres** (capacité, vitesse, +x %) | 5 (R2, M2, A2, T7, T8) | 1 (K4) | 1 (M5) | 3 (H1, H4, H6) | **10** |
| **Total** | **28** | **15** | **13** | **12** | **68** |
- **Chiffres : 10 sur 68 (15 %)**, dont **3 seulement en « +x % »** (T8 et H6 : la prime de la main, garde-fou de l'automatisation, table-machine §3 ; H1 : le prix ÷ 10, exigé par le skill §6). Les 7 autres sont des capacités (charges, pots, places) ou une vitesse de machine, chacun à 1 niveau.
- 4 carrefours (+ H3) ; 16 nœuds à deux parents ou plus (C2, C4, T4, T6, P★, R6, A6, T9, V2, A7, T10, P★2, S3, V3, T12, P★3).

## 9. Points d'extension pour la rareté (exigence 7 ; détail à discuter avec l'utilisateur)
Le squelette ne doit pas empêcher plus que 5 notes alignées. Points nommés (intention pour le développeur, [CODE] à concevoir dans la fiche de construction) :
- **X1 — Axe « note »** : la liste `NOTES` peut grandir (6e ou 7e note, ex. « Chef-d'œuvre » au monde 2) sans toucher aux règles.
- **X2 — Axe « maison »** (monde 2) et **X3 — axe « état »** (monde 3) : une poupée porte **une liste d'axes** (note, maison, état…), chacun lu dans `src/data/` ; le prix = produit des facteurs des axes ; le contenu ne dépend que de la couche (règle de ma méthode : une variable visible change le prix, pas le contenu).
- **X4 — Axe réservé** (vide) : variante très rare (ex. « signée », pour la vitrine seulement).
- **X5 — Sorties d'une poupée** : vendre, ouvrir, **garder** (M1), livrer (C1), exposer (V1), emboîter (K2), enchères (E1), jeter (monde 3) : une liste de sorties, chacune avec sa règle ; en ajouter une ne change pas les autres.
- **X6 — Contenus** : `CONTENT_ODDS` extensible (clé, jumelles, …), toujours tiré avant le vide (règle de ma méthode, piège).
- **X7 — Raisons de ne pas ouvrir déjà prévues** : garder pour une commande (M1 + C1), pour la vitrine (V1), garder le cœur fermé pour emboîter (K2), vendre aux enchères (E1), vendre au collectionneur (C4), refuser une maudite (A4).

## 10. Critères du simulateur : garder, réécrire, supprimer
Ces critères remplacent progression-15-min.md §6.4 et §R2.6 à partir de l'étape 8 (ils sont ici parce qu'ils portent sur tout l'arbre).
| Critère actuel | Décision | Nouveau critère proposé |
|---|---|---|
| Boucle de base 1 à 6 (P0 : fixe ≤ 0,9 × optimale, notes mixtes par couche, cases serrées, profondeur, ouvrir ≥ vendre, belles, note seule, couche) | **garder** | inchangé (l'établi ne change ni contenu ni prix) |
| Boucle de base 7 (socle vide ≤ 5 %, optimale) | **réécrire** | **7'** : établi vide (aucune poupée fermée devant soi) ≤ 5 % du temps, `pose`, jeu au socle, A = 4,0 s |
| P1 premier achat (< 60 s pire graine, médiane posé ≤ 35 s) | **garder** | le 1er achat est R1 (Loupe) |
| P2 nouveautés (0, Loupe, Carnet, Peinture, Dorées, Grande, 15:00 ≤ 5:00) | **réécrire** | **P2'** : politique d'achat « le moins cher d'abord » ; écart entre deux nœuds façon de jouer (tous sauf N) ≤ **5:00** de 0 au 1er recul, ≤ **6:00** ensuite, `pose` et `lent`, pire graine ; et, sur ce chemin, jamais deux nœuds de même type à la suite (contrôle statique des données) |
| P3a plus longue attente socle vide ≤ intervalle + 0,6 s | **garder** | ≤ **A + 0,6 s** |
| P3b écart entre deux achats ≤ 2:30 (posé) / 3:30 (lent) | **réécrire** | **P3b'** : mêmes seuils, sur tout le monde (de 0 au recul), tout nœud compté |
| P4a' (pressé après Tapis rapide), P4b (marteleur, imprimé) | **supprimer** | plus de file ni de Tapis rapide ; remplacés par l'impression **A0** (sans seuil) : nombre maximal de poupées fermées devant soi hors celle qui arrive (doit valoir 1, ou 2 avec M3), écart minimal entre deux départs (doit valoir ≥ A), part du temps avec une poupée qui attend derrière le socle, par profil ; + **A1** : marteleur qui déplace tout = même cadence que marteleur au socle (± 2 %) |
| P5 (optimale+ ≥ 1,05 × belles+) | **supprimer** | plafond structurel ≈ 1,036 à temps égal (calcul de R3.9 / decisions.md 2026-11-08) ; ce qu'il voulait mesurer est tenu par M2c (statique) et M1 |
| P6 chaque outil rapporte (loupe + 4 %, commandes + 8 %, peinture + 10 %, dorées + 2 %) | **réécrire** | **P6'** : seuils existants gardés pour ces 4 outils ; chaque autre nœud façon de jouer : gain ≥ **+ 3 %** sur les 10 min qui suivent son achat (pièces espérées, contre la même partie sans lui), ou, pour les nœuds sans gain direct (M1, V1, carrefours, A4), **usage ≥ 1 fois par 5 min** par la politique simulée |
| P7 choix réels (L1, C1, C2, D1) | **garder et étendre** | + **S1** secouer : ≥ 3 cases (couche, note) où secouer rapporte plus que son temps, ≥ 3 où non (calcul statique, attendu 3 / 7, §4.1) ; + **V1'** vitrine : ≥ 1 couche où garder la Superbe et la vendre sont à ± 15 % (copeau converti à sa valeur au recul) ; + **D2** (Deux mains) : après M3, réfléchi + ≥ 15 % de poupées par minute, marteleur ≤ + 2 % |
| P8 l'argent sert (banque < prochaine Grande à 15:00) | **réécrire** | **P8'** : à chaque relevé de 5 min jusqu'au recul (`pose`, médiane), un nœud visible non acheté coûte plus que l'argent en banque, et l'argent en banque < 5 min de revenu à ≥ 80 % des relevés |
| G1 la Grande est un pari (statique) | **garder** | inchangé |
| G2 1re Grande avant 13:00 | **supprimer** | absorbé par P2' (la Grande est un nœud façon de jouer) |
| M1a, M1b, M1c (marteler ne paie pas) | **garder et étendre** | + **M1d** : réfléchie ≥ 1,5 × marteler, en pièces gagnées de 0 au recul et dans chaque tranche de 5 min, même politique d'achat pour les deux |
| M2 chaque indice rapporte | **garder** | inchangé |
| Contrôle R3 (pièces espérées sans biais) | **garder** | inchangé |
| Impression « livraison immédiate » (`instantWhenEmpty`) | **supprimer** | règle abandonnée |
| Impression belles / optimale par minute | **garder** | inchangé |
| T1 à T9 (table-machine) | **garder** | paliers recalés sur T1 ≈ 19:30 (table-machine R1) |
| — | **nouveau** | **Ch1** fenêtre de choix : ≥ 2 nœuds achetables dans les 3 min de revenu suivantes, dans ≥ 2 branches, ≥ 80 % du temps (`pose`), jusqu'au recul |
| — | **nouveau** | **Ch2** carrefours réels : pour chaque carrefour, les deux options à ± 15 % de pièces gagnées sur les 10 min suivantes |
| — | **nouveau** | **Pr1** prestige voulu : après le recul, état de la minute 20 retrouvé en **2:00 à 6:40** (`pose`, médiane) |
| — | **nouveau** | **Pr2** 1er recul entre **45 et 90 min** (`pose` médiane ; `lent` pire graine ≤ 90 min) |
| — | **nouveau** (phase Contenu) | **Pr3** durée : cœur de la Mère ouvert entre 2 h 45 et 4 h (`pose`), ≤ 5 h (`lent`), ≥ 2 h pour le plus rapide (`presse`) |

**Ordre de priorité** (remplace R2.6) : M1 > P0 > M2 > P1 > P2' > Ch1 > Pr2 > P8' > P3 > T1 > Pr1 > P7 > G1 > Ch2 > P6' > Pr3.
**Le simulateur doit savoir** [CODE] : acheter dans un arbre (politique « moins cher d'abord » et variantes « branche X d'abord »), simuler la règle d'arrivée (§2.4), Deux mains, la garde hors coin, les objectifs, le recul. Taille : à évaluer par le développeur à l'étape 8.

## 11. Comment on saura que ça marche (testeur et humain)
| Mécanique | Mesure du testeur | Question à l'humain (réussi si…) |
|---|---|---|
| Établi, gestes (étape 7) | chaque geste faisable souris, clavier, manette ; écart souris − touche ≤ 0,3 s par geste (double-clic et vendre au comptoir compris) ; 20 ouvertures de suite au socle sans aucun déplacement ; poupée du socle et poupée ouverte ≥ 140 px ; textes ≥ 12 px ; GIF de 3 s « déplacer, double-clic, vendre » | « Déplacer la poupée et l'ouvrir à la main, c'est mieux que les boutons ? » (oui) ; « As-tu déplacé une poupée pour une raison ? Laquelle ? » (oui, avec une raison) |
| Arrivée | jamais plus d'1 poupée fermée devant soi hors celle qui arrive (2 avec M3) ; écart entre deux départs ≥ A ; aucun message « file pleine » ; capture de 0:00 à 2:00 | « Au début, t'es-tu senti débordé ? » (non) |
| Arbre | nœuds suivants visibles ; 4 états lisibles en niveaux de gris ; textes ≥ 12 px ; GIF d'un achat | « Savais-tu ce que tu voulais débloquer ensuite, et pourquoi ? » (oui, avec une raison) |
| Secouer | « ♪ ça sonne / silence » visible en texte ; GIF | « Où as-tu secoué, et où pas ? » (une différence selon la couche) |
| Coin de garde, vitrine | GIF « ranger une Superbe » ; nombre de rangements par 10 min (partie de 20 min) | « As-tu gardé une poupée au lieu de l'ouvrir ? Pourquoi ? » (oui, avec une raison) |
| Deux mains | poupées / min avant et après (réfléchi simulé) | « Jouer deux poupées à la fois : agréable ou stressant ? » (agréable) |
| Carrefours | les deux options choisies par au moins un profil simulé | « As-tu hésité à un carrefour ? » (oui) |
| Recul | GIF de 5 s du recul ; temps pour retrouver la minute 20 | « Avais-tu envie de reculer, ou peur de perdre ? » (envie) |

## 12. Avocat du diable
**Objection 1 — « Un arbre où l'on achète le moins cher d'abord, c'est la boutique peinte en vert. »**
Réponse : trois choses l'empêchent : les nœuds à deux parents obligent à choisir **quelles branches** monter ensemble ; 4 carrefours exclusifs (Ch2 vérifie que les deux options se valent à ± 15 %, sinon ce n'est pas un choix) ; et un tiers des nœuds demande un **objectif** qu'on remplit en jouant d'une certaine façon (garder, livrer, peindre). Ch1 vérifie qu'il y a toujours ≥ 2 nœuds possibles dans 2 branches. Si Ch1 échoue, on écarte les prix, on ne revient pas à une liste.

**Objection 2 — « Glisser 600 poupées à la souris, je vais me lasser ; et après le recul, je refais tout. »**
Réponse : on ne glisse rien si on ne veut pas : la poupée du socle s'ouvre sur place, en boucle (double-clic ou Espace) ; chaque geste a sa touche et son bouton de manette ; la table-machine retire les poupées sans intérêt à partir de 19:30 ; et les gestes portent de l'information (secouer, plus tard crocheter), ils ne sont pas décoratifs. Pour le recul : H1 et H12 ramènent l'état de la minute 20 en 2 à 7 min (Pr1), et la règle nouvelle du monde est sur la toute 1re poupée.

**Objection 3 — « Trois axes de rareté, des coquilles, des familles, des enchères : trop pour un jeu à 5 € de 3 h. »**
Réponse : un axe par monde, jamais deux nouveautés en même temps, toujours le même vocabulaire (couche, note, puis maison, puis état) ; et le monde 2 et le monde 3 ne sont construits qu'après la porte plaisir du squelette (plan, phase Contenu). Si le test humain dit « trop », on coupe le monde 3, pas le squelette.

## 13. Touche aux Fondations — **tranché par l'utilisateur le 2026-11-12 : les propositions 1, 2 et 3 sont acceptées** (docs/concept.md mis à jour après validation de cette fiche)
1. **Fondation 2 (« le joueur choisit vendre ou ouvrir »)** : le squelette ajoute **garder** dès ≈ 4:30 (M1), puis exposer, emboîter, enchères. Vendre / ouvrir reste le choix de chaque poupée ; garder en est la 3e réponse. Proposition d'écriture : « une poupée russe arrive ; le joueur choisit **vendre** (valeur connue), **ouvrir** (dedans : mieux, ou rien) **ou la garder** pour plus tard ». C'est ce que demande l'exigence 7 (« raisons de ne pas toujours ouvrir »), mais la phrase de la fondation change.
2. **Fondation 3 (« l'enjeu au cœur de chaque ouverture »)** : les ouvertures de la table-machine n'ont pas de suspense (déjà signalé dans table-machine §11). Proposition : « chaque ouverture **à la main** ». Le cœur et la Mère restent à la main.
3. **Fondation 1 (« 3 à 6 h »)** : estimation ≈ 3 h 03 posé ; un joueur pressé pourrait finir **sous 3 h** (non estimé). Si Pr3 le mesure sous 2 h 45, on allonge le monde 3, la fondation ne change pas.
4. Hors fondations (corps du concept, pour information du chef de projet) : « Table de la machine… arrivée visée ≈ minute 15 » devient ≈ 19:30 ; « Poupées maudites : malus temporaire » est tenu (A4) ; les 10 améliorations du concept sont toutes placées (1 R1, 2 piège + T5, 3 V1/K3, 4 K2, 5 C1, 6 A1, 7 A4, 8 T1, 9 la Mère, 10 le recul).

## 14. Questions de goût pour l'humain — **répondues le 2026-11-12**
1. Au recul, l'arbre de l'atelier **repart à zéro** ; l'arbre des mains reste permanent.
2. **« Garder » est la 3e réponse dès ≈ 4:30** (M1).
3. ~~Ouvrir à la souris : tirer la tête ou dévisser~~ **remplacée par la correction de l'utilisateur** : double-clic pour ouvrir, maintenir le clic pour déplacer, placement libre, ouverture en boucle au socle (§2.2 à §2.4).

## 15. Pour le développeur (intentions ; une fiche de construction précise viendra à chaque étape)
- [RÉGLAGE] `src/data/` : l'arbre (nœuds, parents, nature, prix, objectifs, carrefours) remplace `SHOP` ; `DELIVERY` : `queueSize` remplacé par la limite de poupées fermées devant soi (1, puis 2 avec M3), `intervalSeconds` devient A (durée du trajet et écart minimal entre deux départs), + g ; `KEYS` : nouvelles touches §2.3 ; une table « manette » ; seuil de déplacement (6 px) et rayons d'aimant des cibles.
- [CODE] `core/` : établi (socle, positions libres des poupées sur le feutre, cibles, coins de garde, règle d'arrivée §2.4, une ouverture à la fois), objectifs (événements du core : regard, livraison, garde, peinture, Grande ouverte…), carrefours, recul et copeaux, sauvegarde versionnée avec migration (règle d'or 9) depuis la sauvegarde de la boutique.
- **Test Vitest obligatoire** : aucun nœud n'a de condition de temps ni de poupées posées.
- Rien de cette fiche n'est construit à l'étape 6 (fiches seulement).
