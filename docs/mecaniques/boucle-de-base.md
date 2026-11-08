# Fiche : boucle de base (étape 1)

Auteur : concepteur, 2026-11-07. Toutes les valeurs sont des **cibles de départ** : l'équilibreur les règle au simulateur ; tout changement est noté dans docs/decisions.md (ancienne valeur, nouvelle, raison).
Les chiffres d'espérance de cette fiche sont **calculés à la main, non simulés** : le simulateur fait foi.

## Révision 3 (2026-11-08) — lire doit payer, marteler non (fait foi sur tout le reste)

Origine : étape 5, rapport du joueur-critique et décision de l'utilisateur (docs/decisions.md, 2026-11-08) : marteler Espace (tout ouvrir sans lire) rapporte autant ou plus que bien choisir. Critère : M1 de [progression-15-min.md](progression-15-min.md) §R1. Liste complète pour le développeur : progression-15-min.md §R1.6. Tous les chiffres : **calcul à la main, non simulé**.

### R3.1 Diagnostic (valeurs avant cette révision)
- Par poupée : ouvrir à l'aveugle **13,31** ; optimale **18,44** → l'aveugle a **0,72** de l'optimale. Aux couches 1 à 3, l'optimale « ouvre tout sauf la Superbe » (10 % des poupées) : en haut, lire ne change la décision que pour 1 poupée sur 10.
- 76 % de ce que gagne l'aveugle vient du cœur (il l'atteint dans 16 % des chaînes, l'optimale dans 7,7 %) : tout ouvrir, c'est jouer le trésor à chaque fois, sans risque de perdre plus que le prix.
- Temps par poupée (tapis 3,6 s, 3,3 s après Tapis rapide) :

| Joueur | s de jeu / poupée | s réelles / poupée | limité par |
|---|---|---|---|
| marteler (appui toutes les 0,15 s, accélération × 3) | ≈ 2,0 | 3,6 (3,3) | le tapis ; socle vide ≈ 44 % |
| marteler **sans** × 3 | ≈ 3,6 | 3,6 | lui-même ≈ le tapis |
| réfléchi (lecture 0,8–1,5 s, moyenne 1,15 s) | ≈ 4,4 | 4,4 | lui-même ; file pleine, tapis arrêté ≈ 18 % |
| posé (0,8 s) | ≈ 3,6 | 3,6 | |
| lent (1,5 s) | ≈ 5,1 | 5,1 | |

- **L'accélération × 3 n'est pas la cause.** Avec ou sans elle, le marteleur joue une poupée par intervalle du tapis : × 3 ne lui donne que du socle vide. On la garde (elle sert aussi le lecteur qui presse). Ce qui rend le martelage rentable : (a) l'aveugle vaut 0,72 de l'optimale par poupée ; (b) un humain qui lit (≈ 1,15 s par décision) met ≈ 4,4 s par poupée, plus que le tapis, donc il joue ≈ 25 % de poupées en moins. Bilan avant révision : 0,72 × 4,4 / 3,3 ≈ 0,96 → marteler ≈ réfléchir.
- Condition : par poupée, réfléchie / aveugle ≥ 1,5 × 4,4 / 3,6 ≈ **1,85** (≈ 2,0 si le marteleur a le Tapis rapide).
- Mesure du navigateur (373 contre 49–99 pièces/min) : le lecteur du critique est un agent lent (≈ 3 à 5 poupées par minute) ; la 1re minute du marteleur contient la réserve de départ (3 poupées) et un trésor. Aucune règle ne fait gagner un lecteur à plusieurs secondes par décision ; la cible est l'humain à 0,8–1,5 s.

### R3.2 Règle retenue (trois changements, une phrase chacun)
- **A. « Une belle se vend cher »** : le prix suit la **rareté** de la note (rare = très cher). Le contenu ne dépend toujours que de la couche. Le lecteur vend les rares 4 et 5 points à leur prix ; l'aveugle les casse.
- **B. « Le piège reprend le prix de la poupée ouverte »** (fiche [piege.md](piege.md) §R1) : l'erreur coûte en proportion de ce qu'on a risqué, et le panneau l'écrit avant (« reprend 51 »).
- **C. « Renoncé »** (visible) : à la fin d'une ouverture qui ne donne pas de poupée (pièces, trésor, piège, vide), si ce qui sort vaut moins que le prix de la poupée ouverte, le résultat affiche en dessous « renoncé : 102 ». C'est le pendant de la bulle d'après-vente (« Dedans : … ») : après une vente on voit ce qu'on a laissé dedans, après une ouverture on voit ce qu'on a laissé en vente.
- Et dans la boutique : **Tapis rapide** passe après la Peinture dorée (il ne sert que les joueurs plus rapides que le tapis, dont le marteleur ; progression §R1.5).

**Notes (remplace §3.2)** [RÉGLAGE] `NOTES` :

| Indice | Nom | Facteur f (avant) | Poids (avant) |
|---|---|---|---|
| 1 | Abîmée | **0,3** (0,4) | **25 %** (20) |
| 2 | Ordinaire | **0,6** (0,7) | **22 %** (20) |
| 3 | Belle | 1,0 | 25 % |
| 4 | Très belle | **2,0** (1,3) | **20 %** (25) |
| 5 | Superbe | **4,0** (2,0) | **8 %** (10) |

Moyenne des facteurs 0,995 → 1,177. Lecture simple : la Très belle prend l'ancien prix de la Superbe, la Superbe double, et elle devient plus rare.

**Prix (remplace §3.3)** : `arrondi(base(d) × f)`, base inchangée (10 × 1,6^(d−1)).

| Couche | Abîmée | Ordinaire | Belle | Très belle | Superbe |
|---|---|---|---|---|---|
| 1 | 3 | 6 | 10 | 20 | 40 |
| 2 | 5 | 10 | 16 | 32 | 64 |
| 3 | 8 | 15 | 26 | 51 | 102 |
| 4 | 12 | 25 | 41 | 82 | 164 |
| 5 (cœur) | 20 | 39 | 66 | 131 | 262 |

La Superbe du cœur (262) vaut le plus gros trésor : c'est le gros lot **de celui qui lit**.

**Valeur d'ouverture et décisions optimales** (contenus inchangés, piège selon §R3.2 B) :

| Couche | Ouvrir (pièces) | Vend | Ouvre | Cas serré |
|---|---|---|---|---|
| 1 | 25,7 | Superbe (40) | les 4 autres | — |
| 2 | 35,3 − 0,06 × prix : 35,0 / 34,7 / 34,3 / 33,4 / 31,5 | Superbe (64) | Abîmée à Très belle | **Très belle 32 contre 33,4 (+4,3 %)** |
| 3 | 47,2 − 0,08 × prix : 46,5 / 46,0 / 45,1 / 43,1 / 39,0 | Très belle (51), Superbe | Abîmée, Ordinaire, Belle | Très belle (−15,5 %) |
| 4 | 59,3 | Très belle (82), Superbe (164) | Abîmée, Ordinaire, Belle | — |
| 5 | 57,8 | Belle (66), Très belle, Superbe | Abîmée, Ordinaire | **Belle 66 contre 57,8 (−12,4 %)** |

- La valeur d'ouverture des couches 2 et 3 dépend maintenant de la note (l'amende du piège = le prix) : [CODE] `optimalTable` (progression §R1.6).
- Notes qui changent de décision selon la couche : **Très belle** (ouverte en 1–2, vendue en 3–5) et **Belle** (ouverte en 1–4, vendue au cœur).
- Atteinte (optimale) : c2 59,8 % · c3 35,8 % · **c4 16,0 %** · **cœur 7,1 %**. Trésor : 0,74 % des poupées, **un toutes les ≈ 8,1 min** (posé), ≈ 10 min (réfléchi).
- Temps par poupée de l'optimale : 2,19 décisions par chaîne (comme avant) → 3,6 s (posé), 4,4 s (réfléchi), 5,1 s (lent).

### R3.3 Ce que chaque indice rapporte (pièces par poupée, 10 000 poupées, sans outils)

