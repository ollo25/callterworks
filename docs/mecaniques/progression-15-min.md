# Fiche : progression des 15 premières minutes, boutique, tapis rapide (étape 4)

> **Remplacée en partie le 2026-11-11** (concepteur, étape 6) : la boutique, les verrous D/T (§R2.2), le Tapis rapide et les critères P2, P3b, P4a', P4b, P5, P6, P8, G2 sont remplacés par docs/mecaniques/arbre-de-competences.md (§0 et §10), qui fait foi à partir de l'étape 8. Les règles des outils (loupe, commandes, peinture, la Grande) et les critères M1, M2, P0 (sauf le critère 7, réécrit en 7'), P1, P3a (avec A), P7, G1 restent valables.

Auteur : concepteur, 2026-11-07. Valeurs = **cibles de départ** ; l'équilibreur les règle au simulateur selon les règles du §7 ; tout changement va dans docs/decisions.md (ancienne valeur, nouvelle, raison).
Tous les chiffres de revenu, de temps et de gain sont **calculés à la main, non simulés** : le simulateur fait foi.
Fiches liées : [piege.md](piege.md) · [loupe.md](loupe.md) · [commandes.md](commandes.md) · [peinture-doree.md](peinture-doree.md) · base : [boucle-de-base.md](boucle-de-base.md) (valeurs finales en tête : tapis 3,6 s, trésor 22 %).

Légende : **[RÉGLAGE]** = valeur dans `src/data/` ; **[CODE]** = code et tests à écrire.

## Révision 3 (2026-11-08) — P5 et P6 mesurent ce que vaut une stratégie, pas le tirage de la Grande (fait foi sur R2.6 pour P5 et P6)

Origine : simulateur du 2026-11-08 13:26 (318 tests) : P5 posé **0,869** (1,016 sans Grande d'après le developpeur, **non vérifié** par moi), pressé 1,109 ; P6 commandes dorées **−39,3 %** (9 018 contre 14 869 pièces par graine en moyenne ; d'après le developpeur, une graine où la peinture tombe sur la Grande dans la partie sans dorées). **Aucun seuil ne change** : P5 1,05 ; P6 +4 / +8 / +10 / +2 %. Chiffres : calcul à la main, non simulé.

### R3.1 Diagnostic
- **Ce que P5 et P6 disent mesurer** : la valeur **espérée** d'une stratégie (lire note et couche contre lire la note) ou d'un outil (avec contre sans), à poupées du tapis identiques (même graine). Les poupées normales (≈ 200 par graine) moyennent leur hasard ; l'écart vient des décisions.
- **La Grande casse ce moyen** : une ou deux chaînes par graine, à × 96 (× 192 pour la 2e). Résultat net de la 1re : de −2 500 (vide) à +48 316 (trésor peint du cœur, la-grande §4), soit de −1 à +19 fois la mise, contre ≈ 13 000 pièces gagnées en 15 min (R2.1). Sa chaîne est la même dans les deux parties (générateur à part), mais (a) les deux stratégies n'y décident pas pareil, et sur **une** chaîne donnée le bon choix en espérance perd souvent (vendre une Très belle de couche 2 dont le cœur cache un trésor) ; (b) l'état des outils à son arrivée diffère ; (c) le nombre de Grandes achetées ou finies avant 15:00 diffère. Vingt tirages d'une loterie de −1 à +19 ne mesurent pas un écart de 5 %.
- **Preuve que la chute de P5 est du tirage** : la table optimale maximise l'espérance depuis chaque état ; à chaîne et outils identiques, la Grande jouée par `optimale+` vaut donc en espérance **au moins** autant que jouée par `belles+` (écart ≤ ≈ 6 % de 2 871, borne M2c 1,059, ≈ +160 pièces). Une Grande de plus achetée parce qu'on est plus riche vaut +0,148 × P. En espérance la Grande ne peut que **monter** P5 : 15 points de chute viennent du tirage.
- **P6 commandes dorées** : même bruit, plus un effet réel. Avec les dorées, le joueur simulé peint les poupées de la commande (`paintGainThresholdGolden` 100) et arrive à la Grande sans pot ; sans elles, il a un pot et peint la Grande, où un pot vaut ≈ 96 fois plus (la-grande §4). **Ce n'est pas un défaut du jeu** : c'est le choix voulu (« garder un pot pour la Grande », la-grande §4). C'est un défaut du **joueur simulé**, qui dépense son dernier pot sur une poupée normale alors qu'il voit venir la Grande qu'il va lui-même acheter.
- **P5 sans la Grande (1,016)** : cause distincte, sans lien avec la Grande. Hypothèse **non vérifiée** : depuis les verrous à D poupées posées (R2.2), `belles+` posé (chaînes plus courtes ?) pose au moins autant de poupées et débloque les outils au moins aussi tôt qu'`optimale+` ; payés à l'argent, ils arrivaient plus tôt au bon lecteur (P5 passait). Indice : au profil pressé, où les deux sont plafonnés par le tapis, P5 vaut 1,109. R3.4 le mesure.

### R3.2 Décision 1 : P5 et P6 se comptent en « pièces espérées » [CODE] `src/sim/`
- **Règle de mesure (P5 et P6 seulement)** : chaque poupée normale compte son résultat **réel** ; chaque Grande compte son **résultat espéré** = valeur de sa chaîne sous la politique de la stratégie qui la joue, mise à jour à chaque outil utilisé, **sans les surprises des ouvertures**.
- **Calcul exact** : V_S(état) = valeur de l'action que la stratégie S choisit dans cet état, la suite étant jouée par S sans nouvel outil. Pour une Grande : E = V_S à la 1re lecture de sa couche 1 ; à chaque charge de loupe ou pot utilisé sur une poupée de cette chaîne, E += V_S(après) − V_S(avant) ; les révélations (poupée intérieure, pièces, trésor, piège, vide) ne changent pas E. À la fin de la chaîne, la Grande compte **E − P** au lieu de (résultat réel − P). Grande non finie à 15:00 : E − P si sa couche 1 a été lue, 0 sinon.
- **Pourquoi ce n'est pas un assouplissement** :
  1. **Même cible.** Chaque révélation remplace V(avant) par V(après), dont l'espérance est exactement V(avant) : on ne retire que des termes de moyenne nulle, donc E[pièces espérées] = E[pièces réelles]. P5 et P6 affirment « lire rapporte », « l'outil rapporte » : ce sont des espérances.
  2. **Symétrique.** La chance est retirée des deux côtés : un trésor de Grande qui ferait passer P5 par hasard disparaît aussi.
  3. **Rien d'autre ne bouge** : seuils, graines (20), stratégies, profils, médiane (P5) et rapport des sommes (P6). Ce qui est réel reste compté : l'avantage de lire **dans** la Grande, le gain espéré d'un pot ou d'une charge mis sur elle, une Grande de plus achetée plus tôt.
  4. **Elle n'arrange pas P5** : attendu ≈ 1,016 + 160 / 12 000 ≈ **1,03**, toujours sous 1,05 (calcul à la main sur un chiffre non vérifié). Contrôle imprimé (R3.4) : si (réel − espéré) n'a pas une moyenne ≈ 0, la mesure est fausse et on revient aux pièces réelles.
- **Les autres critères restent en pièces réelles** (M1, P1, P2, P3, P8, G2) : ils décrivent ce que vit le joueur. M1a et M1c impriment en plus la valeur en pièces espérées, sans seuil.
- **Rejeté** : retirer la Grande des parties P5 et P6 (efface l'avantage réel de lire dans la Grande et d'y mettre ses outils) ; 100 graines (écart-type ÷ 2,2 seulement, les lots de 30 000 à 100 000 dominent encore) ; Grande comptée à sa valeur espérée à l'achat (oublie les outils dépensés dedans, sous-compte la loupe).

### R3.3 Décision 2 : le joueur simulé garde un pot et une charge pour la Grande [CODE] `src/sim/` (politique, pas règle du jeu)
- **Fenêtre de réserve** : de l'instant où la prochaine Grande est débloquée (`grandeOffer(game).unlocked`) jusqu'à la 1re lecture de sa couche 1 sur le socle.
- Pendant la fenêtre, sur une poupée **normale** : la loupe ne sert que si `charges ≥ 2`, la peinture que si `pots ≥ 2`, y compris quand elles sont pleines (on ne dépense jamais la dernière). Sur la Grande et ses poupées intérieures : politiques inchangées.
- S'applique à toute stratégie avec outils (`optimale+`, `belles+`, `reflechie`) : les deux parties de chaque comparaison P5 et P6 la suivent (« mêmes politiques d'outil »).
- L'achat de la Grande ne change pas (dès débloquée et payable) : P2 et G2 ne bougent pas.
- Raison : `optimale+` doit être la meilleure politique connue ; un pot vaut ≈ 96 fois plus sur la Grande, une charge ≈ +700 contre +10 à 15 (la-grande §4). C'est aussi le choix qu'on veut voir faire à l'humain (R3.7).

### R3.4 Impressions ajoutées (sans seuil)
- **P5**, posé et pressé, `optimale+` et `belles+` : poupées posées (médiane) ; pièces réelles par poupée normale ; minute de déblocage et d'achat de Loupe, Carnet, Peinture, Commandes dorées (médiane) ; P5 en pièces réelles et P5 sans Grande (`exclude` `grande`).
- **P6**, par outil : gain en pièces réelles et en pièces espérées ; part des Grandes peintes et regardées, avec et sans l'outil.
- **Contrôle de la mesure** : sur toutes les Grandes finies de toutes les parties, moyenne et écart-type de (réel − espéré) et leur nombre n. Attendu : |moyenne| ≤ 2 × écart-type / √n.

