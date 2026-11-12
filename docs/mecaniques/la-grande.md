# Fiche : la Grande (objectif cher et visible, étape 5, problème 2 du joueur-critique)

> **Remplacé le 2026-11-11** (arbre-de-competences.md, nœud A3) : la Grande s'achète comme un nœud de l'arbre (parent : Peinture dorée) ; plus d'offre à 185 poupées ni à 12:00, plus de « 40 poupées après » : la suivante est offerte dès que la précédente est finie, prix × 2. Le reste de la règle (§2 à §4) est inchangé. G2 est supprimé (absorbé par P2').

Auteur : concepteur, 2026-11-08. Valeurs = **cibles de départ**, réglées par l'équilibreur (leviers : [progression-15-min.md](progression-15-min.md) §R2.7). Tous les chiffres sont **calculés à la main, non simulés** (récurrence de la table optimale avec les valeurs de `src/data/balance.ts` du commit 0be07c7 ; contrôle : l'aveugle calculé vaut 12,88 pièces par poupée, le simulateur imprime 12,98).
Liée à : [progression-15-min.md](progression-15-min.md) §R2 (boutique qui arrive au fil des poupées), [boucle-de-base.md](boucle-de-base.md) §R3, [peinture-doree.md](peinture-doree.md), [loupe.md](loupe.md). **N'a rien à voir avec la table-machine** (aucune automatisation, aucun tapis, aucune pièce posée).