| Stratégie | Ce qu'elle lit | Avant | **Après** | × aveugle (après) |
|---|---|---|---|---|
| `ouvrir` (aveugle, marteler) | rien | 13,31 | **12,45** | 1 |
| `vendre` | rien | 9,95 | 11,77 | 0,95 |
| `arret-5` (meilleure fixe) | la couche | ≈ 15,4 | 15,61 | **1,25** |
| `note≥5` | la note | ≈ 18,0 | 23,40 | 1,88 |
| `belles` (meilleure note seule) | la note | ≈ 16,3 | 24,85 | **2,00** |
| `optimale` | note + couche + panneau | 18,44 | **26,84** | **2,16** |
| + loupe | contenu immédiat | — | + 10 à 15 par charge bien placée (fiche loupe §R1) | |

### R3.4 Critères de §6.4 modifiés
- **3** : ≥ **2** cases à moins de **13 %** (avant : ≥ 3 à moins de 10 %). Attendu : c2 Très belle (4,3 %), cœur Belle (12,4 %). Raison : des prix écartés font des décisions plus nettes ; l'hésitation vient aussi des outils (loupe, commandes, peinture).
- **5** : `ouvrir` ≥ **1,0** × `vendre` (avant 1,2). Attendu 1,06. Raison : on veut maintenant que l'aveugle perde nettement contre la lecture ; il doit seulement ne pas perdre contre « tout vendre » (la curiosité n'est pas une faute).
- **6a** : `belles` ≤ **0,95** × optimale par poupée (avant 0,90) ; **par minute : pour information** (avant ≤ 0,95). Attendu 0,93 par poupée. 6a et 6b se confondent (`belles` est la meilleure « note seule »).
- Inchangés : 1 (attendu 0,58), 2, 4a (attendu 16 %), 4b (7,1 %), 4c (8,1 min), 6b (≤ 0,95, attendu 0,93), 6c (2 notes), 7.
- **Ordre de priorité (remplace §R2.4)** : M1 (progression) > 4a > 4b > 2 > 5 > 1 > 4c > 6c > 6a > 7 > 3 > 6b. Jamais 4b sous 5 % pour sauver M1 (le suspense du cœur reste).

