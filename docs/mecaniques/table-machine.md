# Fiche : la table de la machine (après la porte plaisir)

Auteur : concepteur, 2026-11-07. Origine : idée de l'utilisateur (docs/decisions.md, 2026-11-07).
**Hors prototype** : rien de cette fiche n'est construit avant la porte plaisir (étape 5 de docs/plan.md). Elle fixe l'intention, les règles et les garde-fous ; une fiche de construction (montages de référence, valeurs exactes, tests) sera écrite quand la phase suivante sera planifiée.
Toutes les valeurs sont des **cibles de départ** ; les calculs sont **à la main, non simulés** ; le simulateur fera foi. Valeurs de la boucle de base : celles de la tête de docs/mecaniques/boucle-de-base.md (tapis 3,65 s, trésor 22 %, plongée × 0,82).

## Révision 1 (2026-11-11) — la table-machine devient la branche Atelier de l'arbre (fait foi sur le reste)
Origine : retour de la porte plaisir du 2026-11-08 (docs/decisions.md, point 4 : « la table-machine devient une branche de l'arbre » ; point 6 : poupée manipulable sur une table). Fiche maîtresse : [arbre-de-competences.md](arbre-de-competences.md) (§2 établi, §4.6 branche Atelier). Calculs à la main, non simulés.
- **R1.1 Deux tables, une main.** L'espace principal est désormais l'**établi** (arbre §2.2) : la main y déplace, ouvre, vend, range les poupées, en placement libre. La table-machine se place **entre le tapis et l'établi**. Partout dans cette fiche, « file de 3 et socle de la main » se lit : **socle du bout du tapis + feutre libre et coins de garde de l'établi** (révisé le 2026-11-12, R1.11).
- **R1.2 Pièces = nœuds de l'arbre.** Achat de la table = **T1** (≈ 19:30, posé ; au lieu de ≈ 15, §1 et §7) ; aiguillage note/couche + caisse = T2 ; ouvreur plus rapide = T7 ; agrandissement + 2e entrée + règles « main libre » / « alterner » = T3 ; poste loupe = T4 ; prime × 3 → × 4 = T8 ; désamorceur = T5 ; sortie client = T6. Condition de T1 : Deux mains (M3, ex-« Deuxième poste », R1.11) + pièces. Les pièces posables gardent leur prix **dans** la table (§5), payé en pièces, remboursé à 100 %.
- **R1.3 Arrivée.** La règle de la main ne change pas (arbre §2.4, révisée le 2026-11-12 : la suivante part quand il reste ≤ 1 poupée fermée devant soi, ≥ A = 4,0 s entre deux départs). L'**entrée de la machine** reçoit 1 poupée toutes les 1,5 s (cible) ; la **sortie main** devient la source du socle, avec la même règle (le marteleur ne gagne pas de cadence à la main : M1 tient comme sans machine, arbre §2.2 ter). Une poupée posée sur une case de la machine ne compte pas « devant soi ».
- **R1.4 La main touche la machine.** Geste nouveau : saisir une poupée sur une case de la table-machine et la poser sur l'établi (ou l'inverse). Souris : maintenir le clic et déplacer (arbre §2.3) ; clavier : en mode construction, curseur sur la case + Espace ; manette : curseur + A.
- **R1.11 Correction de l'utilisateur (2026-11-12) : plus de postes.** Placement libre, double-clic pour ouvrir, ouverture en boucle au socle sans déplacer (arbre §2.2 à §2.4). Conséquences ici : condition de T1 = **M3 « Deux mains »** (au lieu de « Deuxième poste »), même place dans l'arbre ; la sortie main pose sa poupée **sur le socle** (ou juste derrière s'il est occupé) ; l'entrée de la machine est une **cible** de l'établi (aimant doux) : y poser une poupée la confie à la machine. Inspiré du ventilateur et du tapis collant de Scritchy Scratchy (guide non officiel, arbre §2.1).
- **R1.5 Manette obligatoire** dès la tranche A (règle d'or 8 ; « manette plus tard » du §6 est remplacé). Construire : B / bouton « Construire » / touche Vue ; poser : Espace / A ; tourner : R en mode construction / Y ; retirer : Suppr / X ; curseur : flèches / croix.
- **R1.6 Pièges dans la machine dès T1** (le problème se voit d'abord) ; le désamorceur (T5) arrive à ≈ 47:00, avec l'objectif « un de tes ouvreurs a été grillé ».
- **R1.7 Sortie étagère** (tranche B) remplacée par la vitrine (V1, à la main) au monde 1 et par le trieur de maisons (T9) et le monteur (T10) au monde 2.
- **R1.8 Prestige** (§5, dernière ligne) : au recul, la table-machine repart à zéro avec l'arbre de l'atelier, sauf avec le nœud permanent **H2 « Plan de montage »** (arbre §6.2).
- **R1.9 Critères T1 à T9** gardés ; leurs paliers T+5, T+15, T+30 se comptent depuis l'achat de T1. Ordre de priorité dans l'ensemble : arbre §10.
- **R1.10 Question ouverte du §11 sur la question 4 de la porte plaisir** : réponse de l'utilisateur, « trop rapide au début » ; la table arrive donc plus tard (≈ 19:30), pas plus tôt.

## 1. Résumé

- **Phrase du joueur** : « Ma machine descend les premières couches et vend ce qui ne vaut pas mon temps ; moi, je n'ouvre que les poupées qui comptent, et le cœur, c'est toujours moi. »
- **Idée directrice** : la ressource rare n'est plus l'argent mais **l'attention de la main**. Les poupées arrivent plus vite que la main ne peut les traiter ; la machine décide **lesquelles méritent la main**. Construire la machine, c'est écrire sa propre stratégie (« jusqu'à quelle couche j'ose », « quelle note je vends ») en règles posées sur une table.
- **Type de nouveauté** : Automatisation (achat de la table), puis Combinaison, Échelle, Information, Risque, Contrainte (§7).
- **Enjeu** : chaque règle posée a un coût d'occasion (une Superbe vendue par la caisse au lieu d'être triplée par la main, un ouvreur qui ose trop et vide des poupées que la main aurait vendues).
- **Arrivée visée** : ~~minute ≈ 15 (après les 15 minutes de l'étape 4)~~ **remplacé le 2026-11-11 : ≈ 19:30, nœud T1 (R1.2)**, dans la fenêtre « première automatisation partielle » (15–30 min) du skill design-incremental.
- **GIF de 3 s** : à gauche, sur la table, une poupée s'ouvre d'un petit « pop », la petite sort et glisse ; un aiguillage envoie une Superbe ●●●●● à la caisse (« +20 ») ; une poupée de couche 4 glisse dans la file de la main. À droite, Espace sur un cœur : la table s'assombrit et s'immobilise, la poupée tremble, « TRÉSOR ».

## 2. Écran

- **Disposition, de gauche à droite = sens du flux** : tapis d'arrivée (bord gauche) → **table** (≈ 40 % de la largeur) → ~~file de 3 et socle de la main (≈ 60 %), avec boutons et panneau « Dedans » inchangés~~ **remplacé le 2026-11-11 : place d'attente et établi de la main (≈ 60 %), gestes de l'arbre §2.3 (R1.1)**.
- **Deux vues** : la zone de la main garde son cadrage et sa plongée (poupée posée ≥ 140 px à chaque couche, critère de l'étape 1) ; la table a sa propre vue, de trois quarts, fixe. Non vérifié : deux vues dans un même canvas avec `WebGLRenderer.setViewport` / `setScissor` de Three.js ; le développeur le vérifie dans la documentation officielle avant la fiche de construction. Repli : une seule caméra plus large et poupée de la main agrandie d'autant.
- **Mode construction** (action `construire`, touche B, bouton « Construire ») : la table passe à ≈ 70 % de la largeur, la main à ≈ 30 % ; **le jeu ne s'arrête pas** (~~la file de la main se remplit, le tapis s'arrête quand elle est pleine, comme aujourd'hui~~ **remplacé le 2026-11-11 : une poupée attend au bout du tapis, la table-machine se bloque derrière elle**, R1.3 : rien n'est perdu). Construire coûte donc un peu de temps de main : c'est voulu, construire reste court.
- **Lecture de la table** : on ne lit pas chaque poupée de la table, on lit les **règles**. Chaque aiguillage porte sa règle en icône + texte (« ●●●●● → », « couche ≥ 4 → », ≥ 12 px) ; chaque ouvreur son réglage (« ose jusqu'à 3 ») ; sorties marquées par des flèches. Une pièce bloquée s'arrête et montre une icône « pause » (jamais la couleur seule).

## 3. Les pièces

Seule matière qui circule : **la poupée** (et les pièces d'argent qui volent au compteur). Aucune recette, aucun produit intermédiaire, aucune ressource à transporter. Grille à cases carrées ; une pièce occupe une case ; 4 orientations ; une poupée par case au plus.

### Tranche A (le minimum jouable, minutes T à T+8)

| Pièce | Ce qu'elle fait | Réglage | Durée de départ |
|---|---|---|---|
| **Entrée** (fixe, bord gauche) | reçoit les poupées du tapis d'arrivée ; bloquée → le tapis s'arrête (règle actuelle de la file) | — | — |
| **Sortie main** (fixe, bord droit) | verse dans la file de 3 du socle ; file pleine → bloquée | — | — |
| **Tapis** | avance une poupée d'une case dans sa direction | direction | 0,5 s par case |
| **Ouvreur** | ouvre la poupée reçue, puis la poupée intérieure, tant que la couche ≤ son réglage ; pièces → compteur ; vide → rien ; sinon il **sort la poupée intérieure** par sa face de sortie. **N'ouvre jamais le cœur** (réglage maximal : 4) | « ose jusqu'à la couche N », N = 1 à 4 (amélioration 8 du concept) | 0,6 s par ouverture |
| **Aiguillage** | une entrée, deux sorties (tout droit / côté) ; envoie sur le côté les poupées qui remplissent sa règle | règle choisie dans une liste courte (ci-dessous) | 0,25 s |
| **Caisse** | vend la poupée reçue à son prix affiché (sans prime de la main) | — | 0,3 s |

**Règles d'aiguillage** (débloquées dans l'ordre) : « note ≥ k » (T+4) · « couche ≥ k » (T+4) · « main libre » : côté si la file de la main a une place, sinon tout droit (T+8) · « alterner » : une sur deux de chaque côté, pour mettre deux ouvreurs en parallèle (T+8).

**Prime de la main** (règle, pas une pièce) : dès l'achat de la table, **tout ce qui se gagne à la main vaut × 3** (ventes, pièces, trésor). Comme la vente et l'ouverture à la main sont multipliées toutes les deux, **aucun seuil vendre / ouvrir de la boucle de base ne bouge** (le choix à la main reste celui qu'on a appris). Elle s'améliore ensuite (amélioration « chiffres »).
Pourquoi : sans elle, une machine bien réglée (ouvreurs + caisse qui vend les bons cœurs) joue presque aussi bien que la main, qui devient inutile. Calcul à la main, non simulé : si s est la part de la valeur qui passe par la main, le rapport « machine seule / machine + main » vaut ≈ 1 / (1 + (M − 1) × s). Avec M = 2 il faudrait s ≥ 1 (impossible) pour atteindre 0,5 ; avec M = 3, s ≥ 0,5. En envoyant à la main toutes les poupées de couche ≥ 4 qui sortent d'une machine « ouvre tout sauf les Superbes jusqu'à la couche 3 », s ≈ 0,52 (≈ 0,19 poupée de couche 4 par poupée livrée, soit 0,9 × 0,65 × 0,9 × 0,65 × 0,9 × 0,62 ; × ≈ 53 de valeur moyenne d'une poupée de couche 4 jouée de façon optimale ; sur ≈ 19,2 par poupée livrée) : rapport ≈ 1 / (1 + 2 × 0,52) ≈ 0,49. Marge mince : on néglige ici la perte de la machine seule sur les cœurs qu'elle doit vendre, ce qui joue en faveur du critère. D'où M = 3 de départ.

### Tranche B (minutes T+8 à T+25)

| Pièce | Ce qu'elle fait | Lien avec le concept |
|---|---|---|
| **Agrandissement** (achat, pas une pièce) | ajoute une colonne ou une rangée (§5) | Échelle |
| **2e entrée** | un second tapis d'arrivée entre par le haut de la table : plus de poupées que la main n'en traitera jamais | Échelle |
| **Poste loupe** | regarde le contenu **immédiat** de la poupée qui passe et le pose dessus en pastille (« vide », « pièces », « poupée ») ; l'aiguillage gagne la règle « dedans : … ». **Ne voit jamais l'intérieur d'un cœur** (le trésor reste une surprise) | amélioration 1 (loupe) |
| **Pièges dans la machine** | un ouvreur qui ouvre une poupée piégée est **grillé 15 s** (fumée, arrêt, la file se bloque derrière lui) ; **désamorceur** : poste qui rend la poupée sûre, lent (2 s) | amélioration 2, piège de l'étape 4 |
| **Sortie client** | une commande affichée (« une Très belle de couche 3 ») ; la poupée qui l'atteint paie × 4 ; nouvelle commande ensuite | amélioration 5 (commandes) |
| **Sortie étagère** | pose la poupée dans la collection au lieu de la vendre | amélioration 3 (séries) |

**Restent à la main, jamais à la machine** : ouvrir le cœur ; la peinture dorée (amélioration 6 : on marque avant d'ouvrir, c'est un geste d'anticipation) ; les poupées maudites (amélioration 7 : le malus se décide en connaissance de cause) ; la poupée géante (amélioration 9, la table s'arrête pendant le boss). Ces gestes gardent la main au centre.

**Plafond de complexité** : au plus **7 sortes de pièces posables** sur toute la partie (tapis, ouvreur, aiguillage, caisse, poste loupe, désamorceur, sorties spéciales comptées comme une) et **24 cases** au maximum.

## 4. Comment la table garde le suspense de l'ouverture

1. **Le cœur ne s'ouvre qu'à la main.** L'ouvreur plafonne à la couche 4 ; le trésor ne sort jamais de la machine. Une caisse peut vendre un cœur : c'est le choix « vendre » fait d'avance, sans suspense volé.
2. **La machine trie et prépare, la main ouvre.** Elle fait les décisions faciles (couches 1 à 3, où la boucle de base dit « ouvre tout sauf la Superbe ») et envoie à la main les décisions dures (couche 4, cœur, cas serrés). La part des décisions de la main qui sont « dures » monte (critère T3).
3. **Deux échelles d'ouverture.** Sur la table : poupées ≈ 40 px, « pop » de 0,6 s, son 12 dB plus bas que la main (valeur dans `src/data/`, mesurée par l'ingénieur son), pas de texte de résultat, pas de tremblement. À la main : l'ouverture complète de la boucle de base, inchangée. Le GIF montre la différence.
4. **La table retient son souffle.** Quand la main ouvre un **cœur**, la logique de la table s'arrête et sa vue s'assombrit de 30 %, de l'appui sur Ouvrir à la fin du résultat (≈ 1,0 s, ≈ 2,4 s pour un trésor). Coût calculé à la main : avec ≈ 1 cœur par minute à la main, ≈ 2 % du temps de la table. Si la main reçoit plus de cœurs (critère T4), à remesurer.
5. **La main vaut plus** (prime × 3) : la question devient « qu'est-ce qui mérite ma main ? », qui ramène l'œil sur le socle.
6. **Plongée** : quand la main descend, la caméra de la main plonge (étape 1) ; la table reste dans sa vue, immobile en périphérie.

## 5. Comment la table s'agrandit

- **Achat de la table** (~~T ≈ min 15~~ **T ≈ 19:30, nœud T1, remplacé le 2026-11-11**), coût de départ ≈ 3 minutes de revenu à ce moment. Elle arrive **déjà montée** sur 3 × 2 cases : rangée du haut `Tapis → Ouvreur (ose jusqu'à 3) → Tapis`, reliée à l'Entrée à gauche et à la Sortie main à droite (ports fixes, hors cases) ; rangée du bas vide. Elle travaille dès la première seconde : le joueur voit ce qu'elle fait avant de toucher à quoi que ce soit.
- ~~En même temps, **le tapis d'arrivée accélère** : 3,65 s → 1,5 s (cible de départ).~~ **Remplacé le 2026-11-11 (R1.3)** : l'**entrée de la machine** reçoit 1 poupée / 1,5 s ; la main garde sa règle (une place d'attente, au plus une poupée toutes les A secondes). Sans ce débit, la machine n'aurait rien à faire.
- **Agrandissement** : + 1 colonne ou + 1 rangée au choix, coût géométrique `base × 1,7^n` (base ≈ 2 minutes de revenu), de 3 × 2 à **6 × 4** au plus. Visible : une planche glisse et s'emboîte (Échelle).
- **Pièces** : tapis presque gratuit (≈ 0,05 min de revenu) ; ouvreur ≈ 1 min, × 1,5 par ouvreur supplémentaire ; aiguillage ≈ 0,75 min ; caisse ≈ 0,5 min ; poste loupe ≈ 2 min. **Retirer une pièce rembourse 100 %** : essayer ne coûte rien.
- **Prestige** (**remplacé le 2026-11-11 par R1.8** : la table repart à zéro, sauf nœud H2) ~~(proposition, à trancher dans la fiche du prestige) : la table garde sa taille et son montage~~ ; la prime de la main repart à × 3 ; chaque prestige débloque une pièce ou une règle d'aiguillage (règle du skill : chaque prestige débloque une nouveauté « façon de jouer »).

## 6. Règles pour le core (intention, à préciser dans la fiche de construction)

- Logique de la table dans `core/`, à pas fixe (20 ticks/s), sans affichage, utilisée telle quelle par le simulateur.
- **Mouvement synchrone** : chaque tick, les déplacements se décident sur l'état du début du tick ; conflit sur une case → priorité à la poupée venant de gauche, puis du haut. Résultat indépendant de l'ordre de parcours des cases.
- Une poupée ouverte par la machine suit **la même chaîne** `(graine, numéro de livraison)` que si la main l'ouvrait : la machine ne change pas le hasard.
- **Contre-pression** : une pièce dont la sortie est occupée attend ; jusqu'à l'Entrée, puis le tapis d'arrivée s'arrête. Rien n'est jamais détruit par un blocage.
- Montage, réglages et contenu des cases dans la sauvegarde (versionnée, avec migration).
- Toutes les durées, coûts, primes, tailles dans `src/data/`.
- Commandes : `construire`, `poser`, `tourner`, `retirer`, `déplacer le curseur` (souris, clavier ; ~~manette plus tard~~ **manette obligatoire, remplacé le 2026-11-11 : R1.5**), règle d'or 8.

## 7. Règle des 5 minutes (piste de la table, minutes visées)

**Remplacé le 2026-11-11** : la chronologie qui fait foi est celle de l'arbre (arbre-de-competences.md §5, T1 ≈ 19:30, T6 ≈ 52:00) ; le tableau ci-dessous reste comme intention d'ordre.

T = achat de la table (~~≈ 15~~ ≈ 19:30). Les nouveautés de l'étape 4 et des autres améliorations du concept s'intercalent : la fiche de la phase suivante vérifiera qu'aucune paire consécutive n'a le même type sur l'ensemble des pistes.

| Minute | Nouveauté « façon de jouer » | Type |
|---|---|---|
| T ≈ 15 | table montée, ouvreur réglable, prime de la main, tapis plus rapide | Automatisation |
| T+4 ≈ 19 | aiguillage (note, couche) et caisse : « ma machine ouvre mes Superbes, je les fais vendre » | Combinaison |
| T+8 ≈ 23 | agrandissement, 2e entrée, règles « main libre » et « alterner » | Échelle |
| T+12 ≈ 27 | poste loupe et règle « dedans : … » | Information |
| T+16 ≈ 31 | pièges dans la machine, désamorceur | Risque |
| T+20 ≈ 35 | sortie client (commandes) | Contrainte |
| T+25 ≈ 40 | sortie étagère (séries) ; puis prestige (45–90 min) | Collection |

Écart maximal entre deux nouveautés de la piste : 5 min (T+20 → T+25). Les améliorations « chiffres » (vitesse des ouvreurs, prime de la main, coût des pièces) remplissent les intervalles.

## 8. Avocat du diable

**Objection 1 — « Une fois la machine réglée, je la regarde tourner : c'est un idle, plus un jeu actif. »**
Réponse : la main reste la meilleure source de revenu par construction (prime × 3, cœur réservé) : critère T1, machine seule ≤ 0,5 × machine + main. Et le flux de poupées dépasse toujours la capacité de la main (2e entrée) : il y a toujours une poupée qui attend d'être jouée. Si T1 échoue au simulateur, on monte la prime, on ne retire pas la règle.

**Objection 2 — « Deux jeux à moitié : je construis ou j'ouvre, et construire me sort du suspense. »**
Réponse : les pièces ne sont que les décisions de la main écrites en règles (« jusqu'à quelle couche », « quelle note »), avec le même vocabulaire (couche, note, dedans). Construire, c'est appliquer ce qu'on a appris à la main ; on n'apprend rien d'étranger. Le mode construction ne met pas le jeu en pause mais ne fait rien perdre ; on y passe quelques secondes (critère T8 : ≤ 15 % du temps).

**Objection 3 — « Il y aura un montage parfait, copié d'un guide, et plus rien à décider. »**
Réponse : la table est petite (≤ 24 cases) et les besoins se contredisent (une case pour une loupe ou pour un 2e ouvreur ?) ; les pièges, les commandes et la 2e entrée changent le flux, donc le bon montage, toutes les 4 à 5 minutes. Critère T6 : au moins 2 montages de référence différents à moins de 5 % du meilleur.

## 9. Critères mesurables au simulateur (pour plus tard)

Le simulateur joue des **montages de référence** écrits à la main dans la fiche de construction (pas d'optimiseur de montage), à trois paliers (T+5, T+15, T+30), avec une main simulée à 0,8 s par décision (modèle de l'étape 1) et la stratégie optimale à la main.

| # | Critère | Cible de départ |
|---|---|---|
| T1 | **La main compte** : revenu par minute « machine seule, main absente » ≤ **0,5** × « machine + main optimale », à chaque palier | ≈ 0,49 attendu à T+5 (calcul à la main, §3) : à risque, levier = prime |
| T2 | **La machine compte** : « main seule, sans table » ≤ **0,6** × « main + meilleur montage » à T+15 | levier = vitesse du tapis d'arrivée |
| T3 | **Le suspense se concentre** : part des décisions de la main à la couche ≥ 4 ≥ **40 %** à T+15 | étape 1 : ≈ (0,19 + 0,077) / 2,19 ≈ 12 % (calcul à la main) |
| T4 | **Trésor plus présent** : ≤ **5 min** de jeu par trésor à T+15 (étape 1 : ≈ 9) | sans descendre sous 2 min (sinon il n'est plus rare) |
| T5 | **Pas rectiligne** : le meilleur montage contient ≥ 1 aiguillage ; le montage en ligne droite (sans aiguillage) ≤ **0,85** × le meilleur | |
| T6 | **Pas de montage unique** : à T+30, ≥ 2 montages de pièces différentes à moins de **5 %** du meilleur | |
| T7 | **Pas d'attente morte** : socle vide ≤ **5 %** du temps (main optimale, meilleur montage) | critère 7 de l'étape 1 conservé |
| T8 | **Construire reste court** (test humain, compteur local) : temps en mode construction ≤ **15 %** de la session ; 1re pose utile ≤ **60 s** après le déblocage de chaque pièce | |
| T9 | **Taille de la machine** : le meilleur montage à T+30 utilise ≤ **15** pièces | |

Ordre de priorité en cas de conflit : T1 > T7 > T3 > T2 > T5 > T4 > T6 > T9.

**Tests Vitest (pour la fiche de construction)** : ouvreur qui n'ouvre jamais le cœur ; même chaîne de contenu à la main et à la machine pour une même livraison ; contre-pression sans perte ; mouvement synchrone indépendant de l'ordre de parcours ; prime × 3 qui ne change aucun seuil de la table optimale ; retrait remboursé à 100 % ; sauvegarde du montage relue à l'identique.

**Testeur** : poupée de la main ≥ 140 px à chaque couche avec la table affichée ; case de la table ≥ **56 px** à 6 × 4 en vue normale ; textes des règles ≥ 12 px ; images/s avec 24 cases pleines (seuil de la règle d'or 7) ; GIF de 3 s du §1.

**Questions à l'humain** (après 10 minutes avec la table) : « Regardais-tu plus la table ou la poupée ? » (réussi : la poupée, ou « les deux, mais j'ouvrais moi-même les cœurs ») · « Qu'as-tu changé dans ta machine, et pourquoi ? » (réussi : une raison liée à la note, la couche ou la main) · « Ça te rappelle Clatterworks ? » (réussi : non).

## 10. Risques

Chaque risque : parade, puis **signal d'alarme mesurable** (s'il se déclenche, la mécanique revient au concepteur avant d'aller plus loin).

### R1. Le plaisir d'ouvrir à la main se dilue (le plus grave)
- Danger : la machine fait le jeu, le joueur regarde ; le test de la porte plaisir porte justement sur l'ouverture.
- Parade : cœur réservé à la main ; prime × 3 ; la table retient son souffle ; ouvertures de la table petites et discrètes ; flux toujours supérieur à la capacité de la main.
- Signal : T1 > 0,5 ou T3 < 40 % au simulateur ; décisions de la main < **8 par minute** en jeu (testeur, partie de 5 min avec le meilleur montage ; étape 1 ≈ 16 poupées par minute) ; réponse humaine « je regardais la table ».

### R2. Complexité et temps d'apprentissage (incrémental court et actif)
- Danger : un mini-Satisfactory demande des heures d'apprentissage et de réglage ; le jeu dure 3 à 6 h.
- Parade : une seule matière (la poupée), aucune recette ; ≤ 7 sortes de pièces, ≤ 24 cases ; table livrée montée et qui marche ; une pièce nouvelle à la fois, toutes les ≈ 4 min ; retrait remboursé 100 % ; 4 orientations, pas de diagonale, pas de hauteur ; vocabulaire de la main (note, couche, dedans).
- Signal : T8 dépassé (> 15 % du temps à construire, ou 1re pose utile > 60 s) ; T9 dépassé (> 15 pièces) ; humain incapable de dire ce que fait une pièce après l'avoir posée.

### R3. Ressemblance avec Clatterworks (machine à bille Rube Goldberg, jugée « rectiligne »)
- Ce qu'on sait (docs/memoire-coordination.md) : machine de Rube Goldberg en 3D, objets qui s'enchaînent, caméra libre ; jugée « rectiligne » par l'utilisateur. Non vérifié : ce que « rectiligne » visait exactement (machine en ligne, ou progression sans vrai choix) ; à demander à l'utilisateur. La fiche se protège des deux.
- **Ce qui doit différer, précisément** :
  1. **Le spectacle est la poupée, pas la machine.** Clatterworks montrait la machine ; ici la machine est au service d'une ouverture à la main, plus grande à l'écran et seule à porter le trésor.
  2. **Un flux, pas une chaîne.** Des dizaines de poupées circulent en même temps ; pas un objet unique qui déclenche une suite d'événements.
  3. **Des règles, pas de la physique.** Grille, ticks fixes, aucune trajectoire, aucun réglage de position au millimètre, aucune caméra libre sur la table.
  4. **Des branches obligatoires.** Le flux se divise (aiguillages) selon ce que le joueur voit sur la poupée ; un montage en ligne droite est battu (T5).
  5. **Une progression qui bifurque.** Plusieurs montages valables (T6) et des événements qui forcent à remonter la machine (pièges, commandes, 2e entrée).
- Signal : T5 ou T6 en échec ; réponse « oui » à « Ça te rappelle Clatterworks ? ».

### R4. Coût de développement
- Danger : grille et flux dans le core, pose des pièces, deux vues, montages au simulateur, sauvegarde : la plus grosse mécanique du jeu, pour un jeu à 4,99–6,99 €.
- Parade : construire en **deux tranches**. Tranche A seule d'abord (table 3 × 2 fixe, tapis, ouvreur, aiguillage note/couche, caisse, prime), avec sa propre question à l'humain, avant toute pièce de la tranche B. Réutiliser le tapis, la file et le socle existants. Pas de recherche de chemin, pas d'optimiseur de montage (montages de référence écrits à la main).
- Signal : tranche A > **3 étapes** de docs/plan.md, ou > 3 allers-retours développeur ↔ testeur sur une même étape (limite du circuit) ; images/s sous le seuil de la règle d'or 7 avec 24 cases pleines.

### R5. Lisibilité de l'écran partagé
- Danger : la poupée de la main rapetisse (cible ≥ 140 px de l'étape 1), la table bouge dans le coin de l'œil pendant le suspense, la table se lit mal en petit (GIF de téléphone).
- Parade : deux vues, la main garde son cadrage ; table assombrie et immobile pendant l'ouverture d'un cœur ; on lit les règles, pas les poupées de la table ; mode construction qui agrandit la table seulement quand on construit.
- Signal : poupée de la main < 140 px à une couche, case < 56 px, texte < 12 px (testeur) ; humain « distrait pendant une ouverture » ; GIF de 3 s où l'on ne comprend pas, sans texte, ce que fait la table (question du joueur-critique).

## 11. Questions ouvertes (pour le chef de projet)

- **Fondation « l'enjeu est au cœur de chaque ouverture »** : les ouvertures de la table n'ont pas de suspense au moment où elles se font (l'enjeu est dans le réglage choisi d'avance). Proposition : lire la fondation comme « chaque ouverture à la main ». Décision réservée à l'utilisateur (section Fondations).
- **Fondation « court et actif »** : tenue par les plafonds (R2) et T1 ; à confirmer au test humain.
- ~~Lien avec la question 4 de la porte plaisir (« L'arrivée des poupées est-elle trop lente ou trop plate ? ») : si la réponse est « trop plate », la table peut arriver plus tôt (T ≈ 8–10) ; sinon T ≈ 15.~~ **Répondu, remplacé le 2026-11-11 (R1.10)** : arrivée jugée trop rapide au début ; T ≈ 19:30.
