# Fiche : carnet de commandes et commandes dorées (amélioration n° 5 du concept, étape 4)

Auteur : concepteur, 2026-11-07. Valeurs = cibles de départ ; chiffres **calculés à la main, non simulés** (avec le piège). Progression : [progression-15-min.md](progression-15-min.md). Peinture : [peinture-doree.md](peinture-doree.md).

## Révision 1 (2026-11-08) — prix de boucle-de-base §R3
Règle inchangée. Les colonnes « Livrer contre ne pas livrer » de §2.1 et §2.2 sont **périmées** : le simulateur les réimprime (P7). Valeurs de départ (multiplicateurs actuels de `src/data/balance.ts`, sauf o1) :
- **o1** (couche 2, Belle ou mieux) : × 1,5 → **× 2** [RÉGLAGE]. Belle 32 contre 34,3 en l'ouvrant (−7 % : **ne pas livrer**, cas serré) ; Très belle 64 contre 33,4 ; Superbe 128 contre 64.
- **o4** (couche 4, Belle ou mieux, × 1,3) : Belle 53 contre 59,3 (−10,5 % : ne pas livrer, cas serré).
- **C1** attendu : o1 Belle, o4 Belle (2 cases) ; **C2** : les mêmes. Les autres commandes paient nettement plus que la vente : elles restent des objectifs visibles.
- Plage permise à l'équilibreur : multiplicateurs dans [1,3 ; 2,5], C1 et C2 tenus.

## Révision 2 (2026-11-13) — commandes et poupées gardées
Voir arbre-de-competences.md, « Révision étape 8 », RG : une part `ORDERS.keptShare` (0,34 [RÉGLAGE]) des commandes non dorées est tirée parmi les entrées remplies par une poupée gardée ; touche C « Livrer » (poupée visée ou gardée, la plus chère) ; signal « ✓ ta poupée gardée convient » sur la carte. Table, multiplicateurs, délais et §2 inchangés.

## 1. Résumé
- **Phrase du joueur** : « Un client veut une Belle ou mieux de couche 3, il paie le double. J'ai une Belle de couche 3 : d'habitude je l'ouvre… là je la livre. Et pour l'atteindre, j'ouvre même ma Superbe de couche 2. »
- **Type** : Contrainte (palier 2, commandes dorées : Combinaison avec la peinture).
- **Enjeu** : un prix multiplié pour une poupée précise, avec un délai ; livrer arrête la descente.
- **Arrivée** : « Carnet de commandes » 450 pièces, minute ≈ 3:50 ; « Commandes dorées » 950, ≈ 11:15 ; « Clients patients » 1 100, ≈ 13:30.
- **GIF de 3 s** : carte « Belle ou mieux · couche 3 · × 2 » en haut ; une Très belle de couche 3 sort d'une poupée ; le bouton devient « Livrer 66 » ; appui : la poupée file vers la carte, tampon « Livré », « +66 ».

