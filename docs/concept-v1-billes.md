# Concept – Clatterworks (nom provisoire)

## En bref

Une tour-machine à billes qui grandit vers le ciel. Chaque étage est un petit circuit construit sur une grille vue de dessus ; ensemble, ils forment une tour 3D où des milliers de billes dévalent, prennent de la valeur et déclenchent des réactions en chaîne. Quand la tour plafonne, on la fait s'effondrer (prestige) pour reconstruire plus grand.

- Pitch Steam : « Construis une tour-machine à billes. Chaque étage les rend plus précieuses. Puis fais tout s'effondrer. »
- Format : 4 à 6 h, 4,99–5,99 €, une vraie fin, mode infini optionnel.
- Fantasme : être l'inventeur d'une machine absurde et magnifique, unique.

## Les 4 piliers (toute idée qui n'en sert aucun est coupée)

1. **La hauteur, c'est de l'énergie** : plus d'étages = plus de valeur par trajet, mais trajet plus long et ascenseur saturé.
2. **Construire simple, regarder spectaculaire** : construction en 2D sur une grille par étage, spectacle en 3D.
3. **Réactions en chaîne** : des déclencheurs (cloches, dominos, leviers) réagissent aux impacts.
4. **L'Effondrement** : le prestige est un moment de spectacle et un mini-jeu.

## La tour

- Pile d'étages. Billes : distributeur (haut) → étages → collecteur (bas, encaisse) → ascenseur (remonte).
- Étage = grille vue de dessus, 3×3 au départ, jusqu'à 6×6. Entrée et sortie à positions fixes.
- Rails et virages sont réversibles (traversables dans les deux sens) ; les pièces à effet (anneau, diviseur…) ont une entrée et une sortie. Toutes se tournent d'un clic et s'aimantent.
- Circuit incomplet : les billes tombent à l'étage suivant sans gain (jamais bloquant).
- Copier-coller d'étage disponible dès le début.
- Clic sur un étage = mode édition (vue de dessus) ; dézoom = vue 3D.
- Leviers d'arbitrage : construire un étage / acheter des billes / améliorer l'ascenseur / optimiser un étage.
- Le goulot d'ascenseur existe dans les tycoons mobiles (Idle Miner Tycoon) : mécanisme éprouvé. L'originalité est ailleurs (billes 3D, puzzle par étage, déclencheurs, Effondrement).

## Billes et matériaux

| Matériau | Valeur  | Obtenu par                    |
| -------- | ------- | ----------------------------- |
| Bronze   | 0,4     | Achat                         |
| Argent   | 4,8     | Fusion de 10 bronzes          |
| Or       | 57,6    | Fusion de 10 argents          |
| Cristal  | 691,2   | Fusion de 10 ors (ère 2)      |
| Plasma   | 8 294,4 | Fusion de 10 cristaux (ère 4) |

Fusion : garde la valeur + 20 %, divise par 10 la charge de l'ascenseur. Chaque matériau a un motif et un éclat distincts (daltonisme).

## Pièces de l'ère 1

| Pièce             | Effet                                      | Contrepartie                             |
| ----------------- | ------------------------------------------ | ---------------------------------------- |
| Rail / virage     | Transporte                                 | –                                        |
| Anneau doré       | Valeur × 1,5 par passage                   | Capacité limitée (billes/s), améliorable |
| Diviseur          | 1 bille → 2 à 60 % (× 1,2 au total)        | Double la charge de l'ascenseur          |
| Fusionneur        | 10 billes → 1 du matériau supérieur        | Attend 10 billes, ralentit le flux       |
| Accélérateur      | Vitesse + 50 % sur les cases suivantes     | Prend une case                           |
| Entonnoir à clous | Vraie physique : × 1, × 2 ou × 5 au hasard | Aléatoire, débit faible                  |

