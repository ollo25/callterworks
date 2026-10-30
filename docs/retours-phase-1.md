# Retours de la revue de fin de phase 1

## Notes brutes de l'utilisateur (2026-10-27, texte d'origine)

> la transition entre les etages est pas logique, genre les carres sont alligné (etage), et quand ca change d'etage, ca tombe par le bord, et vu que les carres sont parfaitement alligné, logiquement la bille devrait tomber dans le vide.
> Je comprends pas trp les upgrades, type ameliorer l'ascenseur, et c pas assez visuel ce qu'il se passe, je comprends pas le role des anneaux dorée, ni le fait de mettre des chemins sur les etages.
> Pareil la limite de bille avec espace est frustante je pense, je sais pas comment elle marche déjà, pourquoi elle est limité, si je peux l'upgrade ou non. Je ne comprends pas non plus l'upgrade capacité des anneaux
>
> J'ai aussi trouvé un bug, quand je pred place une case et apres je relis le chemin, parfois la case pre posé est dans le mv sens et je ne peux pas le savoir, du coup visuellement c lié mais la bille tombe au milieu du chemin.
>
> Et puis meme je ne comprends pas quel etage est affecté par le agrandir l'etage, la par exemple, c'est uniquement l'etage 3 que j'ai up 2x de suite
>
> Pareil le diviseur j'ai rien compris a comment ca marchait, parfois ca tranverse, parfois ca fait comme si y'avait rien et ca traverse le sol jsp quoi (encore surement le meme probleme que pour le sens des blocs), mais meme en dehors de ca j'ai pas compris le principe de ce bloc
>
> coté fps ca a l'air d'aller, et le son est un peu repetitif mais c pas le probleme je pense

## Analyse

Constat principal : **le jeu ne montre pas ce qui se passe.** Presque tous les problèmes touchent le pilier 2 (« construire simple, regarder spectaculaire »), pas les fondations. Le plaisir du concept ne peut pas encore être jugé : l'utilisateur n'a pas pu comprendre le rôle de l'anneau, du diviseur ni des chemins.

| #   | Problème                                                                                             | Type                          | Piste                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Passage d'un étage à l'autre illogique : la bille sort par le bord alors que les étages sont alignés | Cohérence visuelle            | Liaison visible entre la sortie d'un étage et l'entrée du suivant (trou, tube ou goulotte), aucune bille qui « tombe dans le vide » sans raison                                              |
| 2   | Rôle des chemins et de l'anneau incompris                                                            | Retour d'information          | Montrer la valeur : chiffre qui apparaît sur la bille (« ×1,5 »), couleur ou éclat qui change après l'anneau, pièces qui jaillissent au collecteur avec leur montant, revenu de chaque étage |
| 3   | Pièce posée dans le mauvais sens invisible (bug : circuit visuellement lié, bille qui tombe)         | Bug + lisibilité              | Sens visible sur chaque pièce (flèche) ; case où le circuit casse surlignée en rouge ; envisager l'orientation automatique des pièces le long du chemin                                      |
| 4   | Diviseur incompris, comportement incohérent                                                          | Lisibilité + même cause que 3 | Corriger le sens ; montrer la bille qui se sépare en deux, chacune moins brillante                                                                                                           |
| 5   | Améliorations incomprises (ascenseur, capacité des anneaux)                                          | Interface                     | Chaque achat explique ce qu'il fait en une phrase et le montre (l'ascenseur saturé visible : file d'attente de billes)                                                                       |
| 6   | « Agrandir » : on ne sait pas quel étage est touché                                                  | Interface                     | Surligner l'étage visé avant l'achat, ou choisir l'étage                                                                                                                                     |
| 7   | Limite de billes lâchées avec Espace frustrante et incomprise (BONUS_BALLS_MAX = 5)                  | Design                        | Rendre la règle visible (compteur) ou supprimer la limite si rien ne la justifie                                                                                                             |
| 8   | Son répétitif                                                                                        | Mineur                        | Variations de hauteur et de timbre ; pas prioritaire                                                                                                                                         |
| —   | Performances                                                                                         | OK                            | Rien à faire                                                                                                                                                                                 |

## Conséquence pour le test joueurs

Faire le test avec 3 personnes **maintenant** reproduirait ces mêmes incompréhensions et ne mesurerait pas le plaisir du concept. Le test est reporté après les étapes 15 à 18 (lisibilité).

## Revue phase 1b (2026-10-28, texte d'origine)

> en fait c tjr incomprehensible sur certain point, genre je sais pas si c que le premier arc qui duplique ou augmente le lvl de la bille, c quoi l'interet de garder la bille sur un etage plus longtemps, ca apporte quoi, il faut rajouter des mecas, de nouveau bloc, un truc de vrai machine de (j'ai oublié le nom mais les machines inutiles), pousser le delire jusqu'au bout, a moins que ct deja prevu jsp

### Analyse

- Confusion anneau / diviseur : on ne sait pas lequel multiplie la valeur et lequel duplique la bille.
- **Problème de design** : un chemin plus long n'est qu'une pénalité (trajet plus lent, donc moins de revenu). Rien ne récompense un circuit long ou varié, ce qui contredit l'esprit « machine de Rube Goldberg » et le pilier 3 (réactions en chaîne).
- Le pilier 3 est prévu dans docs/concept.md (cloche, dominos, levier, entonnoir à clous, accélérateur, fusionneur, bonus de chaîne) mais absent du prototype. Le prototype est trop mince pour juger le plaisir du concept.
- Le bonus de chaîne du concept (+5 % par type de pièce différent) plafonne à +20 % avec 4 pièces : probablement insuffisant face au temps perdu. À vérifier au simulateur.