### R3.5 Si P5 ou P6 échoue encore : equilibreur (données seulement, dans l'ordre)
- **P6 commandes dorées < +2 %** : (1) `SIM_PROGRESS.paintGainThresholdGolden` : prendre dans {40, 60, 100, 150, 250} la valeur qui donne le plus de pièces espérées à `optimale+` posé **avec** les dorées (on optimise la politique, on ne choisit pas la valeur qui fait passer P6) ; (2) multiplicateur des commandes dorées, dans la plage de commandes.md ; (3) prix des commandes dorées à la baisse (ordre croissant de la boutique gardé).
- **P5 posé < 1,05** : (1) Tapis rapide dans **[3,3 ; 3,45] s** (règle §6.5 : le plus petit qui donne P5 ; au-delà de 3,45 s l'article ne sert plus à rien), P4a' et M1 imprimés. (2) Si P5 échoue encore à 3,45 s : c'est le conflit P2 (verrous à D poupées) contre P5. L'ordre R2.6 s'applique (P2 > P8 > P5) : P5 est noté **« sacrifié »** dans docs/decisions.md avec sa valeur en pièces espérées et les impressions R3.4, et signalé à la porte plaisir. Le concepteur proposera ensuite une règle (piste : compter les verrous en **couches jouées** plutôt qu'en poupées posées, à calculer sur les impressions R3.4) ; pas avant cette mesure.
- **Interdits** (en plus de R2.7) : changer un seuil ; régler une politique du joueur simulé (seuil d'outil, réserve) pour faire passer un critère au lieu de maximiser les pièces espérées de la stratégie qui la suit.

### R3.6 Avocat du diable
**Objection 1 (le relecteur) — « Vous changez la mesure parce qu'elle échoue : c'est un assouplissement déguisé. »**
Réponse : la cible est la même (espérance identique, R3.2.1), le seuil aussi, la règle est symétrique et un contrôle de biais est imprimé. Elle ne fait pas passer P5 à elle seule (≈ 1,03 attendu) : P5 reste en échec si le défaut est réel, et R3.5 le traite par les données ou par l'ordre de priorité écrit d'avance.

**Objection 2 (un joueur) — « Je joue une seule partie : si ma Grande est vide, lire ne m'a servi à rien. »**
Réponse : vrai pour cette partie, et voulu : la Grande est le pari des 15 minutes (G1). P5 parle de la moyenne, pas d'une partie. Le risque réel est que la Grande pèse trop face au reste de la partie ; il se juge à la porte plaisir (question la-grande §7 et R3.7), pas au simulateur.

### R3.7 Question à l'humain (porte plaisir)
« As-tu gardé un pot ou une charge de loupe pour la Grande ? Pourquoi ? » Réussi : il l'a fait ou y a pensé (le choix existe). S'il répond « je n'y ai pas pensé », la carte Objectif devra le suggérer (proposition pour la suite, pas maintenant).

### R3.8 Pour le developpeur (`src/sim/` et `tests/` seulement ; ni `src/core/` ni `src/data/`)
1. `src/sim/strategies.ts` : `noteRuleTable(minNote: number, factor = 1)` : même récurrence qu'`optimalTable` (sans commande), mais décision fixe : vendre si note ≥ minNote, sinon ouvrir. Table de `belles+` : chaîne non peinte → `noteRuleTable(BELLES_NOTE)` ; chaîne peinte → `tableFor(null, true)` (comme `decide`).
2. `src/sim/progress.ts` : `valueNow(game, policy, slot, seen)` pour une poupée de Grande = valeur de l'action que `decide` choisit : vendre → `sellOf` ; ouvrir sans contenu vu → `openValue` de la table **de la stratégie** × échelle ; ouvrir avec contenu vu → `contentValue` avec la table de la stratégie (poupée intérieure : V_S(couche + 1, note) × échelle). Accumulateur E par Grande (R3.2) ; nouvelle série `expectedEarned` (un nombre par tick, comme `earned`) = `earned` + Σ (E − résultat réel) des Grandes finies + (E − P) de la Grande lue non finie. Réserve R3.3 dans `wantsPeek` et `wantsPaint`.
3. `src/sim/progressCriteria.ts` : P5 et P6 lisent `expectedEarned` (médiane pour P5, rapport des sommes pour P6, inchangés) ; titres « (pièces espérées) » ; impressions R3.4 ; M1a et M1c aussi en pièces espérées (impression seulement).
4. Tests (`tests/`) : (a) partie sans Grande (`exclude` `grande`) : `expectedEarned` = `earned` à chaque tick ; (b) `noteRuleTable(NOTES.length + 1)` = `blindOpenValue` pour chaque couche et note, `noteRuleTable(1)` = prix de vente ; (c) ≥ 2 000 chaînes de Grande tirées sur des graines différentes, jouées par la table optimale sans outils : moyenne du résultat réel à ± 3 erreurs-types de `openValue(1, Belle) × K` ; (d) réserve : dans la fenêtre, avec 1 pot, une poupée normale n'est pas peinte et la Grande l'est.
5. Rapport : P5 et P6 en pièces réelles **et** espérées, impressions R3.4, M1 inchangé ou non.

### R3.9 Décision (2026-11-08) : P5 sacrifié pour cette porte plaisir (fait foi sur R3.5, point 2)
**Mesure** (commit 18590aa, 20 graines, rapport de l'equilibreur ; **non relancé par moi**, pas de Bash dans cet agent) : P5 espéré posé **0,933** (réel 0,982), pressé **1,009** (réel 1,184) ; seuil **1,05 inchangé**. Tapis rapide : 3,3 s est le meilleur (3,45 s : posé 0,900), le levier R3.5 (1) est épuisé. Tous les autres critères passent, M1a 3,735. **Non vérifié** : les impressions R3.4 (poupées posées, minutes de déblocage) ne sont ni dans le journal ni lues ici ; le chef de projet les copie dans docs/journal/etape-05.md.

**Pourquoi aucune donnée autorisée ne fait passer P5** (calcul à la main, non simulé) :
1. **Plafond par poupée.** P5 compare deux lecteurs : `belles+` lit la note, `optimale+` lit la note et la couche. Dans la boucle de base, la couche en plus vaut r ≈ 1,06 par poupée (M2c 1,059 ; 6a `belles` ≤ 0,95 × optimale, donc r ≥ 1,053).
2. **Les outils effacent cet écart** (vérifié dans `src/sim/progress.ts` : `decide`, contenu vu → table optimale ; `strategyTable`, chaîne peinte → table optimale) : sur une poupée regardée ou une chaîne peinte, `belles+` décide comme l'optimale. Part de la valeur sans outil s ≈ 0,6 (pot ≈ 1 chaîne sur 10 à × 3,5 ≈ 0,35 / 1,25 = 28 % de la valeur ; loupe ≈ 1 poupée sur 5 après la recharge). Plafond à temps égal : 1 + 0,06 × 0,6 ≈ **1,036 < 1,05**. Le pressé (1,009), plafonné par le tapis des deux côtés, est proche de ce plafond.
3. **Temps.** `optimale+` ouvre plus ; en posé (animations entières) elle pose moins de poupées : 0,933 / 1,009 ≈ 0,925, soit ≈ 7,5 % de poupées en moins (à confirmer sur l'impression R3.4). Toute vitesse est interdite (R2.7).
- Pour passer, il faudrait r ≥ 1 + 0,05 / 0,6 ≈ **1,083** par poupée, sans coût en temps : une refonte du cœur (notes, prix par couche) qui touche M1, M2, P0 (profondeur 4a) et G1 (valeur de la Belle de couche 1). Pas avant la porte plaisir.

**Règle « verrous comptés en couches jouées » : écartée.** (a) Elle paie l'**ouverture**, pas la lecture : le marteleur ouvre tout et débloquerait le premier ; chaque ouverture gagnerait une valeur cachée (le progrès de la boutique), ce qui fausse le choix vendre/ouvrir que seules la note et la couche doivent porter. (b) Elle retire la borne du tapis qui tient P2 (R2.1 : les couches par minute ne sont pas bornées par le tapis, et triplent pour qui écourte). (c) Elle ne touche pas le point 2 : des outils plus tôt rendent aussi `belles+` optimale plus tôt.

**Ce que l'échec de P5 ne veut pas dire** : marteler ne paie pas (M1a 3,735, seuil 1,5) ; lire la note paie (M2 note seule 2,275 × l'aveugle). P5 mesure la nuance de la couche entre deux lecteurs ; après ≈ 5 min, la loupe et la peinture (nouveautés Information et Risque) remplacent en partie cette nuance par d'autres décisions (où mettre la charge, quel pot).

**Statut** : P5 **« sacrifié »** selon l'ordre écrit d'avance (R2.6 : P2 > P8 > P5) ; seuil 1,05 gardé ; `npm run sim` l'imprime toujours en ÉCHEC ; **aucun changement** de `src/core/`, `src/data/`, `src/sim/`. Signalé à l'utilisateur à la porte plaisir.

**Question à l'humain (critère oui/non écrit d'avance, règle anti-boucle)** : « Sur une poupée sans loupe ni peinture, la couche (1 à 5) a-t-elle changé ta décision au moins une fois ? Donne un exemple. »
- Réussi : il cite un cas où une même note se vend à une couche et s'ouvre à une autre.
- Échec : « je vends les belles et j'ouvre le reste » ou « la couche ne compte pas ». Seulement dans ce cas : révision du cœur après la porte, cible r ≥ 1,09 par poupée (M2c), avec une impression de s (part de la valeur sans outil) ajoutée au simulateur.

**Avocat du diable**
- *Relecteur : « Sacrifier un critère, c'est baisser un seuil sans le dire. »* L'ordre de priorité était écrit avant la mesure (R2.6, R3.5) ; le seuil reste, l'échec reste imprimé, et la suite dépend d'une réponse humaine dont le critère est écrit ici, avant le test.
- *Joueur exigeant : « Si la couche ne compte plus, le choix devient un réflexe. »* Il reste un choix par note (`belles+` vend 2 notes et en ouvre 3, ce n'est pas un seul bouton), et les outils ajoutent des décisions (charge, pot, réserve pour la Grande). Si l'humain le vit comme un réflexe, la question ci-dessus le détecte et déclenche la révision.

## Révision 2 (2026-11-08) — problèmes 2 et 3 du joueur-critique (fait foi sur R1 et le corps là où ils diffèrent)

Origine : docs/journal/etape-05.md, « Problèmes rencontrés », problèmes 2 (plus de nouveauté après ≈ 10 min, boutique vide, argent inutile, écran de 15:00 = écran de 0:20) et 3 (arrivée invisible ou trop lente ; P4 en échec). Valeurs de départ = `src/data/` du commit 0be07c7. Tous les chiffres : **calcul à la main, non simulé** ; le simulateur fait foi. Nouvelle fiche : [la-grande.md](la-grande.md). Rien de la table-machine n'est repris.

### R2.1 Diagnostic du problème 2 : la boutique payée à l'argent ne peut pas tenir P2
- Revenu estimé (pièces gagnées cumulées, depuis M1 : réfléchie 47,96 pièces/poupée à 4,4 s ≈ 650/min ; posé à 3,6 s ; lent à 5,1 s ; ± 10 % entre graines) : **posé meilleure graine** 8 350 à 10:00, 13 250 à 15:00 ; **lent pire graine** 4 470 à 10:00, 7 140 à 15:00.
- P2 exige pour chaque courbe une nouveauté entre 10:00 et 15:00 : son prix cumulé doit tomber dans [4 470 ; 7 140] pour l'un et dans [8 350 ; 13 250] pour l'autre. **Les deux fenêtres sont disjointes** : il faudrait deux nouveautés tardives de plus, et la fenêtre commune des 4 courbes (posé et lent, meilleure et pire graine) se réduit à ≈ 3 % de prix. C'est la conclusion de l'étape 4 (« impossible par les données »), aggravée par le revenu + 21 %.
- Ce qui est stable entre joueurs, c'est le **nombre de poupées** : nul ne peut poser plus d'une poupée par intervalle du tapis. Par 10:00, au plus 1 + 600 / 3,3 = **182,8** poupées, quel que soit le profil ou la graine.

### R2.2 Règle retenue : la boutique arrive avec les poupées, et la Grande attend dès 0:00
- **A. Chaque article arrive à D poupées posées ou au temps T, le premier des deux** [RÉGLAGE] `unlockDolls`, `unlockSeconds` dans `src/data/shop.ts` + [CODE]. Avant, il est **verrouillé** : sa carte montre « arrive bientôt » et une barre remplie à `max(poupées posées / D, temps / T)` (contour pointillé, jamais la couleur seule). On ne peut pas l'acheter. Les D croissent le long de la liste : les articles verrouillés sont toujours après les débloqués.
  - D cale le joueur **rapide** (jamais une nouveauté de fin avant 10:00, borne du tapis ci-dessus) ; T protège le joueur **très lent** (≈ 12 poupées/min, rythme du profil `lent`).
  - « Poupées posées » = compteur `dollsPlaced` (chaque poupée du tapis posée sur le socle, la Grande comprise).
- **B. La Grande** (fiche [la-grande.md](la-grande.md)) : objectif visible dès 0:00 (dans la scène et sur une carte), 1re offre à 185 poupées ou 13:30, 2 500 pièces, puis × 2 toutes les 40 poupées. C'est la 5e nouveauté (Échelle) et l'usage de l'argent qui reste.
- Prix et ordre de la boutique **inchangés** (§R1.5) : seuls D et T s'ajoutent.

| # | Article | Prix | D (poupées) | T | Achat posé (3,6 s) | réfléchi (4,4 s) | lent (5,1 s) |
|---|---|---|---|---|---|---|---|
| 1 | Loupe ★ | 70 | 0 | 0:00 | 0:10 | 0:12 | 0:13 |
| 2 | Loupe : recharge | 220 | 10 | 1:00 | ≈ 0:40 | ≈ 0:45 | ≈ 0:55 |
| 3 | Carnet de commandes ★ | 290 | 35 | 3:00 | **2:06** | **2:34** | **2:58** |
| 4 | Loupe : grande | 350 | 60 | 5:00 | 3:36 | 4:25 | 5:00 |
| 5 | Peinture dorée ★ | 390 | 85 | 7:00 | **5:06** | **6:14** | **7:00** |
| 6 | Tapis rapide | 400 | 100 | 8:30 | 6:00 | 7:21 | 8:30 |
| 7 | Second pot | 440 | 115 | 9:30 | ≈ 6:50 | 8:27 | 9:30 |
| 8 | Commandes dorées ★ | 460 | 135 | 11:00 | **≈ 7:56** | **9:54** | **11:00** |
| 9 | Clients patients | 490 | 150 | 12:00 | ≈ 8:45 | 11:01 | 12:00 |
| 10 | Troisième pot | 520 | 165 | 13:00 | ≈ 9:35 | 12:08 | 13:00 |
| 11 | Loupe : géante | 580 | 175 | 14:00 | ≈ 10:10 | 12:52 | 14:00 |
| G | **La Grande** ★ (carte à part) | 2 500 | 185 | 13:30 | **≈ 10:41** | **13:30** | 13:30 si ≥ 2 500 d'avance |
Posé après Tapis rapide à 3,3 s s'il va plus vite que le tapis (sinon tout glisse de ≤ 25 s). Argent : chaque article est payable à son déblocage pour le lent pire graine (prix cumulés 580 / 1 320 / 2 620 / 4 210 contre ≈ 1 000 / 3 000 / 5 200 / 7 100 gagnés aux mêmes instants), sauf la Grande (il attend, ou elle passe après 15:00).

### R2.3 Règle des 5 minutes (P2) sur 15:00
| Écart | Le plus rapide possible (tapis) | Posé | Réfléchi | Lent | Très lent (7 poupées/min) |
|---|---|---|---|---|---|
| 0 → loupe | 0:10 | 0:10 | 0:12 | 0:13 | ≈ 0:20 |
| loupe → carnet | ≥ 1:56 | 1:56 | 2:22 | 2:45 | 2:40 (T) |
| carnet → peinture | ≥ 3:00 | 3:00 | 3:40 | 4:02 | 4:00 (T) |
| peinture → dorées | ≥ 2:50 | 2:50 | 3:40 | 4:00 | 4:00 (T) |
| dorées → Grande | ≥ 2:45 | 2:45 | 3:36 | (2:30 si l'argent) | — |
| dernière → 15:00 | < **5:00** (Grande après 10:00, garanti) | 4:19 | 1:30 | **4:00** | 4:00 |
Plus grand écart : **4:19** (posé), sans dépendre de la graine pour les instants fixés par D et T. Le lent ne compte pas sur la Grande (sa dernière nouveauté est à 11:00 au plus tard). Écart entre deux achats (P3b) : ≤ 25 poupées entre deux déblocages → ≤ 1:30 (posé), ≤ 1:00 en fin de partie (lent, par T).

### R2.4 M1 tient (calcul à la main, non simulé)
- Seul le réfléchi est touché : carnet 2:34 (≈ 1:20 avant), peinture 6:14 (≈ 2:50), dorées 9:54 (≈ 4:50). Hypothèse **non vérifiée** : la peinture rapporte ≈ + 20 % du revenu quand on l'a, le carnet ≈ + 8 % (P6 ne garantit que + 10 % et + 8 %) ; le simulateur l'imprime (P6).
- M1b : minute 1 inchangée (2,05) ; minute 2 ≈ 2,506 × 0,92 = **2,31** ; minute 3 ≈ 2,846 × 0,78 = **2,22** ; minute 4 ≈ 2,391 × 0,80 = **1,91** ; minute 5 ≈ 3,253 × 0,80 = **2,60**. Plus petit : minute 4, ≈ 1,9 (seuil 1,5).
- M1a : réfléchi ≈ − 600 pièces sans les outils plus tôt, + 370 en moyenne avec la Grande (13:30) → ≈ − 2,5 % → **≈ 2,76** (seuil 1,5). M1c ≈ 2,3.
- Le marteleur : il débloque comme le posé (≈ 17,6 poupées/min) mais n'a pas l'argent ; son Tapis rapide (prix cumulé 1 720 à ≈ 236/min) reste vers 7:20, comme aujourd'hui. La Grande : jamais 2 500 d'avance avant 15:00 ; s'il l'avait, il perdrait ≈ la moitié de sa mise (aveugle / P = 0,495).

### R2.5 Problème 3 : l'arrivée (rythme et lisibilité)
**Qui attend, et pourquoi** (temps par poupée × tapis 3,6 puis 3,3 s) :
- le **marteleur** joue plus vite que le tapis (36,4 % mesuré ≈ 1 − 2,1 / 3,3 : ≈ 2,1 s de jeu par poupée) : c'est le frein voulu (§3.2). M1 mesure ce qui compte ; le seuil de 35 % est retiré.
- le **pressé** qui lit : **Non vérifié** : son temps de jeu par poupée. S'il est ≈ 2,65 s, son plancher est 1 − 2,65 / 3,3 = **20 %** : le 19,5 % mesuré serait tout entier ce plancher, et aucune file ni aucun réglage qui ne paie pas aussi le marteleur ne le baisse. Le simulateur l'imprime (critère P4a').
- le **réfléchi** et le lent (≥ 4,4 s) n'attendent jamais : leur file est pleine (≈ 18 % au simulateur, 39 % chez l'agent du critique, plus lent). Pour eux, le problème n'est pas la vitesse mais que **rien ne bouge et qu'on ne voit pas ce qui arrive**.

**Options écartées** (calculs à la main) :
| Option | Effet chiffré | Pourquoi non |
|---|---|---|
| Tapis qui accélère quand le socle est vide | `belles` pressée ≈ 1,26 × l'optimale par minute (§3.2) | paie ceux qui ne lisent pas |
| Une vente fait livrer la suivante tout de suite (1 fois par intervalle) | « tout vendre » martelé : 2 × 12,34 / 3,3 s = 449/min, contre ≈ 650 pour le réfléchi | rapport 1,45 < 1,5 : un nouveau martelage, sur Vendre |
| Tremblement et séparation − 0,1 s | réfléchi + 3,7 % de poupées ; marteleur 0 | le posé (3,6 s = le tapis) attend plus : critère 7 (≤ 5 %) en danger ; et le suspense raccourcit |
| La suivante arrive pendant le vol des pièces | réfléchi − 0,24 s/poupée (+ 5,8 %) | même critère 7 ; brouille le résultat et « renoncé » |
| File 3 → 5 places | ne baisse que l'excès dû à la file pleine, pas le plancher ; marteleur + ≈ 2 % de poupées | gardé comme levier seulement (R2.7) |
| Tapis express 3,0 s | P5 posé ≈ 1,08 × 3,3 / 3,6 ≈ 0,99 | P5 passe avant P4 ; reste conditionnel (§3.4), hors liste |

**Règle retenue : aucun changement de vitesse ; l'arrivée devient lisible** [CODE] ui/render (formes et place exactes : artiste ; mouvement : sensation) :
- **L1 Cadrage** : les 3 places de la file, l'entrée du tapis et la poupée en approche sont **entières dans l'image** à 1280×800 (capture docs/gifs/critique-05-15m00.png : la 3e place est coupée au bord gauche). La poupée en approche est visible au moins pendant sa **dernière seconde** de tapis. [RÉGLAGE] `src/data/graphics.ts` (position du tapis ou de la caméra).
- **L2 Note sur la file** : au-dessus de chaque poupée de la file et de la poupée en approche, ses points de note « ●●●●○ » (≥ 12 px, contour, lisibles en niveaux de gris). Le joueur sait ce qui arrive ; le marteleur voit arriver la Superbe qu'il va casser.
- **L3 Attente ancrée** : quand le socle est vide, « Prochaine poupée dans 1,2 s » s'affiche **au-dessus de la poupée en approche** (≥ 16 px), plus en haut de l'écran.
- **L4 Tapis arrêté** : « File pleine : tapis arrêté » s'affiche **à l'entrée du tapis** (≥ 12 px) ; le tapis visible défile quand il tourne et s'arrête net quand la file est pleine (**Non vérifié** : s'il défile déjà ; le développeur le vérifie dans `src/render/`).
- **Intention pour la sensation** (aucune durée ne change, `DURATIONS.deliver` reste 0,6 s) : petit choc à l'entrée dans la file, la file avance d'un cran visible, la poupée se pose sur le socle (écrasement léger, anneau de poussière).

### R2.6 Critères (numérotés, imprimés par `npm run sim`)
- **P2** : instants 0, Loupe, Carnet, Peinture, Commandes dorées, **1re Grande**, 15:00 : chaque écart ≤ **5:00**, `pose` et `lent`, pire graine (nouveauté non achetée avant 15:00 : on la saute). Attendu ≤ 4:19.
- **P3** inchangé.
- **P4a'** (remplace P4, pressé) : après Tapis rapide, `presse` + `optimale+` : socle vide ≤ **max(0 ; 1 − s_jeu / intervalle) + 0,03**, où s_jeu = (temps − temps socle vide) / poupées posées. Imprimer s_jeu, le plancher et l'excès. Mesure ce que la file fait perdre, pas la vitesse du joueur.
- **P4b** (marteleur) : socle vide imprimé, **sans seuil**.
- **P8 L'argent sert** : à 15:00, `pose` médiane, argent en banque < prix de la prochaine Grande non achetée. Imprimer l'argent non dépensé à 15:00 pour chaque profil.
- **G1, G2** : fiche la-grande.md §7 (G1 statique : optimale / P dans [1,05 ; 1,30], aveugle / P ≤ 0,60 ; G2 : 1re Grande `pose` pire graine ≤ 13:00).
- **M1, M2, P0, P1, P5, P6, P7** inchangés et doivent rester vrais. **P5 et P6 se comptent en pièces espérées** (Révision 3, R3.2), seuils inchangés.
- **Ordre de priorité** (remplace R1.3) : **M1** > P0 > M2 > P1 > **P2** > **P8** > P5 > P3 > G1 > G2 > P7 > P4a' > P6.

### R2.7 Leviers de l'équilibreur (dans l'ordre) et interdits
1. P2 : D et T des 4 nouveautés ; règles : écart entre deux nouveautés ≤ **50 poupées** et ≤ **4:00** de T ; D de la 1re Grande ≥ **183** (borne du tapis à 10:00).
2. Prix des nouveautés : payables au déblocage par le `lent` pire graine (achat − déblocage ≤ 20 s, imprimé).
3. P8 et G2 : `GRANDE.priceGrowth` dans [1,6 ; 2,5] ; `firstPrice` dans [2 000 ; 3 500] ; G1 : `innerDivisor` dans [22 ; 30].
4. Prix des articles « chiffre » × 1 à 2 (ils entrent en concurrence avec la Grande : un vrai choix « l'amélioration maintenant ou la Grande plus tôt »).
5. Si M1b < 1,6 à une minute : peinture D 85 → 75 et T 7:00 → 6:00, puis commandes dorées 135 → 125 (garder l'écart ≤ 50).
6. Si P4a' échoue (excès > 3 points) : `DELIVERY.queueSize` 3 → 4.
- **Superbe à 5 : validée, c'est le plafond.** La borne de R1.7 devient **[3,5 ; 5]**. Raisons : M1 tient par la queue haute des prix (levier qui a marché) ; une Superbe plus chère sert surtout la règle « note seule » (elle la vend toujours) : M2c vaut 1,059 pour un seuil de 1,04, il ne reste que 1,9 point. La Superbe de couche 5 (328) dépasse le trésor (151) : accepté, car on ne l'atteint qu'en ouvrant (c'est une révélation) ; le gros lot de l'ouverture est la Grande (fiche §6).
- **Trésor 0,37 × (92 à 151) : validé** (P × moyenne 44,8 dans [44 ; 48]) comme bon moment fréquent. Repli si l'humain le trouve « petit » à la porte plaisir : 0,27 × (1,9 à 3,1) × base(5) = 125 à 203 (P × moyenne 0,27 × 163,8 = 44,2), un toutes les ≈ 5,2 × 0,37 / 0,27 = 7,1 min (réfléchi ; 4c ≤ 10 tenu).
- **Interdits** : toute vitesse du tapis (base < 3,6 s, tapis express, accélération quand le socle est vide, livraison immédiate) ; 1re Grande sous 183 poupées ; Grande qui remplit une commande ; Superbe > 5 ; P × moyenne du trésor hors [44 ; 48] ; écart entre nouveautés > 50 poupées.

### R2.8 Pour le développeur : liste exacte
**Données**
1. `src/data/shop.ts` : `ShopItem` gagne `unlockDolls` et `unlockSeconds` (table R2.2) ; nouvelle constante `GRANDE = { firstPrice: 2500, priceGrowth: 2, firstUnlockDolls: 185, firstUnlockSeconds: 810, everyDolls: 40, outerNote: 3, innerDivisor: 26, seedSalt: 0x67726e }`.
2. `src/data/controls.ts` : action `buyGrande`, touche **G**.
3. `src/data/texts.ts` : « arrive bientôt » ; carte « [G] La Grande », « Tout dedans × {k} · se revend {p} », « encore {n} », « Acheter {p} » ; « · la Grande » sur l'étiquette ; bulle du 1er achat (la-grande §3).
4. `src/data/graphics.ts` : `GRANDE_VISUAL.scale` 1,6 et place du socle de la Grande ; cadrage L1.
5. `src/data/balance.ts` `PROGRESS_CRITERIA` : `presseExcessMax` 0,03 (remplace `idlePresseMax`) ; `idleMarteleurMax` retiré ; `grandeEvMin` 1,05, `grandeEvMax` 1,30, `grandeBlindMax` 0,60, `grandeFirstBuyPoseSeconds` 780.

**Core** (chaque règle a son test)
6. `game.ts` : `dollsPlaced` (incrémenté par `onDollPlaced`) ; `isUnlocked(game, item)` = `dollsPlaced ≥ unlockDolls` ou `tick ≥ ticksFor(unlockSeconds)` ; `buy` refuse un article verrouillé ; `visibleShop` inchangé.
7. Grande (la-grande §2) : `grandeOffer(game)` → `{ n, price, unlocked }`, `buyGrande(game)`, tirage à part, note de couche 1 forcée **après** le tirage, `Slot.scale` et `Slot.outerPrice` ; un seul point de calcul des prix d'un slot (vérifier par grep chaque appel de `salePrice(` et `trapFine(`) ; montants de contenu × `scale` avant la peinture ; aucune commande ne se remplit sur une chaîne de Grande ; `forgone` lit le prix du slot.

**Interface et rendu**
8. Carte verrouillée (« arrive bientôt » + barre, contour pointillé) ; carte Objectif toujours visible, touche G.
9. Arrivée : L1 à L4 (R2.5).
10. Grande dans la scène (la-grande §3) : socle à droite dès 0:00, × 1,6 en jeu, moitiés gardées en trophée.

**Simulateur**
11. `progress.ts` : l'acheteur respecte les verrous ; après la boutique, il achète la Grande dès qu'elle est débloquée et payable (tous les profils, `marteler` compris) ; décisions sur la Grande = table optimale × K, couche 1 = max(P, ouvrir × K) ; politiques d'outils inchangées (seuils en pièces, sans mise à l'échelle).
12. `progressCriteria.ts` : P2 avec la Grande ; P4a' (s_jeu, plancher, excès) ; P4b imprimé ; P8 ; G1 ; G2 ; argent non dépensé à 15:00 ; minute de déblocage et d'achat de chaque article.

**Tests (Vitest)**
13. Verrou : achat refusé avant D et avant T, permis dès l'un des deux ; `dollsPlaced` + 1 par poupée posée (Grande comprise).
14. Grande : la-grande §7.

Ordre de construction : (1) verrous (6, 8, 11, 13) ; (2) Grande core et simulateur (7, 11, 12, 14) ; (3) cartes ; (4) Grande dans la scène ; (5) arrivée L1 à L4. P2 ne passe qu'après (2).

### R2.9 Avocat du diable
**Objection 1 — « Je suis riche et le marchand me fait attendre : c'est un minuteur déguisé. »**
Réponse : l'attente se compte en **poupées que je joue** (le joueur rapide est servi plus tôt, jusqu'à la borne du tapis), la barre est visible, deux déblocages sont séparés de ≤ 25 poupées, et l'argent a toujours un usage visible : la Grande, dès 0:00. Sans verrou, R2.1 montre qu'aucun prix ne donne une nouveauté toutes les 5 min à la fois au joueur rapide et au lent : l'un ou l'autre aurait 7 à 10 minutes sans rien.

**Objection 2 — « Tout est payable au déblocage : les prix ne veulent plus rien dire. »**
Réponse : vrai pour les nouveautés, voulu (P2 ne doit pas dépendre de la chance). Pour les améliorations « chiffre », le levier 4 les monte jusqu'à ce qu'elles concurrencent la Grande : « la recharge de loupe maintenant, ou la Grande 40 s plus tôt ». Et la Grande elle-même est un pari, pas un achat (fiche §5).

### R2.10 Testeur et humain
- **Testeur** (navigateur muet, 1280×800) : carte verrouillée et carte Objectif lisibles (≥ 12 px, états distingués en niveaux de gris) ; L1 : la poupée en approche est dans l'image pendant ≥ 1,0 s avant d'entrer dans la file (images d'une capture vidéo) ; L2 : points de note de la file ≥ 12 px ; captures du monde à 0:20 et 15:00 (même graine, `pose` scripté) : ≥ 2 différences dans la scène 3D ; GIF de la Grande (la-grande §1).
- **Humain** (porte plaisir, avec la question 4 du plan) : « Quand tu attendais une poupée, savais-tu laquelle arrivait ? » Réussi : oui, il cite sa note. Et les deux questions de la-grande §7.

## Révision 1 (2026-11-08) — marteler ne doit pas payer (critère M1, fait foi)

Origine : étape 5 (joueur-critique) et décision de l'utilisateur, docs/decisions.md du 2026-11-08. Diagnostic et règle : [boucle-de-base.md](boucle-de-base.md) §R3 (prix selon la rareté, « renoncé ») et [piege.md](piege.md) §R1 (le piège reprend le prix de la poupée ouverte). Tous les chiffres : **calcul à la main, non simulé**.

### R1.1 La règle en une phrase
Une belle poupée se vend cher, et l'ouvrir à l'aveugle la casse : le piège reprend son prix et le résultat affiche ce qu'on a laissé en vente. Le tapis plafonne déjà la vitesse du marteleur (l'accélération × 3 ne lui donne que du socle vide), donc tout se joue sur **la valeur par poupée** : lire doit valoir ≥ 1,85 fois l'aveugle (attendu **2,16**, avant 1,39).

### R1.2 Stratégies du simulateur [CODE] `src/sim/progress.ts` + [RÉGLAGE] `PLAYER_PROFILES`
**`reflechie`** = profil `reflechie` + politique `optimale+` (« bien choisir ») :
- décisions selon la table optimale (avec commande et peinture) et politiques d'outils actuelles (loupe : `peekGainThreshold` ; peinture : seuils actuels ; commandes : livrer si c'est mieux) ;
- **temps de lecture tiré pour chaque poupée lisible** (chaque nouvelle clé `slotKey`) : un nombre entier de ticks, uniforme de `ticksFor(0,8)` = 16 à `ticksFor(1,5)` = 30 inclus (moyenne 1,15 s). Le tirage vient d'un générateur à part, `createRng(deriveSeed(graine, SIM_PROGRESS.reflechieSalt))`, pour ne jamais toucher aux poupées ; même graine, mêmes temps ;
- + 0,4 s (`toolReadSeconds`) par outil utilisé sur cette poupée (inchangé) ;
- n'écourte **jamais** (prudent : écourter aiderait surtout le lecteur) ;
- achats : premier article achetable parmi les 3 visibles, dès qu'il l'est (`buyAll` actuel).