### R3.5 Avocat du diable
**Objection 1 — « Le réflexe a juste changé : je vends les 4 et 5 points, j'ouvre le reste. »**
Réponse : oui, c'est la meilleure règle simple (0,93 de l'optimale), mais elle **oblige à lire chaque poupée** : sans lire, on tombe à 0,46. La couche décide encore la Très belle (ouverte en haut, vendue dès la couche 3, et serrée à la couche 2) et la Belle du cœur ; le piège coûte le prix de la poupée, donc la note change le risque aux couches 2 et 3 ; les meilleures charges de loupe sont sur les Belles et Très belles des couches 2 à 4. Ce qu'on accepte : la note pèse plus que la couche. C'est la condition pour que lire paie (M1 passe avant 6a, décision de l'utilisateur). Tension connue : à 1,15 s par décision, `belles` va plus vite (3,6 s par poupée contre 4,4) et gagnerait ≈ 1,13 × l'optimale **par minute** : descendre coûte du temps. C'est transmis au problème 3 (arrivée), voir progression §R1.8.

**Objection 2 — « Le marteleur voit un trésor toutes les 2 minutes, moi toutes les 8 : il s'amuse plus. »**
Réponse : son compteur monte deux fois moins vite, et « renoncé : 262 » s'affiche quand il casse une Superbe du cœur pour un vide. Celui qui lit a son propre gros lot, visible dans un GIF : « Superbe · le cœur · Vendre 262 ». Le trésor reste au cœur, avec la même probabilité et la même plage.

### R3.6 Comment on saura que ça marche
- **Vitest** : table des prix ci-dessus exacte ; poids des notes à ± 1 point sur 100 000 tirages ; table optimale : décisions du tableau R3.2 ; valeurs par poupée `ouvrir` 12,45 et `optimale` 26,84 à ± 0,05 (récurrence exacte) ; « renoncé » (progression §R1.6).
- **Simulateur** : critères 1 à 7 avec les seuils de §R3.4 ; M1 et M2 (progression §R1.3).
- **Testeur** : captures « renoncé : N » (≥ 14 px, lisible en niveaux de gris) et « Vendre 262 » d'une Superbe du cœur ; GIF de 3 s : une Superbe de couche 3 (●●●●●, « Vendre 102 ») ouverte, piège « −102 », « renoncé : 102 ».
- **Question à l'humain** (après 5 min) : « Joue 1 minute en ouvrant tout sans lire. Qu'as-tu remarqué ? » Réussi s'il dit qu'il gagne moins, ou qu'il a cassé des belles poupées. Et : « Quand une Superbe arrive, que fais-tu ? » Réussi s'il la vend en citant son prix, ou s'il hésite au cœur.

## Valeurs finales après réglage (2026-11-07) — font foi sur les chiffres ci-dessous (sauf notes, prix, piège et critères 3, 5, 6a : §R3)

Réglées par l'equilibreur au simulateur et par le chef de projet (docs/decisions.md) ; la source exacte reste `src/data/`.
- Tapis : **3,6 s** (3,65 s avant l'étape 3 ; repassé à 3,6 s quand le vide a été raccourci à 0,4 s de maintien : 7/7 critères, socle vide 4,6 %, 8,5 min par trésor).
- Cœur : trésor **22 %**, de **2,4 à 4,0 × base(5)** (157 à 262 pièces) ; pièces 30 % ; vide **48 %**. P × moyenne du trésor inchangé (≈ 46), donc la politique optimale est la même.
- Plongée de la caméra : **× 0,82** par couche (repli de §R2 : cœur à 125 px avec 0,85).
- **Étape 4** : contenu **piège** aux couches 2 (6 %) et 3 (8 %), pris sur le vide (§3.4 à lire avec [piege.md](piege.md) ; amende = prix de la poupée ouverte depuis le 2026-11-08, piège §R1) ; améliorations et boucle des 15 minutes : [progression-15-min.md](progression-15-min.md).

## Révision 2 (2026-11-07) — pour le développeur

Origine : 2e passage du joueur-critique (150 s, graine 289), fin de docs/journal/etape-01.md. Là où le corps de la fiche contredit cette révision, **la Révision 2 fait foi** (les lignes principales du corps sont déjà corrigées et marquées « R2 »). Calculs **à la main, non simulés**.

| # | Changement | Avant → après | Nature |
|---|---|---|---|
| S1 | **Appui retenu** pendant la fenêtre de lecture (§R2.1) | appui ignoré → retenu (1 action), exécuté au début du choix | [CODE] core (`act`, 2 champs d'état), ui (état « retenu »), tests · [RÉGLAGE] `minReadSeconds` 0,25 dans `feel.ts` |
| S2 | **Appui qui écourte** hors fenêtre de lecture (§R2.1) | appui ignoré → reste de la phase joué × 3 | [CODE] core (vitesse de phase), render (lit la même progression), ui (« » plus vite ») · [RÉGLAGE] `rushRate` 3 |
| S3 | Simulateur : le temps de décision part de **l'apparition de l'étiquette**, l'action passe par le même tampon | décision comptée depuis le début du choix → depuis le début de la fenêtre de lecture | [CODE] `src/sim/run.ts` |
| S4 | Tapis | 4,5 s → **3,6 s** (plage permise à l'équilibreur : 3,2 à 4,2 s) | [RÉGLAGE] `DELIVERY.intervalSeconds` |
| S5 | Rétrécissement par couche | × 0,8 → **× 0,85** | [RÉGLAGE] `DOLL_HEIGHT.shrink` |
| S6 | **Plongée de la caméra** vers la poupée posée, à chaque couche (§R2.2) | caméra fixe → avance de × 0,85 par couche | [CODE] render (caméra), ui (indicateur de file ancré à l'écran) · [RÉGLAGE] `CAMERA_DIVE` dans `graphics.ts` |
| S7 | Trésor : plus fréquent, même espérance | 10 %, 5 à 9 × base(5) = 328–590 → **18 %, 2,9 à 4,9 × base(5) = 190–321** ; vide du cœur 60 → **52 %** | [RÉGLAGE] `CONTENT_ODDS[4]`, `TREASURE_RANGE` |
| S8 | Critère 4c | ≥ 25 trésors / 10 000 → **≤ 10 min de jeu par trésor** (optimale) | [CODE] sim (minutes par trésor, imprimées pour chaque stratégie) · [RÉGLAGE] `SIM_CRITERIA` |
| S9 | Compteur : abréviation | « K » dès 1 000 → nombre entier jusqu'à 999 999, groupé par 3 (« 12 345 »), suffixes dès **1 000 000** | [CODE] `src/core/numbers.ts` (`SUFFIX_THRESHOLD`, séparateur de groupes = espace insécable U+00A0 déjà défini), `tests/numbers.test.ts` |

### R2.1 Appuis pendant les animations (S1, S2, S3)

**Fenêtre de lecture** = moment où la poupée sur laquelle on va décider est **déjà affichée avec son étiquette** :
- phase `arriving` en entier (l'étiquette apparaît au début de l'arrivée, inchangé) ;
- phase `opening` d'une poupée qui contient une poupée : **du début de la révélation** (0,4 s) jusqu'à la fin. L'étiquette et le panneau de la poupée intérieure apparaissent **au début de la révélation** (avant : à la fin).

**Règles de `act` (core)** — deux nouveaux champs d'état sérialisables : `readTick` (tick d'apparition de la poupée lisible) et `pending` (`'sell' | 'open' | null`).
1. **Délai de lecture minimal** : tout appui arrivé moins de **0,25 s** après `readTick` est ignoré (protège du double appui : on ne décide jamais sur une poupée vue moins de 0,25 s).
2. **Dans la fenêtre de lecture** (après 0,25 s) : l'appui est **retenu** (`pending`). Un nouvel appui **remplace** le précédent (on peut se corriger). Au tick où le choix commence, `pending` est exécuté **dans le même tick**, puis remis à `null`.
3. **Pendant le choix** : comme aujourd'hui (exécution immédiate), sous réserve de la règle 1.
4. **Hors fenêtre** (tremblement et séparation de l'ouverture, vente, vol des pièces, vide gardé) : l'appui **écourte** la phase en cours : le reste se joue **3 fois plus vite** (`elapsed` avance de 3 par tick ; la durée totale ne change pas, donc le rendu garde sa progression). Une fois par phase ; les appuis suivants n'ont aucun effet. **Rien n'est retenu.** Si la phase écourtée débouche sur une fenêtre de lecture (ouverture → poupée intérieure), la vitesse × 3 continue jusqu'à la fin de la phase ; la règle 1 s'applique.
5. **Jamais écourté** : la queue du trésor (1,4 s, environ toutes les 9 min : c'est la récompense) et la livraison (fenêtre de lecture). Au début de la queue du trésor, la vitesse revient à × 1.
6. Socle vide : aucun effet (inchangé).
7. Le tapis n'est jamais accéléré.

**Boutons** (texte ≥ 18 px, sous-titre ≥ 12 px) :
- fenêtre de lecture et choix : boutons normaux, avec le prix **de la poupée lisible** (« Vendre 21 ») ; appui retenu : le bouton reste enfoncé (contour épais **et** sous-titre « retenu »), l'autre reste cliquable ;
- phases qu'on peut écourter : les deux boutons affichent « » » avec le sous-titre « plus vite » (actifs, non grisés) ;
- grisés **et** « … » seulement pendant la queue du trésor et le socle vide.

**Durées obtenues (calcul à la main)** : Ouvrir → choix suivant = 1,0 s sans écourter (inchangé), mais la décision se prend pendant la révélation ; avec un appui pendant le tremblement (à 0,05 s) : révélation à 0,23 s, choix à 0,37 s, décision possible dès 0,48 s. Entre deux décisions d'une chaîne, le joueur qui lit en 0,8 s passe de ≈ 1,85 s à ≈ 1,4 s sans écourter, ≈ 1,05 s en écourtant. Part du temps en « … » (jeu optimal, 0,8 s par décision) : ≈ 55 % → **≤ 10 %** (socle vide ≈ 3 % + queues de trésor < 1 %).

**Simulateur (S3)** : le joueur simulé commence à lire à `readTick` et appelle `act` à `readTick + 0,8 s` ; si c'est encore la fenêtre de lecture, l'action est retenue par le core, exactement comme en jeu. Le joueur simulé n'écourte jamais (prudent : écourter aide surtout les longues chaînes, donc l'optimale). Les couches atteintes se comptent à `readTick`.

**Effet sur les critères (calcul à la main, non simulé)** — gain de temps par poupée ≈ 0,6 s (arrivée) + 0,4 s × (décisions sur une poupée intérieure) :
| Stratégie | s / poupée avant | après (≈) |
|---|---|---|
| optimale (2,19 décisions) | ≈ 4,7 | ≈ 3,7 |
| belles (1,70) | ≈ 3,6 | ≈ 2,7 |
| vendre | ≈ 1,8 | ≈ 1,2 |
- **Critère 7 bouge** : avec le tapis à 4,5 s, l'optimale irait plus vite que le tapis et attendrait ≈ 18 % du temps (échec). D'où S4 : tapis à **3,6 s** ≈ vitesse de l'optimale. **À risque** (marge mince) : réglage par l'équilibreur, règle ci-dessous.
- **Critère 1 par minute** : ne se dégrade pas. Les stratégies rapides sont limitées par le tapis (vendre ≈ 0,51 × optimale par minute) ; `arret-5` descend plus que l'optimale, donc plus lente par poupée : rapport par minute ≤ rapport par poupée (0,79).
- **Critère 6a par minute** : `belles` limitée par le tapis (3,6 s), optimale ≈ 3,7 s : ≈ 0,91 (seuil 0,95). Surveillé, pas à risque.
- **Par poupée** : rien ne bouge (le temps ne change pas les gains).
- **Règle pour l'équilibreur** : prendre le **plus grand** intervalle du tapis, dans [3,2 ; 4,2] s, pour lequel le critère 7 passe (le vendeur rapide doit continuer d'attendre un peu) ; vérifier 6a par minute.

### R2.2 Plongée de la caméra (S5, S6)

- Calcul à la main (non vérifié, à mesurer) : à 1280×800, caméra actuelle (champ 40°, distance ≈ 11,7 à la poupée), la couche 1 fait ≈ 150 px de haut et le cœur ≈ 60 px (conforme à la mesure du joueur-critique) ; pastilles du cœur ≈ 4 px.
- **Couche d de la poupée posée** : `C(d) = (0 ; hauteur du dessus du socle + h(d)/2 ; 0)` (centre de la poupée), `k = CAMERA_DIVE.perLayer = 0,85` :
  - position caméra = `C(d) + (CAMERA.position − C(d)) × k^(d−1)` ;
  - point visé = `CAMERA.target + (C(d) − CAMERA.target) × (1 − k^(d−1))`.
  - À la couche 1 : cadrage actuel, inchangé (tapis et file entiers visibles).
- Avec `k` = rétrécissement (0,85), **la poupée posée garde ≈ 150 px à toutes les couches** ; ce sont le socle et la file qui grandissent : on voit qu'on plonge. Pastilles (rayon 0,035 × hauteur, inchangé) ≈ 10 px de diamètre.
- **Quelle couche suit la caméra** : celle de la poupée lisible ou posée ; dès le début de la révélation d'une poupée intérieure, la caméra avance (0,4 s, en même temps que la petite poupée sort) ; pendant vente, pièces, vide et trésor, elle reste à sa couche (le trésor se voit de près) ; à la livraison suivante (ou socle vide), elle revient à la couche 1 en 0,6 s. Courbe : accélération puis ralentissement (`easeInOut`). Translation seulement, aucune rotation. Valeurs dans `CAMERA_DIVE` : `perLayer` 0,85, `inSeconds` 0,4, `outSeconds` 0,6. Une phase écourtée (S2) écourte aussi le mouvement de caméra qui l'accompagne.
- Au cœur, seule la 1re place de la file reste (à moitié au moins) dans le cadre. L'indicateur « File n/3 » / « File pleine : tapis arrêté » et la barre de livraison sont **ancrés à l'écran** (en bas à gauche), visibles à toutes les couches. Le compte à rebours du socle vide n'est pas concerné (couche 1).
- Le vol des pièces vise le compteur à chaque image (déjà recalculé par projection dans `board.ts`), donc il suit la caméra. Non vérifié : que l'étiquette HTML suive la poupée quand la caméra bouge ; le testeur le vérifie par capture.
- Pourquoi pas seulement × 0,9 : le cœur ferait ≈ 95 px, pastilles ≈ 6,5 px, sous la cible. Pourquoi pas une taille minimale en pixels des pastilles : sur une poupée de 60 px, des pastilles fixes couvriraient le ventre ; c'est la poupée qu'il faut agrandir.

### R2.3 Trésor (S7, S8)

- Cible : en jeu optimal, **un trésor au plus toutes les 10 min**. Mesuré : 37 trésors / 10 000 poupées à ≈ 4,7 s par poupée = un toutes les ≈ 21 min.
- Choix : **même espérance au cœur, trésor plus fréquent et plus petit**. `P × moyenne` : avant 0,10 × 459 = 45,9 ; après 0,18 × 255,5 = 46,0. La valeur d'ouverture du cœur ne bouge pas (0,18 × 255,5 + 0,30 × 39 = 57,7), donc **aucun seuil de la table optimale ne bouge** : critères 1, 2, 3, 5, 6 inchangés par poupée.
- Trésors attendus (optimale) : 37 × 1,8 ≈ 67 / 10 000 poupées ; à ≈ 3,7 s par poupée (S3, S4) : **un toutes les ≈ 9 min**. `ouvrir` : ≈ 310 (un toutes les ≈ 1,5 min, pour 0,76 × l'optimale).
- Gros lot encore visible : 190–321 = 3,5 à 6 fois le maximum des pièces du cœur (52), ≈ 25 ventes d'une Belle de couche 1, ≈ 13 poupées moyennes en jeu optimal (19,5 pièces).
- **Écarté : trésor plus probable dans les poupées laides.** Cela casserait la règle qui rend le choix lisible (la note fixe le prix, jamais le contenu) et rendrait le cœur évident (laide → ouvrir, belle → vendre), donc moins de tension, sans réduire l'écart avec `ouvrir` (qui ouvre aussi les laides).
- **Critères à risque** : 4c (≤ 10 min, attendu ≈ 9 : marge mince ; il dépend aussi du temps par poupée, donc de S3) ; 7 (via S4). Aucun autre.
- **Leviers de l'équilibreur** : `P` du trésor dans [0,15 ; 0,22] en gardant `P × moyenne` dans [44 ; 48] (sinon le seuil du cœur bouge : au-delà de ≈ 62, la Belle du cœur passe à « ouvrir » et le critère 6c tombe à 1 note) ; le vide du cœur absorbe la différence (pièces 30 % inchangées).

### R2.4 Ordre de priorité (mis à jour)
4a > 4b > 5 > 1 > 4c > 6a > 7 > 2 > 6c > 6b > 3. Le critère sacrifié est noté dans docs/decisions.md avec sa valeur mesurée.

### R2.5 Avocat du diable

**Objection 1 — « Avec l'appui retenu, je martèle Espace et j'ouvre des poupées sans les avoir vues. »**
Réponse : un appui pendant le tremblement ou la séparation **n'est jamais retenu**, il accélère seulement ; et tout appui moins de 0,25 s après l'apparition de la poupée est ignoré. Un double appui ne peut donc pas décider pour la poupée intérieure. Celui qui martèle exprès choisit de ne pas lire ; le jeu le lui permet, comme Balatro permet d'accélérer. Le bouton « retenu » montre ce qui va se passer, et on peut changer d'avis jusqu'au début du choix.

**Objection 2 — « La caméra qui avance et recule à chaque poupée donne le tournis, et je perds la file de vue. »**
Réponse : translation seule sur un même axe, 0,4 s à l'aller, 0,6 s au retour, pendant des moments où l'œil suit déjà un mouvement (sortie de la petite poupée, livraison). La file reste lisible par l'indicateur ancré à l'écran. Si le test humain dit « tournis », repli : `perLayer` 0,9 (cœur ≈ 115 px) et option « réduire les mouvements » à l'étape des options. Gain : la descente devient une **échelle** visible dans un GIF (le socle grandit à chaque couche).

**Objection 3 — « Le trésor à 250, c'est moins excitant qu'à 500. »**
Réponse : il reste ≈ 13 poupées moyennes d'un coup, avec 40 pièces et « TRÉSOR » à 32 px ; le voir toutes les 9 min au lieu de 21 compte plus pour une session de 15 min. Repli si le test humain dit « pas assez gros » : `P` 0,15 et plage 3,7 à 5,6 × base(5) (même espérance, un toutes les ≈ 11 min).

### R2.6 Comment on saura que ça marche (en plus du §10)

**Tests Vitest (core)** : appui à 0,1 s de `readTick` sans effet ; appui pendant la révélation retenu puis exécuté au 1er tick du choix ; second appui qui remplace le premier ; appui pendant le tremblement → choix atteint en `shake/split/reveal` restants ÷ 3 (à 1 tick près) et rien d'exécuté ; second appui pendant une phase écourtée sans effet ; queue du trésor jamais écourtée ; `formatNum(999 999)` = « 999 999 » (espaces U+00A0), `formatNum(1 000 000)` commence par « 1 » et finit par « M », `formatNum(1 234)` = « 1 234 ».
**Simulateur** : 7 critères avec 4c nouveau ; s / poupée et minutes par trésor imprimés par stratégie.
**Testeur (1280×800)** :
1. Partie de 80 s, appui envoyé 0,8 s après chaque apparition d'étiquette : part du temps avec boutons « … » **≤ 10 %** ; **0 appui perdu** hors « … » et hors délai de 0,25 s.
2. Ouvrir puis appui à +0,05 s : choix sur la poupée intérieure atteint en **≤ 0,45 s**.
3. Graine de démonstration, captures à chaque couche 1 à 5 : hauteur à l'écran de la poupée posée **≥ 140 px** à chaque couche ; diamètre des pastilles **≥ 8 px** ; au cœur, 1re place de la file visible à moitié au moins et « File n/3 » visible ; étiquette au-dessus de la poupée à chaque couche. Si le cœur fait < 140 px : `perLayer` 0,82 ; si la file sort du cadre : 0,87.
4. Compteur après 1 000 pièces : nombre entier, pas de « K ».
5. GIF de 5 s : descente jusqu'au cœur avec plongée et trésor.

**Questions à l'humain** (après 3 minutes) : « As-tu eu l'impression d'attendre le jeu pendant une descente ? » (réussi : non) · « As-tu ouvert une poupée sans l'avoir regardée ? » (réussi : non) · « La plongée vers le cœur t'a-t-elle gêné ? » (réussi : non ou « on s'habitue »).

**Règle des 5 minutes** : inchangée (aucune amélioration à l'étape 1). Contrainte transmise à l'étape 4 : une amélioration « tapis plus rapide » ou « 2e socle » devient naturelle, puisque le joueur qui écourte rattrape le tapis.

## Révision 1 (2026-11-07) — pour le développeur

Origine : rapport du joueur-critique sur l'étape 1 implémentée. Mesures avant révision (simulateur, 10 000 poupées, pièces par poupée) : vendre 10,22 · ouvrir 9,02 · arret-2 11,67 · arret-3 11,89 · arret-4 11,55 · arret-6 9,22 · belles 14,28 · optimale 14,69. Socle vide : 18,5 % du temps en optimale, 29 % en belles, 61 % en vendre ; en jeu, 34 % de 80 s devant « En attente d'une poupée ». Couche 4 atteinte par 6,4 % des poupées en optimale, couche 6 par 0,4 %.

Légende : **[RÉGLAGE]** = valeur dans `src/data/` seulement (l'équilibreur peut la changer) ; **[CODE]** = le développeur doit écrire ou modifier du code (et ses tests).

| # | Changement | Avant → après | Nature |
|---|---|---|---|
| R1 | Nombre de couches | 6 → **5** (le cœur = couche 5) | [RÉGLAGE] `MAX_LAYER` · [CODE] `src/sim/criteria.ts` écrit `arret-6` en dur (ligne `FIXED_NAMES`) : dériver la liste de `MAX_LAYER` ; tests du §10 à mettre à jour |
| R2 | Croissance de la valeur par couche | × 1,5 → **× 1,6** | [RÉGLAGE] `DOLL_VALUE.growth` |
| R3 | Notes : facteurs de prix | 0,5 / 0,75 / 1 / 1,25 / 1,5 → **0,4 / 0,7 / 1,0 / 1,3 / 2,0** | [RÉGLAGE] `NOTES[].factor` |
| R3b | Notes : tirage | uniforme 20 % → **pondéré 20 / 20 / 25 / 25 / 10 %** (Superbe rare) | [RÉGLAGE] nouveau champ `NOTES[].weight` · [CODE] `drawNote` pondéré ; `optimalTable` : moyenne **pondérée** de W(d+1, ·) |
| R4 | Probabilités de contenu | table §3.4 entièrement nouvelle | [RÉGLAGE] `CONTENT_ODDS` |
| R5 | **Trésor du cœur** : nouveau contenu, couche 5 seulement | ancien « trésor » = pièces 1,4–2,8 × base(6) → **trésor 10 %, 5 à 9 × base(5) = 328 à 590** ; les pièces du cœur reprennent la plage normale | [CODE] contenu `treasure` dans core (tirage, gain, durée d'ouverture), sim (valeur d'ouverture, comptage), render/ui (révélation, panneau) · [RÉGLAGE] `CONTENT_ODDS[].treasure`, `TREASURE_RANGE`, suppression de `COINS_RANGE.core` |
| R6 | Tapis | 4,5 s **inchangé** (plage permise à l'équilibreur : 4,0 à 5,0 s) | [RÉGLAGE] `DELIVERY.intervalSeconds` |
| R7 | **Poupée en approche** visible sur le tapis, avec ses points de note, + compte à rebours ; fin du texte « En attente d'une poupée » | — | [CODE] render, ui ; core : lecture pure de la poupée en approche (§3.7) |
| R8 | **Après une vente**, bulle « Dedans : … » pendant 1,2 s (ce qu'il y avait juste dedans) | — | [CODE] render, ui · [RÉGLAGE] durée dans `feel.ts` |
| R9 | Étiquette et panneau : jamais affichés pour une poupée vendue ou détruite | — | [CODE] ui (§5.2) |
| R10 | Note sur la poupée 3D : **pastilles en arc** (pleines / vides) au lieu des anneaux | — | [CODE] render · [RÉGLAGE] taille et position dans `src/data/` |
| R11 | Panneau « Dedans » : ligne « Trésor » au cœur ; ligne « Le cœur » à la couche 4 | — | [CODE] ui · [RÉGLAGE] textes dans `texts.ts` |
| R12 | Critères du simulateur | 1–3 gardés ; 4 et 5 remplacés ; 6 et 7 nouveaux (§6.4) | [CODE] sim : stratégies « note seule », comptage des trésors, critères 4–7, graines de démonstration · [RÉGLAGE] `SIM_CRITERIA` |

**Pourquoi 5 couches et pas 6 (calcul à la main, non simulé).** Avec 6 couches, chaque façon d'obtenir à la fois un cœur souvent atteint, un trésor visible et une décision qui dépend de la couche échoue : le cœur est atteint par 1 à 3 % des poupées et le trésor sort environ 1 fois sur 800 (≈ 1 fois par heure). Avec 5 couches, le cœur est atteint par ≈ 7,7 % des poupées (≈ 1 par minute) et le trésor sort ≈ 1 fois sur 325. Mieux vaut un cœur qu'on voit qu'un cœur qu'on imagine ; la profondeur spectaculaire viendra de la poupée géante (concept, amélioration 9).

**Pourquoi le tapis reste à 4,5 s (et pas 3 s comme proposé).** Calcul à la main, avec 0,8 s de décision : la stratégie optimale met ≈ 4,8 s par poupée (chaînes plus longues qu'avant), `belles` ≈ 3,5 s. À 3 s, `belles` gagnerait ≈ 1,2 × plus **par minute** que l'optimale : descendre redeviendrait une faute, à la minute près. À 4,5 s, l'optimale ne devrait presque plus attendre (le tapis va plus vite qu'elle) ; seul le vendeur rapide attend, et il voit maintenant la poupée suivante arriver. L'attente du vendeur rapide est voulue : c'est le frein visible à la vente rapide.

**Ce qui ne change pas** : vendre / ouvrir, note qui fixe le prix sans changer le contenu, tirage déterministe par (graine, numéro de livraison), probabilités affichées exactes, file de 3, formes grises, commandes, durées d'animation existantes.

## 1. Résumé

- **Phrase du joueur** : « Les premières couches, j'ouvre presque tout sauf les Superbes. À la 4e, le vide monte, je garde mes Très belles. Au cœur, je vends ce qui est beau… mais une Abîmée, je l'ouvre : il y a peut-être le trésor. »
- **Boucle** : une poupée est posée sur le socle → le joueur lit sa **note**, sa **couche** et le panneau « Dedans » → **Vendre** (prix affiché, sûr) ou **Ouvrir** (renonce au prix ; dedans : poupée plus petite qui vaut plus, pièces, vide, et au cœur seulement un trésor) → si poupée plus petite, nouveau choix sur elle.
- **Type de nouveauté** : Risque (vendre sûr ou ouvrir risqué) + Information (note et couche décident ensemble).
- **Enjeu** : le prix de vente de la poupée posée, perdu si on ouvre ; il grandit à chaque couche (× 1,6).
- **Arrivée** : seconde 0 (c'est le jeu). **Coût** : aucun.
- **GIF de 3 s** : une poupée Abîmée au cœur ; Espace ; elle tremble, s'ouvre : « TRÉSOR +512 », une gerbe de pièces vole au compteur.

## 2. Pourquoi ce modèle (le choix doit dépendre de ce qu'on voit)

Chaque poupée a une **note visible** (5 niveaux) qui fixe son **prix de vente**, mais **ne change pas son contenu** : le contenu ne dépend que de la couche. Le bon choix dépend donc de la note **et** de la couche :
- couches 1 à 3, « la descente » : peu de vide, l'intérieur vaut 1,6 fois plus ; on ouvre tout sauf la Superbe ;
- couche 4 : le vide monte et le cœur est derrière ; on garde (vend) Très belle et Superbe ;
- couche 5, « le cœur » : 60 % de vide, 10 % de trésor ; on vend dès Belle, on tente le trésor avec les laides.

Deux notes changent de décision selon la couche : **Très belle** (ouverte aux couches 1 à 3, vendue aux couches 4 et 5) et **Belle** (ouverte aux couches 1 à 4, vendue au cœur). Le panneau « Dedans » est ce qui le montre. La tension monte en descendant : décisions faciles en haut (flux rapide), dures en bas (gros enjeu).

## 3. Modèle de la poupée (core)

### 3.1 Couches
- Couche 1 = poupée livrée ; une poupée de couche d peut contenir une poupée de couche d+1.
- **Couche maximale : 5** (« le cœur »). Le cœur peut s'ouvrir mais ne contient jamais de poupée.

### 3.2 Note (visible)
5 notes, tirées selon leur poids, indépendantes du contenu (R3 : valeurs 2026-11-08) :

| Indice | Nom | Facteur de prix f | Poids |
|---|---|---|---|
| 1 | Abîmée | 0,3 | 25 % |
| 2 | Ordinaire | 0,6 | 22 % |
| 3 | Belle | 1,0 | 25 % |
| 4 | Très belle | 2,0 | 20 % |
| 5 | Superbe | 4,0 | 8 % |

### 3.3 Valeur de base par couche
`base(d) = 10 × 1,6^(d−1)` : 10 ; 16 ; 25,6 ; 40,96 ; 65,536.
**Prix de vente** = `arrondi(base(d) × f)` (moitié vers le haut), en Decimal. Table (à vérifier par un test ; R3, 2026-11-08) :

| Couche | Abîmée | Ordinaire | Belle | Très belle | Superbe |
|---|---|---|---|---|---|
| 1 | 3 | 6 | 10 | 20 | 40 |
| 2 | 5 | 10 | 16 | 32 | 64 |
| 3 | 8 | 15 | 26 | 51 | 102 |
| 4 | 12 | 25 | 41 | 82 | 164 |
| 5 (cœur) | 20 | 39 | 66 | 131 | 262 |

### 3.4 Contenus

| Couche | Poupée plus petite | Pièces | Trésor | Vide |
|---|---|---|---|---|
| 1 | 65 % | 30 % | — | 5 % |
| 2 | 65 % | 20 % | — | 15 % |
| 3 | 62 % | 16 % | — | 22 % |
| 4 | 62 % | 12 % | — | 26 % |
| 5 (cœur) | 0 % | 30 % | **18 %** (R2) | 52 % (R2) |

- **Pièces, toutes couches** : entier uniforme dans `[arrondi(0,4 × base(d)), arrondi(0,8 × base(d))]` bornes incluses → c1 : 4–8 ; c2 : 6–13 ; c3 : 10–20 ; c4 : 16–33 ; c5 : 26–52.
- **Trésor (cœur seulement)** (R2) : entier uniforme dans `[arrondi(2,9 × base(5)), arrondi(4,9 × base(5))]` = **190–321** (moyenne ≈ 255,5, soit ≈ 25 ventes d'une Belle de couche 1).
- **Poupée plus petite** : couche d+1, note tirée selon les poids (§3.2).
- Le vide monte en descendant (5 → 15 → 22 → 26 → 60 %) ; la valeur monte de × 1,6 par couche.

### 3.5 Tirage (déterministe, honnête)
- Graine de partie ; chaque poupée livrée reçoit un **numéro de livraison i** ; toute sa chaîne est déterminée par `(graine, i)` via le générateur à graine existant (`src/core/rng.ts`), dans cet ordre fixe : note de la couche 1, puis pour chaque couche : type de contenu, puis montant (pièces ou trésor) ou note (poupée intérieure).
- Type de contenu : un tirage r dans [0 ; 1[ comparé aux seuils cumulés dans l'ordre **poupée, pièces, trésor, vide**.
- Note : un tirage r comparé aux poids cumulés dans l'ordre des indices 1 à 5.
- Les probabilités affichées sont **exactement** celles de `src/data/` utilisées par le tirage. Aucune correction cachée, aucune « chance de débutant ».

### 3.6 Règles
- **Vendre** : argent += prix de vente ; la poupée part ; la poupée suivante de la file vient sur le socle.
- **Ouvrir** : la poupée est détruite (son prix est perdu) ; contenu :
  - poupée plus petite → elle devient la poupée posée (même socle, nouveau choix) ;
  - pièces ou trésor → argent += montant ; fin de la chaîne ;
  - vide → rien ; fin de la chaîne.
- Argent : Decimal, **départ 0**. Rien à acheter à l'étape 1.
- Pendant une animation (R2, §R2.1) : appui **retenu** dans la fenêtre de lecture, appui qui **écourte** hors de celle-ci ; ignoré pendant la queue du trésor, le socle vide et les 0,25 s qui suivent l'apparition d'une poupée.

### 3.7 Livraison (file d'attente)
- Un tapis livre **une poupée toutes les 3,6 s** (R2 ; avant 4,5 s) dans une **file visible de 3 places**. File pleine → le tapis s'arrête (le minuteur ne compte plus).
- Socle libre et file non vide → la première poupée de la file vient sur le socle (0,6 s).
- Départ : une poupée sur le socle (arrivée 0,5 s après chargement), 2 dans la file, minuteur à 0.
- **Poupée en approche (R7)** : la prochaine poupée du tapis (numéro `nextIndex`, chaîne `drawDoll(graine, nextIndex)`, donc déjà fixée) est **toujours visible** sur le tapis tant que la file n'est pas pleine. Sa progression = `beltTicks / ticks de l'intervalle` (0 à 1). Le core fournit une **lecture pure** (aucun nouvel état à sauvegarder) : numéro, poupée, progression, tapis arrêté ou non. Non vérifié : le coût d'un `drawDoll` par image ; le développeur peut garder le résultat en cache tant que `nextIndex` ne change pas.
- Effet voulu : le joueur qui lit et descend est limité par lui-même (≈ 4,8 s par poupée, calcul à la main) et voit la file se remplir (pression : « je descends encore ou je libère le socle ? ») ; le vendeur rapide attend ≈ 2,7 s par poupée en regardant la suivante arriver.

## 4. Ce que le joueur sait avant de choisir

Affiché pour la poupée posée (pas d'achat à l'aveugle, rien de faux) :
- **Note** : mot + points pleins/vides (« Très belle ●●●●○ ») et, sur la poupée 3D, les **pastilles** (§5.1). Jamais la couleur seule.
- **Couche** : « Couche 3 / 5 » ; à la couche 5 : « Le cœur : dernière couche ».
- **Prix de vente** sur le bouton : « Vendre 33 ».
- **Panneau « Dedans »**, une ligne par contenu possible, chacune icône de forme + texte + pourcentage :
  - couches 1 à 3 : « Poupée plus petite — 62 % — vaut 16 à 82 » (prix min/max de la couche d+1) · « Pièces — 16 % — 10 à 20 » · « Vide — 22 % » ;
  - couche 4 : la première ligne devient « Le cœur — 62 % — vaut 26 à 131 » ;
  - couche 5 : « Trésor — 18 % — 190 à 321 » (R2) (icône : étoile) · « Pièces — 30 % — 26 à 52 » · « Vide — 60 % ». Pas de ligne poupée.
- **Bouton Ouvrir** : « Ouvrir » + sous-titre « renonce à 33 ».
- Les poupées de la file **et la poupée en approche** montrent leurs pastilles de note.
- **Non affiché** : l'espérance calculée, le contenu réel. Le joueur juge.

## 5. Écran en formes grises (render + ui)

Durées dans `src/data/feel.ts` (le simulateur lit les mêmes) ; couleurs dans `src/data/palette.ts` ; positions et tailles dans `src/data/` (fichier de mise en page existant).

### 5.1 Formes
- **Poupée** : profil `LatheGeometry` inchangé (voir code existant) ; coupe à la taille, y = 0,55.
- **Taille** (R2) : hauteur `1,6 × 0,85^(d−1)` (1,6 ; 1,36 ; 1,16 ; 0,98 ; 0,84) ; la caméra plonge d'autant (§R2.2).
- **Pastilles de note (R10, remplacent les anneaux)** : 5 emplacements sur le ventre, face à la caméra, en arc horizontal à y = 0,30 (hauteur relative), de −40° à +40° autour de l'axe vertical, espacés régulièrement. Les n premiers (n = indice de note) sont des **disques pleins** gris foncé (rayon 0,035 × hauteur) ; les autres des **cercles fins vides** de même rayon. Se lit comme ●●●○○, pas comme des couches.
- **Socle** : cylindre bas au centre. **File** : 3 emplacements à gauche du socle. **Tapis** : boîte longue qui prolonge la file jusqu'au bord gauche de l'écran à 1280×800. Non vérifié : que le cadrage actuel de la caméra montre ce bord ; le développeur le vérifie par une capture.
- **Pièces** : disques plats gris moyen. **Trésor** : mêmes disques, en gerbe (§5.4). **Vide** : rien dans la moitié basse + texte.

### 5.2 Interface HTML (lisible à 1280×800)
- Compteur en haut à gauche : « Pièces : 123 » (≥ 20 px), formaté par `formatNum`.
- Étiquette au-dessus de la poupée : note (mot + points) et couche (≥ 16 px). Panneau « Dedans » à droite (≥ 14 px).
- **Cycle de vie de l'étiquette et du panneau (R9)** :
  - début de l'arrivée sur le socle : ils apparaissent (fondu 0,12 s) pour la poupée qui arrive ; on peut lire pendant qu'elle glisse ; boutons inactifs (« … ») jusqu'à la fin de l'arrivée ;
  - appui sur Vendre ou Ouvrir : ils disparaissent **immédiatement** (fondu 0,12 s) ;
  - **début** de la révélation d'une poupée plus petite (R2 ; avant : fin) : ils réapparaissent pour elle ;
  - pièces, trésor, vide, socle vide : aucun (seul le texte de résultat).
- **Sous la file** : barre fine « prochaine livraison » + « File 2/3 » ou « File pleine : tapis arrêté » (≥ 12 px).
- **Socle vide (R7)** : à la place de « En attente d'une poupée », texte « Prochaine poupée dans 2,1 s » (une décimale, virgule ; ≥ 16 px) ; la poupée en approche est visible sur le tapis.
- **Bulle « Dedans » après une vente (R8)** : au moment où l'on vend, une bulle apparaît à droite du socle, à mi-hauteur de la poupée (le « +33 » monte au-dessus du socle, ils ne se recouvrent pas) ; fondu 0,15 s, tenue 0,9 s, fondu 0,15 s (total 1,2 s). Contenu : **seulement le contenu immédiat**, pas le reste de la chaîne :
  - poupée → silhouette grise de la poupée intérieure (à sa taille) + « Dedans : une Belle (16) » (nom de note + son prix de vente) ;
  - pièces → « Dedans : 12 pièces » ; vide → « Dedans : vide » ; trésor → « Dedans : TRÉSOR 512 ».
  - Elle ne bloque rien : la poupée suivante arrive et les boutons s'activent comme d'habitude. Texte ≥ 14 px.
- Deux boutons en bas au centre, ≥ 160 × 56 px, texte ≥ 18 px : « [←] Vendre 33 » et « [Espace] Ouvrir / renonce à 33 ». Pendant les animations : états du §R2.1 (normal / « retenu » / « » plus vite » / grisé « … »).

### 5.3 Commandes
Inchangées : actions `vendre` (clic, V, flèche gauche) et `ouvrir` (clic, Espace, O, flèche droite). Manette plus tard : A = ouvrir, X = vendre.

### 5.4 Animations et durées de départ
| Moment | Durée | Ce qu'on voit |
|---|---|---|
| Poupée en approche | intervalle du tapis | glisse à vitesse constante du bord gauche à la place libre de la file ; immobile si la file est pleine |
| Livraison (file → socle) | 0,6 s | glisse de gauche à droite, ralentit à l'arrivée ; la file avance en même temps |
| Vente | 0,4 s | la poupée glisse à droite et rétrécit ; « +33 » monte et s'efface (0,6 s) ; bulle « Dedans » 1,2 s |
| Ouverture : anticipation | 0,25 s | tremblement en roulis ± 6°, 3 oscillations |
| Ouverture : séparation | 0,35 s | la moitié haute monte de 0,6 × hauteur et bascule de 15° |
| Révélation : poupée | 0,40 s | la petite poupée sort (échelle 0,6 → 1) ; les moitiés glissent et s'effacent |
| Révélation : pièces | 0,40 s + vol 0,50 s | min(12, montant) disques volent au compteur ; « +7 » |
| **Révélation : trésor** | 0,40 s + **1,4 s** | texte « TRÉSOR » (≥ 32 px) puis « +512 » ; 40 disques jaillissent en 2 vagues et volent au compteur ; le compteur s'incrémente à l'arrivée de la dernière vague |
| Révélation : vide | 0,40 s + 0,80 s | moitié basse vide, « Vide » ; puis les moitiés s'effacent |
| Après pièces, trésor ou vide | 0,6 s | livraison de la poupée suivante |

Nouvelles valeurs dans `feel.ts` : `treasureTail` 1,4 ; `saleReveal` 1,2 (dont fondus 0,15) ; `labelFade` 0,12 ; `maxTreasureCoins` 40. La sensation (étape 3) affinera.

## 6. Simulateur (`npm run sim`)

### 6.1 Protocole
- **10 000 poupées livrées** par stratégie, graine fixe ; la poupée i est la même pour toutes les stratégies.
- Modèle de temps : `T_decision = 0,8 s` par choix, **compté depuis l'apparition de l'étiquette** et passant par l'appui retenu (R2, §R2.1) + durées du §5.4 (trésor compris) + tapis du §3.7.
- Sorties par stratégie : pièces par poupée (moyenne, écart type), pièces par minute, part des poupées à 0, taux d'atteinte des couches 2 à 5, **nombre de trésors**, temps moyen par poupée, part du temps « file pleine », part du temps socle vide.
- **[CODE] Graines de démonstration** : le simulateur imprime 3 graines pour lesquelles la poupée n° 0, jouée par `optimale`, atteint le cœur et donne un trésor (recherche sur les graines 1, 2, 3…) ; le testeur s'en sert avec `?seed=N` pour le GIF.
- **Pour information (sans critère)** : l'équilibreur relance aussi le simulateur avec `T_decision = 1,5 s` (simple changement de `SIM.decisionSeconds`) et rapporte les critères 1 et 6a par minute.

### 6.2 Stratégies comparées
- **Fixes (ignorent la note)** : `vendre` ; `ouvrir` (cœur compris) ; `arret-N` pour N = 2 à 5 (liste dérivée de `MAX_LAYER`).
- **Note seule (ignorent la couche) [CODE]** : `note≥k` pour k = 2 à 5 = vendre si l'indice de note ≥ k, sinon ouvrir, à toute couche. `belles` = `note≥4` (nom gardé).
- **Optimale** : récurrence arrière par poupée, avec moyennes **pondérées** par les poids de note :
  `ouvrir(5) = P_trésor × moyenne_trésor + P_pièces(5) × moyenne_pièces(5)` ;
  `ouvrir(d) = P_poupée(d) × moyenne_pondérée_n'[W(d+1, n')] + P_pièces(d) × moyenne_pièces(d)` ;
  `W(d, n) = max(prix(d, n), ouvrir(d))` ; on ouvre si `ouvrir(d) > prix(d, n)`. Table des seuils imprimée (couche × note → vendre / ouvrir, écart en %).

### 6.3 Attendu (calcul à la main, non simulé ; pièces par poupée)
| Stratégie | Pièces / poupée (≈) | Rapport à l'optimale |
|---|---|---|
| vendre | 9,95 | 0,52 |
| arret-2 | 12,2 | 0,63 |
| arret-3 | 13,8 | 0,72 |
| arret-4 | 14,8 | 0,77 |
| **arret-5** (meilleure fixe) | **15,4** | **0,81** |
| ouvrir | 14,2 | 0,74 |
| belles (`note≥4`) | 17,0 | 0,88 |
| `note≥5` (meilleure note seule) | 18,0 | 0,94 |
| **optimale** | **19,2** | 1 |

Seuils de `optimale` (on ouvre si la valeur d'ouverture / base(d) dépasse le facteur de la note) : c1 ≈ 1,91 ; c2 ≈ 1,62 ; c3 ≈ 1,38 ; c4 ≈ 1,19 ; c5 ≈ 0,88.
Décisions : c1 à c3 ouvrent tout sauf Superbe ; c4 vend Très belle et Superbe ; c5 vend dès Belle.
Atteinte (optimale) : c2 58 % ; c3 34 % ; c4 19 % ; c5 7,7 %. Trésors ≈ 31 sur 10 000 (≈ 1 sur 325) ; avec `ouvrir` ≈ 1 sur 60.
Temps par poupée : optimale ≈ 4,8 s ; belles ≈ 3,5 s ; vendre 1,8 s. Par minute à 4,5 s : belles ≈ 0,94 × optimale.

### 6.4 Critères (tous doivent passer, sur la sortie du simulateur)
1. **Lire sert** : meilleure stratégie fixe ≤ **0,90** × optimale, par poupée **et** par minute (attendu ≈ 0,81).
2. **Choix à chaque couche** : couches 1 à 5, au moins une note vendue et une ouverte.
3. **Cas serrés** (R3) : au moins **2** cases où `|prix − ouvrir(d, n)| / prix < 13 %` (attendu : c2 Très belle, cœur Belle). Avant : 3 cases à 10 %.
4. **La profondeur se voit** (remplace l'ancien 4) : avec optimale, (a) couche 4 atteinte par ≥ **15 %** des poupées (attendu 19 %) ; (b) cœur atteint par ≥ **5 %** (attendu 7,7 %) ; (c) (R2) **≤ 10 min de jeu par trésor** (attendu ≈ 9).
5. **Descendre à l'aveugle n'est pas une faute** (R3) : `ouvrir` ≥ **1,0** × `vendre` par poupée (attendu ≈ 1,06 ; avant 1,2).
6. **La couche compte** (R3) : (a) `belles` ≤ **0,95** × optimale par poupée (attendu ≈ 0,93) ; par minute : **pour information** seulement (avant ≤ 0,90 et ≤ 0,95 par minute) ; (b) meilleure stratégie `note≥k` ≤ **0,95** × optimale par poupée (attendu ≈ 0,94, `note≥5`) ; (c) au moins **2 notes** dont la décision optimale change selon la couche (attendu : Belle, Très belle).
7. **Pas d'attente morte pour qui joue bien** (nouveau) : optimale, socle vide ≤ **5 %** du temps.

**Leviers de l'équilibreur (src/data/ seulement)** : poids et facteurs des notes, croissance, table des contenus, plage du trésor (R2 : `P × moyenne` dans [44 ; 48]), intervalle du tapis (R2 : 3,2 à 4,2 s, règle du §R2.1).
Liens connus (calcul à la main) : baisser le seuil du cœur (plus de vide, trésor plus rare) renforce 6b mais affaiblit 4c ; baisser le seuil de la couche 4 renforce 6b mais affaiblit 4b ; rapprocher les seuils des facteurs crée des cas serrés (3) mais affaiblit 6a et 6b.
**Si des critères se contredisent après 3 essais, ordre de priorité** : voir §R2.4. Le critère sacrifié est noté dans docs/decisions.md avec sa valeur mesurée.

## 7. Avocat du diable

**Objection 1 — « La règle réflexe a juste changé : j'ouvre tout sauf les Superbes. »**
Réponse : c'est la meilleure règle simple, et elle coûte ≈ 6 % (critère 6b). Elle perd exactement aux moments forts : au cœur (elle ouvre une Très belle à 85 pour 10 % de trésor) et à la couche 4. Les couches 1 à 3 vont vite **exprès** : c'est la descente, le flux ; les décisions difficiles sont en bas, là où l'enjeu est gros. Ce qui reste juste : à l'étape 1, la note seule compte peu en haut. Contrainte transmise à l'étape 4 : au moins une des 3 nouveautés doit **changer la règle des couches 1 à 3** (ex. information sur le contenu, ou piège) et arriver avant la minute 4.

**Objection 2 — « Le trésor, je ne l'ai jamais vu en 15 minutes. »**
Réponse : ≈ 1 sur 325 en jeu optimal (≈ 1 fois en 25 min), ≈ 1 sur 60 pour qui ouvre tout ; le cœur, lui, arrive ≈ 1 fois par minute avec « Trésor — 10 % » écrit. La bulle d'après-vente montre aussi les trésors ratés (« Dedans : TRÉSOR 512 ») : le joueur sait qu'il existe. Repli si le test humain dit « jamais vu » : trésor 15 %, plage 3,5 à 6,5 × base(5) (≈ 1 sur 220), à régler par l'équilibreur.

**Objection 3 — « Je vends vite et j'attends encore. »**
Réponse : voulu, mais plus jamais devant un écran vide : la poupée suivante est visible, sa note aussi, avec le compte à rebours, et la bulle d'après-vente occupe la première seconde. Raccourcir le tapis récompenserait par minute la vente rapide (§ Révision 1). Le critère 7 garantit que le joueur qui lit et descend n'attend presque pas.

Risque connu (sans objection bloquante) : un joueur lent (1,5 s par décision) est plus pénalisé par les longues chaînes ; l'équilibreur le mesure « pour information » (§6.1), à suivre à l'étape 4.

## 8. Règle des 5 minutes
Étape 1 : un vrai choix à chaque poupée dès la seconde 1. Aucune amélioration n'existe encore : la règle se mesure à partir de l'étape 4 (contrainte « avant la minute 4 » et « change la règle des couches 1 à 3 », §7).

## 9. Ce que le développeur met où
- `src/data/balance.ts` : `NOTES` (nom, facteur, **poids**), `DOLL_VALUE` (10 ; 1,6), `MAX_LAYER` (5), `CONTENT_ODDS` (avec `treasure`), `COINS_RANGE` (normal seulement), `TREASURE_RANGE` (5 ; 9), `DELIVERY` (4,5 ; 3 ; 2), `SIM`, `SIM_CRITERIA` (seuils du §6.4).
- `src/data/feel.ts` : durées et amplitudes du §5.4 (nouvelles : `treasureTail`, `saleReveal`, `labelFade`, `maxTreasureCoins`).
- `src/data/` (mise en page) : pastilles (y 0,30, arc ± 40°, rayon 0,035), longueur du tapis.
- `src/data/texts.ts` : « Le cœur », « Trésor », « TRÉSOR », « Dedans : … », « Prochaine poupée dans … s », « File pleine : tapis arrêté ».
- `src/core/` : note pondérée, contenu `treasure`, lecture pure de la poupée en approche. Le simulateur appelle le même core.
- `src/sim/` : stratégies `note≥k`, `arret-N` dérivées de `MAX_LAYER`, moyenne pondérée, critères 4 à 7, comptage des trésors, graines de démonstration.
- Sauvegarde : hors étape 1 ; l'état reste sérialisable (aucun nouvel état : la poupée en approche se déduit de `nextIndex` et `beltTicks`).

## 10. Comment on saura que ça marche

**Tests Vitest (core)**
- Même graine → mêmes chaînes ; graines différentes → chaînes différentes.
- Sur 100 000 tirages par couche, chaque fréquence de contenu (trésor compris) à ± 1 point de la table ; notes à ± 1 point de leurs poids.
- Couche 5 : jamais de poupée intérieure ; trésor seulement à la couche 5 ; montants de pièces et de trésor dans leurs bornes.
- Table des prix du §3.3 retrouvée exactement.
- Vendre ajoute le prix ; ouvrir ne l'ajoute jamais ; trésor ajouté à la fin de l'ouverture ; argent toujours Decimal ; départ 0.
- Poupée en approche : même poupée que celle qui entre ensuite dans la file ; progression de 0 à 1 ; immobile quand la file est pleine.
- Action pendant une animation (ou socle vide) : sans effet. File : jamais plus de 3.

**Testeur (mesures)**
- Les critères 1 à 7 du §6.4 à la sortie de `npm run sim`.
- En jeu, 80 s : aucune image où le socle est vide **et** aucune poupée n'est visible sur le tapis ou dans la file (0 image).
- Capture au milieu d'une ouverture et d'une vente : ni étiquette ni panneau de la poupée détruite.
- Bulle d'après-vente visible 1,2 s ± 0,1 s, texte ≥ 14 px ; « TRÉSOR » ≥ 32 px.
- Durée « Ouvrir → choix sur la poupée intérieure » = 1,0 s ± 0,1 s.
- Textes ≥ 12 px à 1280×800 ; chaque touche du §5.3 déclenche la bonne action.
- GIF de 5 s avec une graine de démonstration : descente jusqu'au cœur et trésor. Second GIF : une vente suivie de sa bulle « Dedans ».

**Questions à l'humain** (après 3 minutes de jeu)
1. « Dis en une phrase quand tu vends et quand tu ouvres. » Réussi si la phrase cite **la couche ou le cœur** (pas seulement la note, pas « au hasard »).
2. « Au cœur, qu'as-tu fait, et pourquoi ? » Réussi s'il décrit une hésitation (vendre une belle / tenter le trésor).
