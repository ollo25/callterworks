# Fiche : la loupe (amélioration n° 1 du concept, étape 4)

Auteur : concepteur, 2026-11-07. Valeurs = cibles de départ ; chiffres **calculés à la main, non simulés** (avec le piège, fiche [piege.md](piege.md)). Progression : [progression-15-min.md](progression-15-min.md).

## Révision 1 (2026-11-08) — nouvelles valeurs d'une charge (fait foi sur §4)
Règle de la loupe inchangée. Avec les prix et le piège de boucle-de-base §R3 (calcul à la main, non simulé) :
| Cas | G | | Cas | G |
|---|---|---|---|---|
| c4 Très belle (82) | **+15,0** | | c3 Belle (26) | +9,6 |
| c3 Très belle (51) | **+13,1** | | c1 Très belle (20) | +5,2 |
| c4 Belle (41) | **+12,6** | | c2 Superbe (64) | +2,0 |
| c2 Très belle (32) | **+11,2** | | | |
- **L1** attendu : 5 cases avec G ≥ 0,6 × 15,0 (avant : 4). Seuil du simulateur `peekGainThreshold` 8 inchangé.
- La loupe est la seule façon de jouer la Très belle de couche 2, qui est le cas le plus serré (+4,3 %). Le piège reprend désormais le prix : la loupe protège surtout les belles poupées des couches 2 et 3.
- L'aveugle n'en tire rien (il ne s'en sert pas) : elle creuse l'écart de M1 d'environ 5 à 9 % par minute selon la recharge.

## 1. Résumé
- **Phrase du joueur** : « Maintenant je peux regarder dedans avant de choisir… mais j'ai 3 charges : je la garde pour une Belle de couche 4, ou je regarde cette Très belle de couche 3 qui peut cacher un piège ? »
- **Type** : Information.
- **Enjeu** : une charge rare ; le contenu révélé décide vendre/ouvrir, mais la vraie décision est **où** la dépenser.
- **Arrivée** : article 1 de la boutique, **100 pièces**, minute ≈ 0:25 (premier achat). Paliers : recharge (400, ≈ 2:30), grande loupe (600, ≈ 5:30).
- **GIF de 3 s** : Belle de couche 4 ; [L] : la moitié haute devient translucide, on voit dedans la silhouette d'une petite poupée avec ●○○○○ ; panneau « Loupe : le cœur, Abîmée (26) » ; Espace : elle s'ouvre, le cœur sort.

## 2. Règle (core) [CODE] + [RÉGLAGE] `TOOLS.loupe`
- **Charges** : 3 au départ et au maximum (`max` 3 ; 4 avec « Loupe : grande »). **+1 toutes les 8 poupées** posées sur le socle (`rechargeDolls` 8 ; 5 avec « Loupe : recharge »). Le compteur de recharge **s'arrête quand la loupe est pleine** (une charge gardée a un coût).
- **Action `peek`** (touche **L**, clic sur le bouton Loupe ; [RÉGLAGE] `KEYS.peek`) : permise quand une poupée est lisible (`readableSlot` non nul) depuis au moins `minReadSeconds` (0,25 s), à une couche **1 à 4**, si elle n'a pas déjà été regardée et s'il reste une charge. Sinon : sans effet, rien n'est mémorisé.
- **Effet** : une charge en moins ; la poupée lisible est marquée « regardée » (état : `peeked` pour cette poupée, remis à zéro quand elle quitte le socle) ; son **contenu immédiat** est affiché. Aucun changement de phase, aucune pause : l'appui retenu (`pending`) n'est pas touché, on peut encore le changer.
- **Ce qui est révélé** (le contenu exact, déjà fixé par la graine) :
  - poupée → « Dedans : une Très belle (53) » (note + prix de vente de la poupée intérieure) ; à la couche 4 : « Dedans : le cœur, Abîmée (26) » ;
  - pièces → « Dedans : 24 pièces » ; piège → « Dedans : un piège (−15) » ; vide → « Dedans : vide ».
- **Le cœur ne se regarde jamais** (couche 5) : bouton inactif, sous-titre « le cœur ne se lit pas ». Le trésor reste une surprise (même règle que le poste loupe de la table de la machine).
- Une poupée intérieure qui apparaît est une nouvelle poupée : non regardée (il faut une autre charge).

## 3. Ce qu'on voit (render + ui)
- Bouton **à gauche de Vendre** (≥ 120 × 56 px, texte ≥ 16 px) : « [L] Loupe » + charges en **pastilles** (●●○, formes pleines/vides) + sous-titre « +1 dans 3 poupées » ou « pleine » (≥ 12 px). Masqué avant l'achat.
- À l'appui : la moitié haute de la poupée devient translucide 0,25 s (forme du contenu visible : silhouette de poupée, tas de disques, ressort, ou rien) ; la ligne du panneau « Dedans » correspondante est encadrée **et** les autres lignes sont barrées ; titre du panneau « Loupe : … ». Durées dans `feel.ts`, formes dans le rendu ; la sensation affinera.
- Poupée regardée : petite icône loupe sur l'étiquette (forme, pas couleur).

## 4. Valeur d'une charge (calcul à la main, non simulé)
Gain `G(d, n)` = espérance en choisissant après avoir vu − valeur sans loupe `W(d, n)` :
| Cas | G | | Cas | G |
|---|---|---|---|---|
| c4 Très belle (53) | **+13,0** | | c4 Ordinaire | +8,2 |
| c4 Belle (41) | **+12,6** | | c2 Très belle | +6,0 |
| c3 Très belle (33) | **+11,3** | | c4 Abîmée | +4,2 |
| c3 Belle (26) | +8,7 | | c1 Superbe / c1 Très belle | +3,5 / +2,8 |
Plusieurs bonnes cibles proches (13,0 ; 12,6 ; 11,3 ; 8,7) : pas de cible évidente unique. Valeur par minute (posé, recharge 8) ≈ +20 pièces/min (+7 %) ; avec recharge 5 ≈ +34 (+11 %).

## 5. Politique du simulateur (`optimale+`) [CODE]
- Regarder si une charge reste et `G(d, n)` ≥ seuil : **0** si la loupe est pleine (ne pas gâcher la recharge), **8** sinon. Tables `G` calculées depuis la table optimale (et la table peinte si la chaîne est peinte).
- Après avoir vu : vendre si prix ≥ valeur du contenu ; valeur = `W(d+1, n')` (poupée ; `W` peinte si la chaîne est peinte), montant des pièces (× peinture), −amende (piège), 0 (vide).
- Temps : +0,4 s sur la décision de cette poupée.

## 6. Avocat du diable
**Objection 1 — « La loupe tue le suspense : je vois, donc je sais. »**
Réponse : pour cette poupée-là, oui : c'est la récompense d'avoir gardé la charge. Mais 3 charges et 1 recharge toutes les 8 poupées pour ≈ 18 % de poupées où elle vaut le coup : on choisit sans cesse **où** l'utiliser. Le cœur n'est jamais visible : le trésor reste une surprise, et à la couche 4 la loupe montre seulement **quelle** poupée de cœur attend, pas ce qu'elle contient — elle augmente le suspense du cœur au lieu de le tuer.

**Objection 2 — « Je l'oublie, ou je la garde toujours pleine. »**
Réponse : « pleine » s'affiche sous le bouton et la recharge s'arrête : garder coûte. La bulle d'aide à l'achat et la bulle du premier piège (« La loupe le voit ») rappellent l'outil au bon moment. Mesure : charges utilisées par minute chez l'humain (testeur, partie enregistrée) ; si < 1 / min, repli : recharge qui continue au-delà du maximum en « réserve » visible, à rediscuter.

## 7. Comment on saura que ça marche
- **Vitest (core)** : `peek` sans charge, au cœur, avant 0,25 s, sur une poupée déjà regardée → sans effet ; avec charge → charge −1, contenu exposé = contenu tiré ; recharge toutes les 8 poupées posées, arrêtée quand pleine ; `pending` inchangé par `peek` ; état sérialisable.
- **Simulateur** : **L1** ≥ 3 cases (couche, note) avec `G` ≥ 0,6 × meilleur `G` (attendu 4) ; P6 loupe ≥ +4 % ; charges utilisées et temps passé pleine imprimés.
- **Testeur** : appui L → texte « Loupe : … » visible en ≤ 0,3 s ; textes ≥ 12 px ; au cœur, bouton inactif avec sous-titre ; capture en niveaux de gris : charges lisibles ; GIF de 3 s du §1.
- **Question à l'humain** : « Où as-tu utilisé ta loupe, et pourquoi là ? » (réussi : il cite une couche ou une note précise, pas « au hasard »).