**`marteler`** = profil `marteleur` + politique `ouvrir` :
- appelle `act(game, 'open')` **tous les 3 ticks** (`ticksFor(PLAYER_PROFILES.marteleur.pressSeconds)`, 0,15 s), dans toutes les phases, et rien d'autre. C'est le core qui décide (ignoré avant 0,25 s, retenu, exécuté, écourté × 3), exactement comme Espace au clavier. La logique « décision à 0,25 s » et « écourte 1 tick après » est retirée pour ce profil (elle doublerait les appuis) ;
- n'utilise jamais la loupe ni la peinture, ne livre jamais (il n'appuie que sur Ouvrir) ;
- achats : `buyAll` comme `reflechie`.
- Le critère P4 (socle vide du marteleur) se mesure désormais avec ce profil.

### R1.3 Critères (numérotés, imprimés par `npm run sim`) [CODE] `src/sim/progressCriteria.ts` + [RÉGLAGE] `PROGRESS_CRITERIA`
- Mesure : **100 graines** (`SIM_PROGRESS.m1Seeds`, graine de base + 0..99), 15 min. Le développeur note la durée de calcul dans le journal ; si elle dépasse 2 min, le chef de projet décide.
- **M1a (critère de l'utilisateur)** : Σ des pièces gagnées à 15:00 (argent + dépenses) sur les 100 graines : `reflechie` ≥ **1,5** × `marteler`.
- **M1b** : pour chaque minute k = 1 à 5, Σ des pièces gagnées **pendant** la minute k : `reflechie` ≥ **1,5** × `marteler`.
- **M1c (lecteur lent, prudence)** : profil `lent` (1,5 s fixe) + `optimale+`, Σ à 15:00 ≥ **1,25** × `marteler`.
- **M2 (chaque indice rapporte)**, sur le simulateur de base (10 000 poupées, sans outils), par poupée : meilleure `arret-N` ≥ **1,15** × `ouvrir` (la couche) ; meilleure « note seule » ≥ **1,5** × `ouvrir` (la note) ; `optimale` ≥ **1,04** × meilleure « note seule » (note + couche).
- On imprime, pour `reflechie`, `marteler` et `lent` : s par poupée, pièces par poupée, poupées jouées, pièces par minute (minutes 1 à 5 et total), socle vide %, file pleine %, trésors, pièges ouverts et amendes payées, « renoncé » cumulé (Σ des prix renoncés quand le résultat valait moins), et la répartition des rapports par graine (minimum, 10e centile, médiane).
- Pour information (sans seuil) : `belles+` avec le profil `reflechie`, pièces par minute rapportées à `reflechie` (tension de boucle-de-base §R3.5).
- **P5** : seuil 1,08 → **1,05** (attendu ≈ 1,08 : `optimale` / `belles` = 1,08 par poupée, et les deux sont limitées par le tapis au profil posé).
- **Ordre de priorité (remplace §6.5)** : **M1** > P0 (4a, 4b, 2, 5 de la boucle) > M2 > P1 > P2 > P5 > P3 > P7 > P4 > P6.

### R1.4 Attendu (calcul à la main, non simulé)
| Profil, politique | s / poupée | pièces / poupée (avant → après) | pièces / min sans outils (avant → après) |
|---|---|---|---|
| `marteler` (tapis 3,6 s) | 3,6 | 13,31 → **12,45** | 222 → **207** |
| `marteler` après Tapis rapide (3,3 s) | 3,3 | 12,45 | 242 → 226 |
| `reflechie` (1,15 s en moyenne) | 4,4 | 18,44 → **26,84** | 253 → **368** |
| `pose` (0,8 s) | 3,6 | 26,84 | 307 → 447 |
| `lent` (1,5 s) | 5,1 | 26,84 | 215 → 314 |

| Rapport `reflechie` / `marteler` | Avant | Après |
|---|---|---|
| minute 1 (le marteleur vide la réserve de départ : ≈ 19 poupées contre 13,5) | ≈ 1,0 | **≈ 1,6** (à risque, voir R1.7) |
| minutes 2 à 5 | ≈ 1,2 | ≈ 1,8 à 2,0 |
| 15 min (M1a) | ≈ 1,3 | ≈ 1,7 sans aucun outil ; ≈ 2 avec loupe, commandes et peinture |
| `lent` sur 15 min (M1c) | ≈ 1,0 | ≈ 1,45 sans outils |

Marteler sur 15 min ≈ 3 300 pièces (Tapis rapide acheté vers 8 min) ; réfléchir ≈ 5 500 sans outils, ≈ 6 500 à 7 000 avec (estimation grossière, non détaillée).

### R1.5 Boutique (remplace les prix de §2.2 et `src/data/shop.ts`) [RÉGLAGE]
Le revenu de celui qui lit monte de ≈ × 1,45 : tous les prix sont multipliés par **1,45** (arrondis à 10). **Tapis rapide** passe de la 2e à la 6e place : il ne sert qu'aux joueurs plus rapides que le tapis (posé, pressé, marteleur), jamais au réfléchi (4,4 s par poupée, file pleine).

| # | Article | Prix (avant) |
|---|---|---|
| 1 | Loupe | **70** (50) |
| 2 | Loupe : recharge | **220** (150) |
| 3 | Carnet de commandes | **290** (200) |
| 4 | Loupe : grande | **350** (240) |
| 5 | Peinture dorée | **390** (270) |
| 6 | Tapis rapide (3,6 → 3,3 s) | **400** (100, 2e place) |
| 7 | Second pot | **440** (300) |
| 8 | Commandes dorées | **460** (320) |
| 9 | Clients patients | **490** (340) |
| 10 | Troisième pot | **520** (360) |
| 11 | Loupe : géante | **580** (400) |

Minutes d'achat de `reflechie` (≈ 370 à 450 pièces/min) : loupe ≈ 0:12, carnet ≈ 1:40, peinture ≈ 3:40, commandes dorées ≈ 6:30, toute la boutique vers ≈ 10 min. Le vide de la fin (problème 2 du critique) reste à traiter après M1.

### R1.6 Pour le développeur : liste exacte
**Données** (`src/data/`)
1. `balance.ts` `NOTES` : facteurs 0,3 / 0,6 / 1 / 2 / 4 ; poids 0,25 / 0,22 / 0,25 / 0,20 / 0,08.
2. `balance.ts` `TRAP` : `{ fine: 0.6 }` → `{ priceFactor: 1 }` (commentaire : amende = arrondi(priceFactor × prix de vente de la poupée ouverte)).
3. `balance.ts` `ORDERS.table` o1 : `mult` 1,5 → 2.
4. `balance.ts` `PLAYER_PROFILES` : ajouter `reflechie: { decisionMinSeconds: 0.8, decisionMaxSeconds: 1.5, rushes: false }` ; `marteleur` devient `{ pressSeconds: 0.15, forced: 'ouvrir' }`.
5. `balance.ts` `SIM_PROGRESS` : `m1Seeds: 100`, `reflechieSalt: 0x726566`.
6. `balance.ts` `SIM_CRITERIA` : `tightGap` 0,13 ; `tightCellsMin` 2 ; `openOverSellMin` 1,0 ; `bellesOverOptimalMax` 0,95 ; `bellesOverOptimalPerMinuteMax` retiré (ligne imprimée pour information).
7. `balance.ts` `PROGRESS_CRITERIA` : `readingPaysMin` 1,05 ; nouveaux `m1TotalMin` 1,5 · `m1MinuteMin` 1,5 · `m1Minutes` 5 · `m1LentMin` 1,25 · `m2LayerOnlyMin` 1,15 · `m2NoteOnlyMin` 1,5 · `m2OptimalOverNoteMin` 1,04.
8. `shop.ts` : prix et ordre de §R1.5 (texte de Tapis rapide inchangé).
9. `texts.ts` : « renoncé : {n} » ; ligne du panneau « Piège — {p} % — reprend {n} » avec n = amende de **la poupée lisible** ; bulle du 1er piège : « Piège : il reprend le prix de la poupée ouverte. La loupe le voit. »

**Core** (`src/core/`, chaque règle a son test)
10. `doll.ts` : `trapFine(layer, note)` = `roundHalfUp(salePrice(layer, note).mul(TRAP.priceFactor))` ; `drawContent(rng, layer, note)` reçoit la note de la poupée qui le contient (passée par `drawLayer`) ; **aucun tirage de plus**, même ordre.
11. Fonction pure `forgone(phase)` (dans `game.ts`) : pour une phase `opening` dont le contenu n'est pas une poupée, valeur obtenue = montant ouvert (pièces ou trésor, peinture comprise), −`loss` (piège), 0 (vide) ; renvoie le prix de vente de la poupée ouverte si la valeur obtenue est **strictement** plus petite, sinon `null`. Rien de plus dans l'état.

**Interface** (`src/ui/`)
12. Panneau « Dedans » des couches 2 et 3 : amende lue par `trapFine(couche, note)` de la poupée lisible.
13. « renoncé : N » sous le texte de résultat (pièces, TRÉSOR, Piège, Vide), ≥ 14 px, même fondu que le résultat, seulement si `forgone` n'est pas `null` ; jamais après une vente ni sur une révélation de poupée. Pour un trésor, il apparaît **après** la queue du trésor (le moment du trésor reste intact).

**Simulateur** (`src/sim/`)
14. `strategies.ts` `optimalTable` : valeur d'ouverture **par case** (couche, note) : `P_poupée × moyenne pondérée W(d+1, ·) + P_pièces × moyenne des pièces + P_trésor × moyenne du trésor − P_piège × trapFine(d, n)` ; `meanNext` = moyenne pondérée des `W(d, n)` par note ; corriger le commentaire « identique pour toutes les notes ». Vérifier (grep) chaque usage de `openValue` et de `thresholdFactor` dans `criteria.ts`, `run.ts`, `progress.ts` (seuils imprimés par couche : imprimer la plage par note).
15. `progress.ts` : profils `reflechie` et `marteleur` de §R1.2.
16. `progressCriteria.ts` : M1a, M1b, M1c, M2 et les impressions de §R1.3 ; P5 lit le nouveau seuil.
17. `criteria.ts` : 6a par minute imprimé pour information, sans échec.

**Tests (Vitest)**
18. Table des prix de boucle-de-base §R3.2 exacte ; poids des notes à ± 1 point sur 100 000 tirages.
19. Piège : montant = prix de la poupée qui le contient (Superbe couche 2 → 64 ; Abîmée couche 3 → 8) ; même graine → mêmes types de contenu, notes, pièces et trésors qu'avant (comparer les chaînes sans les montants de piège) ; argent jamais négatif.
20. `optimalTable` : décisions du tableau de boucle-de-base §R3.2 ; valeur par poupée de `optimale` 26,84 ± 0,05 et de `ouvrir` 12,45 ± 0,05.
21. `forgone` : pièces 12 sur une Belle de couche 3 (26) → 26 ; pièces 20 sur une Abîmée (8) → `null` ; vide → prix ; piège → prix ; trésor peint plus grand que le prix → `null`.
22. `progress` : temps de lecture de `reflechie` toujours dans [16 ; 30] ticks et identiques pour une même graine ; `marteler` appelle `act` exactement une fois tous les 3 ticks.

### R1.7 Leviers de l'équilibreur (dans l'ordre) et interdits
Si M1 échoue (d'abord M1b minute 1, la plus serrée) :
1. Piège en **couche 4** : 0 → 5 %, pris sur le vide (26 → 21 %). Calcul à la main : l'aveugle perd ≈ 5 % par poupée, le lecteur ≈ 1 % (il vend les Très belles et Superbes de couche 4).
2. `TRAP.priceFactor` 1 → 1,25.
3. Facteurs : Très belle dans [1,9 ; 2,1], Superbe dans [3,5 ; 4,5] ; poids inchangés (ils tiennent 4a).
4. Tapis rapide encore plus loin dans la liste.
- **Interdits** : tapis de base sous 3,6 s ; livraison immédiate ou tapis qui accélère quand le socle est vide (règle de §3.2) ; `P × moyenne` du trésor hors de [44 ; 48] ; atteinte du cœur (4b) sous 5 % ; amende plus grande que le prix (règle ferme du piège).

### R1.8 Contraintes transmises (problèmes 2 et 3 du critique, à traiter ensuite)
- Toute correction de l'arrivée (problème 3) doit garder **M1** : rien qui accélère le tapis quand le socle est vide (c'est le marteleur qui a le socle vide).
- Tension mesurée à la main : avec 1,15 s par décision, `belles+` (3,6 s par poupée, tapis) gagnerait ≈ 1,13 × `optimale+` (4,4 s) **par minute** : la descente coûte du temps au lecteur. Piste pour le problème 3 : rendre les chaînes profondes plus rapides pour qui lit (par exemple, tremblement et séparation plus courts pour les poupées intérieures), pas le tapis plus rapide pour tous.
- Problème 2 (fin de boutique) : avec les prix × 1,45, `reflechie` vide la boutique vers 10 min.

### R1.9 Testeur et humain
- **Testeur** (navigateur muet, même graine, 5 min chacun, deux joueurs scriptés) : lecteur scripté (décision 1,15 s après l'étiquette, table optimale, sans outil) et marteleur scripté (Espace toutes les 0,15 s, achats dès que possible). Il relève les pièces par minute, minutes 1 à 5. C'est la mesure de l'humain, à la place du rythme du joueur-critique. Captures : « renoncé : N » et « Piège — 8 % — reprend 51 » (≥ 14 px, lisibles en niveaux de gris).
- **Question à l'humain** (porte plaisir) : « Joue 1 minute en ouvrant tout sans lire. Qu'as-tu remarqué ? » Réussi s'il dit qu'il gagne moins, ou qu'il a cassé des belles poupées.
- **Avocat du diable** : voir boucle-de-base §R3.5 (le réflexe « je vends les 4 et 5 points » ; le marteleur voit plus de trésors) et piège §R1 (« −102, c'est punitif »).

## 1. Résumé

- **Phrase du joueur** : « Je vois toujours ce que je peux m'offrir ensuite et combien il me manque ; toutes les 3 ou 4 minutes, un achat change ma façon de jouer. »
- **Monnaie** : une seule, les **pièces** (Decimal). Aucune autre ressource dans le prototype.
- **Les 3 améliorations « façon de jouer »** (concept n° 1, 5, 6) + le **piège** (contenu, concept n° 2) :

| Minute visée (joueur posé 0,8 s) | Nouveauté | Type | Ce qu'elle change dans « vendre ou ouvrir » |
|---|---|---|---|
| 0:00 | Piège dans le contenu (couches 2 et 3), 1er vu vers 0:45 | Risque (subi) | la descente n'est plus gratuite : la Très belle de couche 3 devient une hésitation (écart 3,5 %) |
| **0:25** | **Loupe** (n° 1) | Information | on voit le contenu immédiat avant de choisir ; le choix devient « où dépenser la charge » |
| **3:50** | **Carnet de commandes** (n° 5) | Contrainte | une poupée précise vaut ×1,3 à ×2 : on **s'arrête** plus tôt (Belle de couche 3 vendue) ou on **descend** pour l'atteindre |
| **7:30** | **Peinture dorée** (n° 6) | Risque (choisi) | une poupée peinte multiplie son contenu ×3 jusqu'au bout de la chaîne : on ouvre tout, et on parie sur l'endroit où peindre |
| **11:15** | **Commandes dorées** (palier 2 de n° 5, avec n° 6) | Combinaison | le client veut une poupée **peinte** à la couche 3 ou 4 : on peint tôt au lieu de garder le pot pour le cœur |
| ≈ 15 | (après la porte plaisir) table de la machine | Automatisation | hors prototype, docs/mecaniques/table-machine.md |

Types successifs : Risque → Information → Contrainte → Risque → Combinaison : jamais deux fois le même de suite (le piège et la peinture, tous deux « risque », sont séparés par la loupe et les commandes).

**Pourquoi ces 3 et pas les autres** : loupe = l'information demandée par le plan, et le seul contre au piège ; commandes = un **objectif visible** à tout moment (« le joueur sait toujours quel est son prochain objectif ») et le seul moyen simple de rendre la vente intéressante en haut de la descente ; peinture = un risque **choisi** (le piège est subi) qui fait le plus beau moment du GIF (trésor doré ×3). Écartés pour le prototype : collection, réassemblage, étagère (exigent un nouveau lieu) ; ouvreur automatique (c'est la table de la machine, minute 15) ; poupées maudites (deuxième risque, état temporaire de plus) ; géante et prestige (fin de partie).

## 2. Boutique

### 2.1 Ce qu'on voit
- Colonne en haut à gauche, **sous le compteur** : les **3 prochains articles non achetés**, dans l'ordre de la liste. Un article acheté disparaît, la liste remonte.
- Carte d'article (≥ 260 × 56 px) : touche « [1] » / « [2] » / « [3] », **nom** (≥ 16 px), **effet en une ligne** (≥ 13 px, aucun achat à l'aveugle), **prix** (≥ 16 px).
  - achetable : contour plein **et** texte « Acheter 450 » ;
  - trop cher : contour fin **et** texte « encore 120 » (ce qui manque) ; jamais seulement grisé par la couleur.
- Achat : clic ou touche 1 / 2 / 3 (nouvelles actions `buy1..3` dans `src/data/controls.ts` [RÉGLAGE] + [CODE] input). Possible **à tout moment**, même pendant une animation (l'achat ne touche pas au socle). Le prix est retiré, l'effet s'applique au tick suivant. Retour : la carte s'envole vers l'outil acheté (sensation l'affinera), son d'achat (ingénieur-son).
- Achat d'une nouveauté « façon de jouer » : une **bulle d'aide unique** de 2 s près de l'outil (« [L] Loupe : regarde dedans avant de choisir »), texte dans `texts.ts`. Elle ne bloque rien.

### 2.2 Liste (ordre = ordre d'affichage = ordre du simulateur) [RÉGLAGE] `src/data/shop.ts` (nouveau)

Prix **croissants** : « le moins cher d'abord » et « l'ordre de la liste » donnent le même parcours.

| # | Article | Sorte | Effet | Prix | Minute visée (posé 0,8 s) |
|---|---|---|---|---|---|
| 1 | Loupe | façon de jouer | outil Loupe, 3 charges, +1 toutes les 8 poupées | **100** | 0:25 |
| 2 | Tapis rapide | chiffre | tapis 3,6 → **3,3 s** ; texte de la carte : « Livre plus vite (utile si tu joues vite) » (§3) | **250** | 1:15 |
| 3 | Loupe : recharge | chiffre | +1 charge toutes les **5** poupées | **400** | 2:30 |
| 4 | Carnet de commandes | façon de jouer | une commande de client à la fois | **450** | 3:50 |
| 5 | Loupe : grande | chiffre | 4 charges au maximum | **600** | 5:30 |
| 6 | Peinture dorée | façon de jouer | outil Peindre, 1 pot, +1 toutes les 15 poupées | **750** | 7:30 |
| 7 | Second pot | chiffre | 2 pots au maximum | **850** | 9:20 |
| 8 | Commandes dorées | façon de jouer | 1 commande sur 3 demande une poupée peinte, × 4 | **950** | 11:15 |
| 9 | Clients patients | chiffre | délai des commandes × 1,5 | **1 100** | 13:30 |
| 10 | Tapis express | chiffre | tapis 3,3 → **3,0 s** — **conditionnel** (§3.4) | **1 300** | ≈ 16 |

« Poupées » = poupées posées sur le socle depuis la file (même compteur pour toutes les recharges et les délais).

### 2.3 Revenus attendus (calcul à la main, non simulé)
Joueur `optimale+` posé (0,8 s) : base avec piège ≈ 18,4 pièces par poupée à ≈ 3,6 s ≈ **300 / min** ; + loupe ≈ 320 ; + recharge ≈ 335 ; + commandes ≈ 370 ; + peinture ≈ 440 ; + commandes dorées ≈ 470. Cumul des prix : 100 · 350 · 750 · 1 200 · 1 800 · 2 550 · 3 400 · 4 350 · 5 450, atteints aux minutes du tableau (± 15 s).
Joueur lent (1,5 s) : revenu supposé ≈ 0,8 × le posé, donc minutes × 1,25 : nouveautés à 0:31 · 4:48 · 9:23 · 14:04 ; écarts 4:17, 4:35, 4:41 ; fin 0:56. **C'est pour lui que la règle des 5 minutes est serrée** (§5).

## 3. Attente du joueur qui martèle (reporté de l'étape 3)

### 3.1 Le constat
Joueur-critique de l'étape 3 : en martelant (ouverture accélérée ×3), socle vide 39 % du temps. Lecture de `src/core/game.ts` (`runBelt` avance à chaque tick tant que la file n'est pas pleine) : une attente **continue** ne peut pas dépasser un intervalle du tapis (≈ 3,65 s alors). Les « 10,95 s » valent exactement 3 × 3,65 s : **Non vérifié** s'il s'agit d'un cumul sur 3 livraisons ou d'une autre mesure ; le testeur le précise avec la mesure P3a (§6).