Déclencheurs : **Cloche** (jauge pleine → étage × 2 pendant 10 s) ; **Dominos** (50 impacts → salve de 20 billes bonus) ; **Levier** (impact d'une bille en or → raccourci qui saute un étage 30 s).

Bonus de chaîne : + 5 % par type de pièce différent traversé à la suite sur un étage.
Bille comète : toutes les 3–5 min, une bille lumineuse ; clic = bonus aléatoire (revenu × 7 pendant 30 s, salve, déclencheurs activés).

## Économie

- Monnaies : **pièces** (par partie) et **plans** (prestige, permanents).
- revenu/s = débit × valeur moyenne par trajet
- débit = min(billes / temps de cycle, capacité ascenseur, capacité de la pièce la plus lente)
- coût_n = base × r^n

| Achat                  | Base           | r    |
| ---------------------- | -------------- | ---- |
| Bille                  | 10             | 1,15 |
| Niveau d'ascenseur     | 100            | 1,25 |
| Pièce (par exemplaire) | selon la pièce | 1,15 |
| Agrandir la grille     | 2 000          | 4    |
| Nouvel étage           | 150            | 6    |

- Plans = floor(sqrt(meilleur revenu/s / 10 000)) × (1 + score d'Effondrement [0–0,5]) ; commande réussie : + 30 %.
- Plans achètent : nouvelles pièces, + % valeur, étages de départ, reconstruction auto des étages copiés, ascenseur auto, hors ligne plus long.
- Hors ligne : revenu/s × temps × 50 %, plafond 2 h (jusqu'à 12 h et 100 % avec les plans).
- Grands nombres : break_eternity.js partout. Affichage « 1,23 M », notation scientifique en option.
- Chaque achat affiche son effet exact avant confirmation (« + 18 % de revenu »).

## Prestige et structure

**Effondrement** : dès 8 étages ou un palier de revenu. La tour se brise, les billes tombent en vraie physique ; 15 s pour attraper l'avalanche avec un entonnoir à la souris → + 0 à + 50 % de plans. Mode auto à + 25 % après 3 Effondrements. Ralenti caméra (moment pour les GIFs).

**Commandes** : une commande optionnelle par partie (« l'or avec 5 étages max », « 1 M sans diviseur ») → + 30 % de plans.

| Ère         | Ambiance            | Règle qui change                                                                                      | Pièces                                        | Durée         |
| ----------- | ------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------- |
| 1. Atelier  | Bois, laiton, lampe | Bases et déclencheurs                                                                                 | Anneau, diviseur, fusionneur, cloche, dominos | 0–1 h 15      |
| 2. Fonderie | Métal, braises      | Billes chauffées valent plus mais refroidissent pendant le trajet → tours compactes                   | Four, aimant, tapis                           | 1 h 15–2 h 30 |
| 3. Horloge  | Cathédrale-horloge  | Portes en rythme : régler la longueur des circuits (puzzle, pas réflexes) ; la tour joue une mélodie  | Porte rythmique, carillon                     | 2 h 30–4 h    |
| 4. Orbite   | Station spatiale    | Faible gravité : ascenseur presque gratuit, mais billes lentes → le goulot devient le temps de trajet | Trampoline, champ de gravité                  | 4 h–5 h 15    |

Finale « Singularité » (~30 min) : la tour atteint un trou noir, dernier Effondrement inversé, crédits, mode infini.
Chaque ère terminée = multiplicateur permanent. Plan de secours : 3 ères (Atelier, Fonderie, Orbite) + finale.

## Première heure (rythme cible)

0:00 un rail, une bille, clic pour lâcher · 0:30 distributeur auto · 1:30 anneau · 3:00 étage 2, premier dézoom · 5:00 ascenseur saturé · 8:00 diviseur · 12:00 fusionneur, billes d'argent · 18:00 cloche et dominos · 25:00 premier Effondrement · 30:00 premiers plans · 45:00 entonnoir, 2e Effondrement (fin de la démo) · 60:00 teaser Fonderie.
À 2 h de jeu, le joueur doit être dans l'ère 2 (fenêtre de remboursement Steam).

## Direction artistique et son

- Atelier d'inventeur chaleureux : bois, laiton, verre, lumière dorée ; billes brillantes avec traînée. Palette propre à chaque ère.
- 3D stylisée faite surtout de formes générées par le code. Aucun visuel ni son généré par IA. Décors d'appoint : Kenney, Quaternius.
- Son : cliquetis, roulements, cloches accordées sur une gamme ; mixage dynamique pour des centaines de billes ; musique calme libre de droits (streamers).
- Caméra : rotation lente auto, dézooms scénarisés, mode photo/cinéma.
- Mode tour de bureau : fenêtre étroite, transparente, toujours au premier plan (sinon mise à jour après la sortie).

## Qualité et performances (non négociable)

- Limite d'images réglable (30/60/illimité) ; fenêtre inactive : 10 images/s ; réduite : aucun rendu, économie seule. Objectif < 2 % de CPU réduite.
- Détection de puissance au premier lancement, préréglages, résolution de rendu réglable, GPU dédié demandé.
- Cibles : minimum puce intégrée récente (Iris Xe, 680M), 8 Go, 30 i/s en bas 1080p ; recommandé GTX 1060, 60 i/s ; Steam Deck 1280×800, 30–60 i/s.
- Steam Deck « Vérifié » visé : texte ≥ 12 px en 800p, jouable entièrement à la manette, bons boutons affichés.
- Sauvegarde sûre (fichier temporaire puis remplacement), copies de secours, Steam Cloud.
- Options : graphismes, volumes séparés, son coupé hors focus, taille du texte, daltonisme, réduction des mouvements et des flashs, touches réassignables, format des nombres, langue.
- Jamais de pop-up de demande d'avis. Pas d'attente forcée de plus de quelques minutes.

## Ce qu'on ne fait pas

Placement libre en 3D, multijoueur, microtransactions, pubs, mondes aléatoires, histoire et dialogues, mobile, éditeur/Workshop au lancement.
Après la sortie si ça marche : Workshop de plans d'étages, bac à sable, ère supplémentaire.

## À valider au prototype

Billes sur rails assez vivantes ? Grille amusante ou trop casse-tête ? Règle de la hauteur comprise sans tutoriel ? 5 000 billes à 60 i/s (30 sur puce intégrée) ? Effondrement satisfaisant ? Lancement sur Steam Deck via Proton ?