## 2. Règle (core) [CODE] + [RÉGLAGE] `ORDERS`
- **Une commande à la fois.** Une commande = couche exacte `L`, note minimale `N`, multiplicateur `M`, délai `D` (en poupées posées), et pour les dorées : `painted: true`.
- **Correspondance** : la poupée lisible a la couche `L`, une note ≥ `N` (et est peinte si `painted`). Alors **Vendre devient Livrer** : même action, même touche ; gain = `arrondi(M × prix de vente)` (Decimal) ; la commande est remplie.
- **Délai** : −1 à chaque poupée posée depuis la file ; à 0, le client part (« Le client est parti »), **aucune pénalité**.
- **Nouvelle commande** : 2 poupées après une commande remplie ou partie (`ORDERS.gap` 2) ; tirée de façon déterministe par `(graine, numéro de commande)` avec le générateur existant, selon les poids ci-dessous.
- Ne change ni le contenu ni les probabilités ; une poupée peinte livrée perd sa peinture (son contenu n'est jamais ouvert).

### 2.1 Table des commandes (cibles)
| Id | Couche | Note min | × M | Délai | Poids | Chance par poupée (optimale) | Livrer contre ne pas livrer (`W`) |
|---|---|---|---|---|---|---|---|
| o1 | 2 | Belle | **1,5** | 10 | 15 % | ≈ 35 % | Belle 24 contre 24,6 (**−2 %** : ne pas livrer) · Très belle 32 contre 24,6 · Superbe 48 contre 32 |
| o2 | 3 | Belle | 2 | 12 | 25 % | ≈ 20 % | Belle 52 contre 34,2 · TB 66 · Sup 102 contre 51 |
| o3 | 3 | Très belle | 2 | 14 | 15 % | ≈ 12 % | TB 66 contre 34,2 · Sup 102 contre 51 |
| o4 | 4 | Belle | **1,3** | 15 | 20 % | ≈ 11 % | Belle 53 contre 48,8 (**+9 %**) · TB 69 contre 53 · Sup 107 contre 82 |
| o5 | 4 | Très belle | 2 | 18 | 10 % | ≈ 7 % | TB 106 contre 53 · Sup 164 contre 82 |
| o6 | 5 (cœur) | Ordinaire | 1,5 | 20 | 15 % | ≈ 6 % | Ord 69 contre 57,8 (+19 %) · Belle 99 · TB 128 · Sup 197 |
Avec une chaîne peinte (fiche peinture), `W` peinte est bien plus haute : livrer une Belle peinte de couche 3 (52) contre 78 en continuant → **ne pas livrer**.

### 2.2 Commandes dorées (article 8)
Après l'achat, **1 commande sur 3** est tirée dans cette table (sinon table §2.1) :
| Id | Couche | Note min | Peinte | × M | Délai | Livrer contre continuer peinte (`W` peinte) |
|---|---|---|---|---|---|---|
| g1 | 4 | Belle | oui | **4** | 20 | Belle 164 · TB 212 · Sup 328 contre 116 |
| g2 | 3 | Très belle | oui | **4** | 20 | TB 132 · Sup 204 contre 78 |
Effet : il faut **peindre tôt** (couche 2 ou 3) au lieu de garder le pot pour le cœur ; peindre à la couche 3 pour g1 vaut ≈ +4,3 pièces par poupée contre ≈ +3,6 pour « peindre au cœur » (fiche peinture) : la commande dorée renverse le meilleur usage du pot tant qu'elle est là.

### 2.3 « Clients patients » (article 9)
Délais × 1,5 (arrondis à l'entier supérieur). Ne touche pas aux multiplicateurs (un multiplicateur plus grand ferait disparaître les cas serrés o1 et o4).

## 3. Ce qu'on voit (ui + render)
- **Carte de commande** en haut au centre (≥ 360 × 64 px) : icône client (forme), « **Belle ou mieux** » + pastilles ●●●○○, « **couche 3** », « **× 2** » (≥ 16 px) ; « encore 9 poupées » (≥ 12 px) ; dorée : bordure à motif de rayures **et** mot « dorée » (jamais la couleur seule).
- Poupée qui correspond : carte qui pulse **et** marque « ✓ » sur l'étiquette ; bouton Vendre : « [←] **Livrer 66** » + sous-titre « commande × 2 » (contour double).
- Remplie : la poupée glisse vers la carte, tampon « Livré », « +66 » ; partie : la carte s'efface avec « Le client est parti ». Carte vide pendant l'intervalle : « Prochain client dans 2 poupées ».

## 4. Politique du simulateur (`optimale+`) [CODE]
- Quand une commande est active, table optimale **avec commande** : à la couche `L`, `W_c(L, n) = max(W(L, n), arrondi(M × prix))` pour les notes ≥ `N` (peinte : à partir de la table peinte), puis récurrence arrière habituelle pour les couches < `L` (c'est ce qui fait ouvrir la Superbe de couche 2 pour o2). Le délai est ignoré (prudent).
- Si la poupée lisible correspond : livrer si `arrondi(M × prix)` ≥ valeur de continuer (`W` peinte si la chaîne est peinte, valeur après loupe si elle a été regardée).

## 5. Avocat du diable
**Objection 1 — « Une commande, je la livre toujours : choix évident. »**
Réponse : deux cas sont serrés exprès : la Belle de couche 2 pour o1 (24 contre 24,6 : ne pas livrer) et la Belle de couche 4 pour o4 (+9 %). Dès qu'une chaîne est peinte, livrer devient souvent une erreur (52 contre 78). Et la commande change aussi la décision **avant** la couche visée : avec o2, ouvrir la Superbe de couche 2 vaut ≈ 36 contre 32 en la vendant (on l'ouvre, alors qu'on la vend d'habitude) ; avec o5, la Superbe de couche 3 devient hésitante (≈ 47,5 contre 51). Calcul à la main, non simulé.

**Objection 2 — « J'attends la bonne poupée : c'est le hasard qui joue, pas moi. »**
Réponse : les commandes faciles (o1, o2) tombent en 3 à 5 poupées ; les difficiles ont un délai plus long et pas de pénalité. Elles donnent un **objectif visible** entre deux achats, et le joueur agit dessus : descendre plus pour o5, s'arrêter plus tôt pour o2, peindre tôt pour g1.

## 6. Comment on saura que ça marche
- **Vitest (core)** : correspondance (couche exacte, note ≥, peinte) ; gain = arrondi(M × prix) en Decimal ; délai décrémenté à chaque poupée posée ; départ sans pénalité ; nouvelle commande après 2 poupées ; même graine → mêmes commandes ; 1 sur 3 dorée après l'achat (± 2 points sur 3 000 tirages) ; Clients patients × 1,5.
- **Simulateur** : **C1** ≥ 2 cases (commande, note) où |livrer − W| / W < 15 % (attendu : o1 Belle, o4 Belle) ; **C2** ≥ 1 case où ne pas livrer vaut mieux (attendu : o1 Belle) ; P6 commandes ≥ +8 %, commandes dorées ≥ +2 % ; imprimer remplies / parties par type.
- **Testeur** : changement Vendre → Livrer au même tick que l'apparition de la poupée qui correspond (± 1 image) ; carte lisible à 1280×800 (≥ 12 px) et en niveaux de gris (dorée distincte) ; GIF de 3 s du §1.
- **Question à l'humain** : « Une commande t'a-t-elle fait faire quelque chose que tu n'aurais pas fait sinon ? » (réussi : oui, avec un exemple).