### 3.2 Règle écartée : livraison immédiate si socle et file vides
Calcul à la main (non simulé), profil « pressé » (appuie pendant chaque animation) : chacun joue alors à sa propre vitesse, sans plafond.
| Stratégie (pressée) | s / poupée (≈) | pièces / poupée (avec piège) | pièces / s | rapport à l'optimale |
|---|---|---|---|---|
| marteleur (`ouvrir`, lecture 0,25 s) | 2,2 | 13,3 | 6,0 | 0,95 |
| `belles` | 2,05 | 16,3 | 7,95 | **1,26** |
| `optimale` | 2,9 | 18,4 | 6,3 | 1 |
Ne pas lire deviendrait **plus rentable par minute** que lire (critères 1 et 6a de la boucle). Même défaut pour « tapis ×2 quand le socle est vide » (`belles` ≈ 1,02 × optimale). Une attente de ≤ 3,6 s avec la poupée suivante visible est **le frein voulu** de la vente et de l'ouverture sans lecture ; ce qu'il faut éviter, c'est que le joueur **qui lit** attende.

### 3.3 Règle retenue : tapis rapide acheté, plancher calculé
- **Tapis rapide** (article 2, 250, minute ≈ 1:15) : `DELIVERY.intervalSeconds` 3,6 → **3,3 s** [RÉGLAGE] ; l'article change la valeur dans l'état de partie [CODE] (l'intervalle devient une valeur de l'état, lue par `runBelt` et par `approachingDoll`).
- Effet attendu (calcul à la main) : le joueur qui lit et presse (≈ 2,9 s par poupée) passe de ≈ 19 % à ≈ 12 % de socle vide ; le marteleur de 39 % à ≈ 32 % ; le joueur posé ne voit que la file plus souvent pleine (aucune perte).
- Ce qu'on voit : le tapis et la poupée en approche vont plus vite, la barre « prochaine livraison » se remplit plus vite.
- **Aucune livraison immédiate**, aucune accélération quand le socle est vide.

