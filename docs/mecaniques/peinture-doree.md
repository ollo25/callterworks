# Fiche : peinture dorée (amélioration n° 6 du concept, étape 4)

Auteur : concepteur, 2026-11-07. Valeurs = cibles de départ ; chiffres **calculés à la main, non simulés** (avec le piège). Progression : [progression-15-min.md](progression-15-min.md). Commandes dorées : [commandes.md](commandes.md) §2.2.

## Révision 1 (2026-11-08) — prix de boucle-de-base §R3
Règle inchangée. Correction de §4 : peinte, on n'ouvre plus **toutes** les notes. Ouvrir le cœur peint vaut 173,4 < Superbe du cœur 262 ; ouvrir la couche 4 peinte vaut ≈ 120,7 < Superbe de couche 4 164. Une Superbe peinte se vend donc (et le pot est perdu) : peindre une Superbe est une erreur visible. La table `G_P` et **D1** sont réimprimées par le simulateur ; seuils de peinture du simulateur inchangés, à régler par l'équilibreur si D1 échoue.

## 1. Résumé
- **Phrase du joueur** : « J'ai un pot de peinture dorée : tout ce que la poupée contient vaudra le triple, jusqu'au bout de la chaîne. Je la peins maintenant, à la couche 4, ou je garde le pot pour un cœur ? Si c'est vide, j'ai perdu mon pot. »
- **Type** : Risque (choisi ; le piège est le risque subi).
- **Enjeu** : un pot rare ; peint, on ne vend plus (le prix de vente n'est **pas** multiplié) : il faut aller au bout.
- **Arrivée** : « Peinture dorée » 750 pièces, minute ≈ 7:30 ; « Second pot » 850, ≈ 9:20.
- **GIF de 3 s** : une Abîmée au cœur ; [P] : un coup de pinceau doré descend sur la poupée en laissant des **rayures**, badge « × 3 » ; Espace : « TRÉSOR » puis « +627 », gerbe de pièces dorées.

## 2. Règle (core) [CODE] + [RÉGLAGE] `TOOLS.paint`
- **Pots** : 1 au maximum (`max` 1 ; 2 avec « Second pot »), **+1 toutes les 15 poupées** posées (`rechargeDolls` 15), recharge arrêtée quand c'est plein. Le premier pot est donné à l'achat.
- **Action `paint`** (touche **P**, clic ; [RÉGLAGE] `KEYS.paint`) : permise sur la poupée lisible (après 0,25 s), à toute couche 1 à 5, si la chaîne n'est pas déjà peinte et s'il reste un pot. Sinon sans effet. N'ouvre pas : il faut encore choisir. `pending` n'est pas touché.
- **Effet** : la **chaîne** est peinte (`painted` dans l'état de partie). Tant qu'elle dure :
  - pièces et trésor trouvés × **3** (`factor` 3, arrondi à l'entier ; Decimal) ;
  - une poupée intérieure sort **peinte** (la peinture suit la chaîne) ;
  - prix de vente **inchangé** (le bouton garde « Vendre 41 » avec le sous-titre « perd la peinture ») ;
  - amende du piège **inchangée** (la peinture ne réveille pas le piège) ;
  - livrer à une commande : prix × M de la commande, peinture perdue (sauf commande dorée, qui l'exige).
- Fin de chaîne (vente, pièces, trésor, piège, vide) : la peinture disparaît.
- Loupe et peinture se combinent : regarder puis peindre est permis (ex. couche 4 « Dedans : le cœur, Abîmée » → peindre).

## 3. Ce qu'on voit
- Bouton **à droite d'Ouvrir** (≥ 120 × 56 px, ≥ 16 px) : « [P] Peindre » + pots en pastilles (●) + « +1 dans 9 poupées » / « plein ». Masqué avant l'achat.
- Poupée peinte : teinte dorée **et** motif de rayures obliques sur tout le corps **et** badge « × 3 » sur l'étiquette (lisible en niveaux de gris). La poupée intérieure sort avec les mêmes marques.
- Pièces d'une chaîne peinte : disques dorés **et** « +72 » suivi de « × 3 » en petit pendant 0,4 s.
- Vide peint : la peinture s'écaille et tombe (déception plus marquée, drôle) ; texte « Vide — pot perdu ».

## 4. Valeurs (calcul à la main, non simulé)
Valeur d'ouverture peinte : c5 **173,4** · c4 **116,3** · c3 **78,1** · c2 **55,9** · c1 **41,7**. Peinte, on ouvre **toutes** les notes à toutes les couches (même la Superbe du cœur : 131 < 173).
Gain de peindre `G_P(d, n)` = valeur peinte − valeur sans peinture :
| Couche | Abîmée / Ordinaire | Belle | Très belle | Superbe |
|---|---|---|---|---|
| 5 (cœur) | **+115,6** | +107,4 | +88,4 | +42,4 |
| 4 | +67,5 | +67,5 | +63,3 | +34,3 |
| 3 | +43,9 | +43,9 | +43,9 | +27,1 |
| 2 | +31,3 | +31,3 | +31,3 | +23,9 |
| 1 | +23,4 | +23,4 | +23,4 | +21,7 |
**Le vrai choix — attendre le cœur ou peindre à la couche 4** (1 pot, recharge 15, régime) :
- « au cœur » (peindre le premier cœur non Superbe) : ≈ 1 occasion pour 14,5 poupées, cycle ≈ 29,5 poupées, gain moyen ≈ 106 → **≈ 3,6 pièces / poupée** ;
- « à la couche 4 » (première c4 non Superbe) : 1 pour 5,8 poupées, cycle ≈ 20,8, gain ≈ 66 → **≈ 3,2** ;
- « dès la couche 3 » : ≈ 2,4. Les deux premières sont à 12 % l'une de l'autre : aucune n'est évidente. Avec 2 pots, attendre le cœur gâche moins (avantage au cœur) ; une commande dorée active renverse l'avantage (peindre à la couche 3 : ≈ 4,3, fiche commandes §2.2).
- Valeur par minute (posé) ≈ +3,6 × 16,7 poupées ≈ +60 pièces/min (+19 %).

## 5. Politique du simulateur (`optimale+`) [CODE]
- Peindre si un pot reste et `G_P(d, n)` ≥ **60** (cœur sauf Superbe ; couche 4 sauf Superbe) ; si le pot est plein depuis ≥ 15 poupées, seuil **40** (couche 3). Commande dorée active : peindre à la couche 2 ou 3 si la note de la poupée lisible le permet (table avec commande, fiche commandes §4).
- Chaîne peinte : décisions selon la table peinte. Temps : +0,4 s sur la décision.
- Variantes pour **D1** : `peindre-coeur` (seuil 85, cœur seulement) et `peindre-c4` (couche 4 seulement), sans commandes dorées.

## 6. Avocat du diable
**Objection 1 — « Je garde toujours le pot pour le cœur : c'est évident. »**
Réponse : le cœur non Superbe arrive 1 fois sur ≈ 14,5 poupées, et pendant qu'on attend avec un pot plein, la recharge s'arrête : peindre à la couche 4 rapporte presque autant (3,2 contre 3,6 par poupée), plus souvent, et peindre la couche 4 emmène la peinture au cœur 62 fois sur 100. La commande dorée, à la minute 11, renverse l'ordre. Le critère D1 vérifie que l'écart reste sous 15 %.

**Objection 2 — « J'ai peint, c'était vide : c'est rageant. »**
Réponse : c'est le risque choisi, et le joueur le voit avant (« Vide — 48 % » sur le panneau du cœur). 52 fois sur 100, le cœur peint paie : des pièces × 3 (78 à 156) ou un trésor doré (471 à 786, le plus gros moment du prototype). La loupe permet de réduire le risque en amont (regarder la couche 4 avant de peindre). Le vide peint est traité comme une chute drôle (peinture qui s'écaille), pas comme une punition.

## 7. Comment on saura que ça marche
- **Vitest (core)** : pièces et trésor × 3 en chaîne peinte (Decimal, arrondi) ; poupée intérieure peinte ; prix de vente et amende inchangés ; peinture perdue à la fin de chaîne ; pas de double peinture ; recharge 15 et arrêt quand plein ; `paint` sans pot ou avant 0,25 s sans effet ; état sérialisable.
- **Simulateur** : **D1** gain par poupée de `peindre-coeur` et `peindre-c4` à moins de **15 %** l'un de l'autre (10 000 poupées, régime, 1 pot) ; P6 peinture ≥ +10 % ; gain moyen par pot et pots gâchés (temps plein) imprimés.
- **Testeur** : capture en niveaux de gris : une poupée peinte se distingue d'une non peinte (rayures, badge) ; « × 3 » visible ≥ 12 px ; GIF de 3 s du §1 (graine de démonstration de trésor + peinture au cœur).
- **Question à l'humain** : « Où as-tu peint, et l'as-tu regretté une fois ? » (réussi : il cite un endroit choisi, et le regret ne l'a pas fait arrêter de peindre).