## 1. Résumé
- **Phrase du joueur** : « Depuis le début, la Grande m'attend sur son socle. Je l'ai payée 2 500 : je peux la revendre ce prix-là, ou l'ouvrir. Dedans, tout vaut 96 fois plus. »
- **Type** : **Échelle** (l'objet devient géant). Ordre des types sur 15 min : Risque (piège) → Information (loupe) → Contrainte (carnet) → Risque (peinture) → Combinaison (commandes dorées) → **Échelle (la Grande)** : jamais deux fois le même de suite.
- **Enjeu** : risque. Au premier choix, « revendre au prix payé » (sûr) contre « ouvrir » (+15 % en moyenne, mais 35 % de chances de finir tout de suite avec ≈ 0,23 × la mise).
- **Ce qu'elle règle** : un **objectif cher visible dès 0:00**, une nouveauté au-delà de 10:00 pour le joueur rapide (critère P2), de l'argent qui sert toujours (P8), et le **grand moment** des 15 minutes (§6).
- **Arrivée** : offerte à la **185e poupée posée** ou à **13:30** (le premier des deux) ; minute ≈ 10:40 (posé, par les poupées) ; 13:30 (réfléchi et lent, par le temps, s'ils ont l'argent : réfléchi ≈ 4 200 d'avance, lent médian ≈ 3 300, lent pire graine ≈ 2 100, il attend). Prix **2 500**, puis **5 000**, **10 000**… (× 2), une nouvelle Grande offerte **40 poupées** après l'achat de la précédente.
- **GIF de 3 s** : la Grande (1,6 fois plus haute) glisse sur le socle, étiquette « Belle ●●●○○ · la Grande · Vendre 2 500 » ; Espace ; les deux moitiés géantes s'écartent ; dedans, « Superbe ●●●●● · Vendre 7 692 ».

## 2. Règle (core) [CODE] + [RÉGLAGE] `GRANDE` dans `src/data/shop.ts`
- **Offre n** (n = 1, 2, 3…) : prix `P_n = firstPrice × priceGrowth^(n−1)` = 2 500 × 2^(n−1). Débloquée quand `dollsPlaced ≥ firstUnlockDolls + everyDolls × (n−1)` (185, 225, 265…) **ou** quand le temps de jeu atteint `firstUnlockSeconds` (810 s = 13:30) pour n = 1 seulement. Pour n ≥ 2, le compteur de poupées repart de l'achat de la précédente : débloquée à `dollsPlaced(achat n−1) + everyDolls`.
- **Achat** (action `buyGrande`) : refusé si verrouillée ou trop chère. Le prix est retiré (jamais de dette). La Grande est placée **en tête de la file** (c'est la prochaine poupée posée), même si la file est pleine (la file peut alors contenir `queueSize + 1` poupées ; `runBelt` reste inchangé : le tapis repart quand la file repasse sous `queueSize`).
- **La chaîne de la Grande** : une poupée normale de 5 couches, tirée par les mêmes règles que les autres (`drawDoll`), avec un générateur à part `createRng(deriveSeed(graine, GRANDE.seedSalt + n))` : **les poupées du tapis ne changent pas** pour une graine, avec ou sans Grande.
  - Note de la couche 1 **forcée à Belle** (indice 3) **après** le tirage (le tirage consomme le même nombre de nombres).
  - **Échelle** `K_n = P_n / GRANDE.innerDivisor` (Decimal ; `innerDivisor` = 26 ; K₁ = 96,15). Tout montant de la chaîne = `arrondi(montant normal × K_n)` (arrondi au plus proche, demi vers le haut) : prix de vente des couches 2 à 5, pièces, trésor, amende du piège. Peinture : appliquée **après** l'échelle (× 3,5 sur pièces et trésor, comme toute chaîne peinte).
  - **Exception unique : la couche 1 se vend exactement `P_n`** (« revendre au prix payé »).
- **Avec les outils** : loupe et peinture marchent comme sur toute poupée. **Aucune commande** ne se remplit avec une poupée de la Grande (le bouton reste « Vendre », jamais « Livrer »). Le délai des commandes et les recharges comptent la Grande comme une poupée posée.
- « renoncé : N » (boucle-de-base §R3.2 C) s'applique tel quel : ouvrir la Grande et finir sous 2 500 affiche « renoncé : 2 500 ».
- **État ajouté** (sérialisable) : `dollsPlaced` (commun avec la boutique, §R2.2 de la progression), `grande: { bought: number, lastBuyDolls: number }`, et sur le `Slot` : `scale` (Decimal en chaîne) et `outerPrice` (Decimal en chaîne), absents pour une poupée normale.

## 3. Ce qu'on voit
- **Dès 0:00, dans le monde** : la Grande, fermée, sur un socle à droite du socle de jeu, taille × 1,6 (`GRANDE_VISUAL.scale` dans `src/data/graphics.ts`), même modèle de poupée. L'artiste fixe la place exacte (elle ne doit cacher ni le panneau « Dedans » ni les cartes).
- **Carte « Objectif »** toujours visible (au-dessus des 3 cartes de la boutique, ≥ 260 × 56 px) : « [G] La Grande » (≥ 16 px) ; effet « Tout dedans × 96 · se revend 2 500 » (≥ 13 px) ; état :
  - verrouillée : « arrive bientôt » + barre (remplie à `max(poupées / seuil, temps / 13:30)`), contour pointillé ;
  - débloquée, trop chère : « encore 740 », contour fin ;
  - achetable : « Acheter 2 500 », contour plein.
- **Bulle d'aide unique** au premier achat (2 s) : « La Grande : tout ce qu'elle contient × 96. Vendre te rembourse. »
- Sur le socle : la Grande et toutes ses poupées intérieures sont à l'échelle visuelle × 1,6 de la taille normale de leur couche (la plongée de la caméra garde son rapport : sensation/artiste règlent le cadrage). L'étiquette ajoute « · la Grande » après le nom de la couche.
- **Trace** : à la fin de la chaîne, les deux moitiés extérieures retournent, ouvertes, à côté du socle de la Grande (trophée, une paire par Grande) ; la Grande suivante y apparaît fermée dès son offre visible.
- Intention pour la sensation (pas de règle) : arrivée lourde (le socle tremble), ouverture plus lente que la normale n'est **pas** voulue (la durée des phases ne change pas : même rythme, plus gros).

## 4. Calculs (à la main, non simulés)
Valeur optimale d'une poupée normale aux valeurs actuelles (sans outils) : ouvrir la couche 1 = 0,65 × 43,17 + 0,30 × 6 = **29,86** ; aveugle = **12,88**.
| Grande n° 1 (P = 2 500, K = 96,15) | Valeur | / P |
|---|---|---|
| Revendre à la couche 1 | 2 500 | 1 |
| Ouvrir puis jouer l'optimale | 29,86 × 96,15 = **2 871** | **1,148** |
| Ouvrir et tout ouvrir (marteler) | 12,88 × 96,15 = **1 238** | **0,495** |
| Ouvrir avec une charge de loupe (voir la couche 1 avant) | 0,65 × 4 151 + 0,35 × 2 500 = **3 573** | 1,43 |
- Finir à la couche 1 si l'on ouvre : 30 % pièces (pièces de couche 1 = 4 à 8 × 96,15 = **385 à 769**) + 5 % vide → **35 %** de chances d'avoir ≤ 0,31 × P.
- Trésor du cœur de la Grande : 92 à 151 × 96 = **8 846 à 14 519** ; peint × 3,5 : **30 960 à 50 816**. Superbe du cœur : 328 × 96 = 31 538.
- Atteinte du cœur (optimale) ≈ 7 % ; trésor au cœur ≈ 0,07 × 0,37 = **2,6 %** des Grandes : le gros lot existe mais reste rare ; le moment fréquent est la révélation d'une poupée intérieure à × 96 (« Superbe · Vendre 7 692 » : 8 % des Grandes ouvertes qui donnent une poupée).
- Une charge de loupe vaut ≈ **+700** sur la Grande contre ≈ +10 à 15 sur une poupée normale : « garder une charge pour la Grande » devient un vrai choix ; peindre la Grande aussi (le pot y vaut ≈ 96 fois plus).
- M1 : le marteleur gagne ≈ 236 pièces/min et dépense tout dans la boutique ; il n'a jamais 2 500 d'avance avant 15:00 (et s'il l'avait, la Grande lui fait perdre ≈ la moitié de sa mise). Effet de la Grande sur M1a : ≥ 0 (seul le réfléchi en achète une, vers 13:30, gain moyen + 0,148 × 2 500 ≈ + 370).

## 5. Avocat du diable
**Objection 1 — « J'ai économisé dix minutes, je l'ouvre : vide. C'est cruel. »**
Réponse : le choix sûr est écrit sur le bouton (« Vendre 2 500 », remboursé) et le panneau donne 5 % de vide et 30 % de pièces avant l'appui ; ouvrir rapporte + 15 % **en moyenne** seulement : c'est un vrai pari, pas un piège. La loupe y prend sa plus grande valeur (+ 700). Et la Grande suivante arrive 40 poupées plus tard. Si l'humain trouve le pari injuste (question ci-dessous), repli prévu : la couche 1 de la Grande contient toujours une poupée (EV = 43,17 / 26 ≈ 1,66 × P ; ramener à ≈ 1,15 × P avec `innerDivisor` ≈ 37).

**Objection 2 — « C'est une poupée normale en plus gros : les mêmes décisions. »**
Réponse : les décisions des couches 2 à 5 sont les mêmes (tout est multiplié par K) ; ce qui change, c'est ce que la mise fait au joueur (la Très belle de couche 2 : vendre 3 365 ou ouvrir 3 743, écart 11 % à × 96 : on hésite vraiment) et **où dépenser la loupe et le pot**. La couche 1 est un choix nouveau et serré (+ 15 %). C'est aussi l'avant-goût de la poupée géante du concept (n° 9) pour la suite du jeu.

## 6. Le grand moment (réponse au chef de projet)
Le trésor ordinaire (92 à 151) est devenu un **bon moment fréquent** (≈ 1 toutes les 5,2 min chez le réfléchi), plus le grand moment : à la minute 1 il vaut ≈ 16 s de revenu (≈ 450 pièces/min), à la minute 10 ≈ 10 s (≈ 700/min), contre ≈ 42 s à l'étape 4 (210 en moyenne pour ≈ 300/min). Le grand moment passe à : (1) la Grande (révélation à × 96, et son cœur) ; (2) le trésor peint (322 à 528) ; (3) la Superbe révélée en couche 4 ou 5 (205 ; 328). Le trésor ordinaire est **validé tel quel** (P × moyenne = 0,37 × 121,2 = 44,8, dans [44 ; 48] : la table optimale et l'aveugle n'en dépendent pas). Repli si l'humain le trouve « petit » : voir §R2.7 de la progression.

## 7. Comment on saura que ça marche
- **Vitest** : prix 2 500 / 5 000 / 10 000 ; verrou (poupées et 13:30 pour n = 1 ; +40 poupées après l'achat) ; couche 1 vendue exactement P ; montants intérieurs = arrondi(normal × P / 26) ; même graine → mêmes poupées du tapis (chaînes comparées par numéro) avec ou sans Grande ; jamais « Livrer » sur une poupée de la Grande ; argent jamais négatif.
- **Simulateur** (imprimé, critères G1 et G2 de la progression §R2.6) : G1 statique : optimale / P dans **[1,05 ; 1,30]** (attendu 1,148), aveugle / P ≤ **0,60** (attendu 0,495) ; G2 : minute d'achat de la 1re Grande, `pose` pire graine ≤ **13:00**.
- **Dans P5 et P6** (progression-15-min.md Révision 3) : chaque Grande compte son **résultat espéré** sous la politique qui la joue (E mis à jour à chaque outil utilisé, révélations exclues, R3.2), jamais son tirage réel : une chaîne à × 96 sur 20 graines ne mesure pas un écart de 5 %. Le joueur simulé garde 1 pot et 1 charge de loupe pour elle, de son déblocage à sa pose (R3.3). Tous les autres critères (P2, P8, G2, M1) restent en pièces réelles.
- **Question à l'humain** ajoutée : « As-tu gardé un pot ou une charge de loupe pour la Grande ? » (R3.7).
- **Testeur** (navigateur muet, 1280×800) : carte Objectif lisible à 0:20 (≥ 12 px, états distingués en niveaux de gris) ; GIF de 3 s de §1 ; captures du monde à 0:20 et à 15:00 (partie scriptée `pose`) : au moins **2 différences dans la scène 3D** (pas l'interface).
- **Question à l'humain** (porte plaisir) : « Qu'as-tu fait au premier choix de la Grande, et pourquoi ? » Réussi s'il a hésité ou cite le remboursement contre le risque. Et : « À la minute 10, que visais-tu ? » Réussi s'il nomme la Grande ou un article précis.