### 3.4 Tapis express (article 10) : conditionnel
3,3 → 3,0 s, **seulement si** le critère P5 (lire sert sur 15 min) passe à 3,0 s pour les profils posé **et** pressé. Sinon l'article est retiré de la liste (noté dans docs/decisions.md). Raison : à 3,0 s, un joueur posé qui joue `belles` rattrape l'optimale par minute (≈ 1,09, calcul à la main), sauf si les outils creusent assez l'écart.

## 4. État de partie ajouté [CODE] (sérialisable, règle d'or 9)
`purchased` (ensemble d'identifiants), `beltInterval` (ticks), outils (§ fiches loupe et peinture : charges, compteur de recharge), commande en cours (fiche commandes), drapeau `painted` de la chaîne en cours (fiche peinture), `seenTrap` (bulle unique du 1er piège). Aucune sauvegarde sur disque à cette étape ; tout reste sérialisable.

## 5. Règle des 5 minutes (vérifiée sur les 15 minutes)

| Intervalle | Posé (0,8 s) | Lent (1,5 s, × 1,25) |
|---|---|---|
| 0 → loupe | 0:25 | 0:31 |
| loupe → commandes | 3:25 | 4:17 |
| commandes → peinture | 3:40 | 4:35 |
| peinture → commandes dorées | 3:45 | 4:41 |
| commandes dorées → 15:00 | 3:45 | 0:56 |
Le piège (vu vers 0:45) n'est pas compté : il n'est pas acheté. Achats « chiffre » intercalés : un achat possible au moins toutes les ≈ 2 min (posé), ≈ 2 min 45 (lent).

## 6. Simulateur : ce qu'il doit savoir faire [CODE] `src/sim/`

### 6.1 Profils de joueur (s'appliquent à toute stratégie)
| Profil | Décision | Écourte | Remarque |
|---|---|---|---|
| `pose` | 0,8 s après l'étiquette | jamais | profil actuel |
| `lent` | 1,5 s | jamais | joueur qui découvre (référence de P2) |
| `presse` | 0,8 s | **oui** : appuie 1 tick après le début de chaque phase qu'on peut écourter (vente, ouverture hors lecture), par le même `act` | joueur qui lit et martèle « » plus vite » |
| `marteleur` | (R1) appuie sur Ouvrir toutes les 0,15 s, quelle que soit la phase | par ses appuis | stratégie forcée `ouvrir` ; profil de M1 (§R1.2) |
| `reflechie` (R1) | tirée par poupée, uniforme 0,8 à 1,5 s | jamais | profil de M1 (§R1.2) |
Utiliser la loupe ou peindre ajoute **0,4 s** au temps de décision de cette poupée (le joueur lit le résultat).

### 6.2 Stratégies avec outils
- `optimale+` : décisions de la table optimale (avec piège) ; politiques d'outil des fiches loupe (§ politique), peinture, commandes ; achats §6.3.
- `belles+` : `note≥4` pour vendre/ouvrir, **mêmes** politiques d'outil et d'achat. Sert à P5.
- `optimale` sans outils et sans achats (boucle de base) : critères 1 à 7 inchangés, avec le piège.
- Variantes de mesure : `optimale+` sans un outil donné (pour P6).

### 6.3 Mode progression (nouveau)
- 15 min de jeu (18 000 ticks), **20 graines** (graine de base + 0..19), pour chaque profil `pose`, `lent`, `presse` (+ `marteleur` sans achats autres que la boutique dans l'ordre).
- Acheteur : achète le **premier article achetable parmi les 3 visibles**, dès qu'il l'est (même pendant une animation).
- Sortie par profil (médiane et pire graine) : minute de chaque achat ; minute du 1er piège vu ; pièces gagnées à 3, 6, 9, 12, 15 min ; pièces/min par tranche de 3 min ; part du temps socle vide ; plus longue attente continue socle vide (s) ; plus long écart entre deux achats ; charges de loupe et pots utilisés / gâchés (temps passé plein) ; commandes remplies / expirées ; gain moyen par pot de peinture.
- Option de mesure (drapeau `DELIVERY.instantWhenEmpty`, défaut `false`, [RÉGLAGE] + ≈ 5 lignes dans `runBelt`) : pour **prouver** au simulateur le calcul du §3.2 ; jamais activé en jeu.

### 6.4 Critères (numérotés ; ceux de la boucle de base restent, avec le piège)
- **P0 Boucle de base** : critères 1 à 7 de boucle-de-base.md §6.4 passent avec le piège (fiche piège §5).
- **P1 Premier achat** : < **60 s** pour la **pire** des 20 graines, profils `pose` et `lent` ; médiane `pose` ≤ **35 s**.
- **P2 Nouveautés** : instants 0, achat Loupe, achat Carnet, achat Peinture, achat Commandes dorées, 15:00 : chaque écart ≤ **5:00**, profils `pose` **et** `lent`, **pire graine**.
- **P3 Attente sans choix** : (a) plus longue attente continue socle vide ≤ **intervalle du tapis + 0,6 s**, tous profils (≪ 2 min) ; (b) plus long écart entre deux achats ≤ **2:30** (`pose`, médiane) et ≤ **3:30** (`lent`, pire graine).
- **P4 Attente du joueur pressé** : après Tapis rapide, socle vide ≤ **15 %** (`presse` + `optimale+`) ; ≤ **35 %** (`marteleur`, contre 39 % mesuré à l'étape 3).
- **M1 Marteler ne paie pas** (R1, 2026-11-08, priorité absolue) : `reflechie` ≥ **1,5** × `marteler` en pièces gagnées sur 15 min (M1a) et dans chacune des minutes 1 à 5 (M1b) ; `lent` ≥ 1,25 × `marteler` (M1c). Détail : §R1.3. **M2** (chaque indice rapporte) : §R1.3.
- **P5 Lire sert sur 15 min** : pièces gagnées à 15:00, `optimale+` ≥ **1,05** (R1 ; avant 1,08) × `belles+`, profils `pose` et `presse` (médiane).
- **P6 Chaque outil rapporte** (`optimale+` posé, pièces gagnées de la minute d'achat à 15:00, contre la même partie sans l'outil) : loupe ≥ **+4 %**, commandes ≥ **+8 %**, peinture ≥ **+10 %**, commandes dorées ≥ **+2 %**.
- **P7 Choix réels** (calcul statique imprimé par le simulateur) : voir chaque fiche (loupe L1, commandes C1–C2, peinture D1).
- **Pour information** (sans seuil) : `instantWhenEmpty` vrai, rapport `belles`/`optimale` par minute (profil `presse`).

### 6.5 Leviers et règles de l'équilibreur
- Prix de la boutique (garder l'ordre **croissant**) ; intervalles de recharge (loupe 4 à 10 poupées, pot 10 à 20) ; tapis rapide dans **[3,3 ; 3,6] s** = le **plus petit** qui garde P5 ; tapis express selon §3.4 ; multiplicateurs et délais des commandes dans les plages de la fiche commandes ; facteur de peinture dans [2,5 ; 3,5].
- **Ordre de priorité en cas de conflit** (R1, remplace l'ancien) : M1 > P0 (4a, 4b, 2, 5 de la boucle) > M2 > P1 > P2 > P5 > P3 > P7 > P4 > P6. Leviers et interdits pour M1 : §R1.7. Le critère sacrifié est noté dans docs/decisions.md avec sa valeur mesurée.

## 7. Avocat du diable

**Objection 1 — « La boutique, c'est une liste qu'on achète dans l'ordre sans réfléchir. »**
Réponse : vrai pour l'ordre (3 articles visibles, prix croissants : on achète le moins cher) ; c'est voulu dans un jeu de 15 minutes, comme Bills Must Be Paid. Le choix n'est pas dans la boutique mais dans **l'usage** : où dépenser la charge de loupe, où peindre, livrer ou descendre. Chaque outil a ses cas serrés mesurés (P7). Ce qui serait grave, un achat sans effet senti : le tapis rapide n'a d'effet que pour qui presse ; c'est écrit sur la carte (« utile si tu joues vite »), et il ne coûte que ≈ 50 s de revenu.

**Objection 2 — « J'ai martelé et j'attends encore un tiers du temps. »**
Réponse : celui qui ne lit pas joue `ouvrir` ; s'il n'attendait plus, ne pas lire rapporterait plus que lire (§3.2). L'attente tombe de 39 à ≈ 32 % avec le tapis rapide, et le joueur qui **lit** en pressant n'attend plus que ≈ 12 %. La question 4 de la porte plaisir (« arrivée trop lente ? ») tranchera ; repli si « trop lente » : tapis express à 3,0 s sans condition et rééquilibrage de la croissance par couche (hors étape 4).

## 8. Comment on saura que ça marche
- **Simulateur** : P0 à P7 (§6.4), sortie du mode progression pour 3 profils.
- **Testeur (1280×800)** : boutique : 3 cartes visibles, textes ≥ 12 px (nom ≥ 16, prix ≥ 16), « encore N » juste à ± 0 près du compteur, touches 1–3 actives pendant une animation ; capture en niveaux de gris : achetable et trop cher se distinguent. Partie de 3 min en profil marteleur (appui toutes les 0,25 s) : part socle vide avant et après Tapis rapide, et **plus longue attente continue** (pour lever le « Non vérifié » des 10,95 s). GIF : achat de la loupe à ≈ 25 s.
- **Question à l'humain** (porte plaisir, après 15 min) : « Savais-tu à chaque instant ce que tu voulais t'acheter ensuite ? » (réussi : oui) · « Y a-t-il eu un moment où tu attendais sans rien à décider ? Quand ? » (réussi : non, ou < 30 s).

## 9. Taille de l'étape et découpe de secours
Ordre de construction conseillé : (1) piège + table optimale ; (2) boutique + tapis rapide ; (3) loupe ; (4) profils et mode progression du simulateur ; (5) commandes ; (6) peinture ; (7) commandes dorées (données + un drapeau). Si l'étape déborde : **4a** = (1) à (4) ; **4b** = (5) à (7). P2 ne peut passer qu'à la fin de 4b (une seule nouveauté achetée en 4a).
