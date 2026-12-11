# Fiche de construction de l'étape 9 — vitrine, oreille fine, carrefours, maudites, collectionneur

Auteur : concepteur, 2026-11-13. Étape 9 de docs/plan.md. Complète [arbre-de-competences.md](arbre-de-competences.md) (§4, §5, §10) et sa « Révision étape 8 » (RG, RM) ; **là où les deux diffèrent, cette fiche fait foi pour l'étape 9**.
Relu le 2026-11-13 : `src/data/tree.ts`, `src/data/balance.ts`, `src/data/controls.ts`, `src/data/workbench.ts` (PAD), `src/data/save.ts` (`SAVE_VERSION = 2`), `src/sim/progress.ts` (l. 680-727 achats, Ch1), `src/sim/progressCriteria.ts` (P2', P3, Ch1), docs/journal/etape-08.md, docs/decisions.md (2026-11-12 et 2026-11-13).
Toutes les valeurs sont des **cibles de départ** [RÉGLAGE] (l'equilibreur les règle). Tous les calculs sont **à la main, non simulés**. Les minutes sont des **estimations de conception**, sauf celles marquées « mesuré ».
Notations : base(d) = 10 × 1,6^(d−1) = 10 ; 16 ; 25,6 ; 41,0 ; 65,5 (couches 1 à 5). Prix = base × facteur de note (Abîmée 0,1 · Ordinaire 0,2 · Belle 1,3 · Très belle 2,2 · Superbe 5). Superbe : 50 ; 80 ; 128 ; 205 ; 328.

## 0. Résumé des choix
| ID | Nœud | Nat. | Branche | Parents | Objectif (événement) | Prix de départ | Carrefour |
|---|---|---|---|---|---|---|---|
| R4 | Oreille fine | I | regard | R3 | « Vends 3 poupées que la secousse disait vides » (`sellSilent` ≥ 3) | **1 100** | — |
| V1 | Vitrine des Superbes | Co | **collection** (nouvelle) | M1 | « Garde une Superbe au coin de garde » (`keepSuperbe` ≥ 1) | **1 350** | — |
| A4 | Poupées maudites | R | audace | A3 | « Ouvre une Grande » (`grandeOpened` ≥ 1) | **1 600** | — |
| C3a | Clients patients | Ct | clients | C1 | « Livre 6 commandes » (`deliver` ≥ 6) | **1 700** | avec C3b |
| C3b | Clients pressés | Ct | clients | C1 | idem | **1 700** | avec C3a |
| A5a | Vernis | R | audace | A2 | « Peins 5 poupées » (`paint` ≥ 5, = `game.paint.uses`) | **1 800** | avec A5b |
| A5b | Dorure fine | R | audace | A2 | idem | **1 800** | avec A5a |
| C4 | Le collectionneur | Ct | clients | **C2 + V1** | « Remplis 2 cases de la vitrine » (état : cases pleines ≥ 2 au moment de l'achat) | **1 900** | — |
| M2 | Deuxième coin (existant) | N | mains | M1 | — | **1 500 → 1 050** (proposé, §6) | — |

Changements par rapport au §4 de l'arbre (chacun justifié plus bas) : objectif de R4 (§1.2) ; C3a voit aussi la commande suivante (§3) ; A4 multiplie les **prix** de sa chaîne, pas les pièces (§4) ; C4 : × 4 toutes les 60 poupées au lieu de × 6 toutes les 10 (§6) ; touche R ne range plus en vitrine (§1.1) ; vitrine définitive (§1.1).
Prix plus bas que les « minutes de revenu » du §4 (1,2 à 2,2 min au lieu de 2,5 à 4) : sans la machine, ces 6 nœuds doivent tenir P2' et P3b seuls (§6).

## 1. Fiches des nœuds

### 1.1 V1 — Vitrine des Superbes
- **Phrase du joueur** : « Une Superbe de couche 3 ! Je la range dans sa case : elle y reste, et c'est un copeau de plus au recul. »
- **Type** : Collection. **Enjeu** : la Superbe rangée n'est ni vendue (128 à la couche 3), ni livrée (o3 × 2,5 = 320), ni ouverte ; et c'est **définitif** (seul le collectionneur, C4, la reprend). **GIF de 3 s** : une Superbe glisse dans la 3e case du fond, la case s'éclaire, « +1 copeau au recul », compteur « 2 → 3 ».
- **Règle [CODE]** :
  - 5 cases au fond de l'établi, case L = couche L (1 à 5). Une case accepte **une Superbe fermée** de sa couche (posée sur l'établi, au coin de garde, ou poupée intérieure sortie d'une chaîne) ; **jamais** la Grande ni une poupée sortie de la Grande ; refus avec texte (§1.1 Textes).
  - Ranger = la poupée quitte l'établi (elle ne compte plus « devant soi », §2.4 de l'arbre) ; elle ne se vend, ne se livre, ne s'ouvre et ne se déplace plus. Une poupée de vitrine **n'est pas une poupée gardée** : elle n'entre ni dans `drawOrder` (RG2) ni dans `deliver` (RG3).
  - Peinte : rangée quand même, la peinture ne compte pas (texte d'avertissement). Maudite (A4) ou sortie d'une chaîne maudite : rangée normalement (la case compte une Superbe de couche L, rien d'autre).
  - Main : même règle que Garder (R) aujourd'hui pendant une ouverture.
  - Événement `keepSuperbe` : +1 quand une Superbe est posée dans un coin de garde (par R, Y ou glisser), avant ou après V1.
- **Réglages [RÉGLAGE]** (`src/data/balance.ts`, `VITRINE`) : `perCase` 1 copeau, `fullBonus` 3 ; place et taille dans `src/data/workbench.ts` (`VITRINE_CASES` : 5 cibles avec aimant doux ; poupées rangées ≥ 70 px, arbre §2.2).
- **Textes** (`src/data/texts.ts`, ≥ 12 px, symbole + mot) : case vide « Couche {L} · Superbe » ; case pleine « ✓ Couche {L} · +1 copeau » ; vitrine pleine « 5/5 · +3 copeaux » ; ligne sur une Superbe visée dont la case est libre (s'ajoute à la ligne RG1) « ▣ Vitrine : case {L} libre · +1 copeau au recul (définitif) » ; peinte : « (la peinture ne compte pas) » ; refus : « Seulement une Superbe » · « Case {L} déjà pleine » · « Pas la Grande ». Nœud : effet « 5 cases au fond de l'établi, une par couche : une Superbe rangée = +1 copeau au recul (les 5 : +3 de plus) » ; bulle « [E] Ranger : une Superbe dans sa case. Définitif, +1 copeau au recul ».
- **Gestes** : souris : glisser la Superbe sur sa case ; clavier : **E** (nouvelle) ; manette : **maintenir Y 0,6 s** (Y appuyé moins de 0,6 s = garder au coin, déclenché au relâchement, seulement une fois V1 possédé ; sans V1, Y reste inchangé). Bouton « [E] Ranger » dans la rangée du bas, visible si la poupée visée peut être rangée. **R ne range plus en vitrine** (le §2.3 de l'arbre disait « R : coin, ou case si Superbe ») : sinon garder une Superbe pour un client la rangerait définitivement par erreur.
- **Lien RG** : RG « Reste pour l'étape 9 » : une Superbe de couche 1 gardée affiche « ▣ Vitrine : case 1 libre » au lieu de « ∅ ». Une Superbe au coin se range ensuite (sélection, E).
- **Avocat du diable.** (1) « Ranger est toujours le bon choix : un copeau vaut bien plus qu'une Superbe. » — Oui pour la **1re** Superbe de chaque couche (c'est une collection, pas un pari) ; la décision vient de C4 (céder ou non selon la couche et le temps qui reste) et de la concurrence avec les commandes : une Superbe de couche 3 rangée maintenant, c'est 320 de commande o3 en moins. (2) « Définitif, je vais me tromper. » — Glisser est volontaire, E est une touche à part, la manette demande 0,6 s ; la ligne « (définitif) » s'affiche avant.
- **Mesure** : V1'b et P6' (§7) ; testeur : GIF « ranger une Superbe ». **Question à l'humain** : « As-tu rangé une Superbe au lieu de la vendre ? As-tu hésité ? » (réussi : oui, avec une raison).

### 1.2 R4 — Oreille fine
- **Phrase du joueur** : « Je secoue : tic-tac. Un piège ! Je la vends. La suivante fait toc : il y a une poupée, je l'ouvre. »
- **Type** : Information (après R3, séparé par 3 nouveautés d'autres types, §5). **Enjeu** : 0,6 s par secousse, à placer où le doute coûte cher. **GIF de 3 s** : la poupée tremble, bulle « ⚠ tic-tac : un piège », [V], « +56 ».
- **Règle [CODE]** : avec R4, `ShakeResult` = `coins` (« cliquetis ») · `doll` (« toc ») · `trap` (« tic-tac ») · `silence` (vide), lu sur `content.kind` (le trésor n'existe qu'au cœur, qui ne se secoue pas). Sans R4 : inchangé (`sound` / `silence`). Durée, refus du cœur et de la Grande inchangés ; **une maudite ne se secoue pas** (H8 plus tard) : refus « ☾ ne se secoue pas ».
- **Objectif changé** : le §4 disait « vendre une poupée dont la loupe montrait un piège ». Calcul : pièges 5 % (couche 2) et 4 % (couche 3), 0 ailleurs ; ≈ 1 regard par 5 poupées (R2) ; ≈ 30 regards avant de voir un piège ≈ 150 poupées ≈ 10 min, très variable : objectif trop aléatoire pour P2'. Nouveau : **« Vends 3 poupées que la secousse disait vides »** (`sellSilent` : +1 à chaque vente, pas livraison, d'une poupée dont `shaken === 'silence'`). C'est l'usage que R3 enseigne ; le marteleur ne secoue jamais.
- **Pourquoi c'est un vrai gain** (calcul à la main, non simulé ; pièces de couche d en moyenne 0,6 × base(d) ; valeur d'une poupée de couche 4 jouée au mieux ≈ 82,5, d'une de couche 3 ≈ 60) : couche 3 Belle (33,3) : « toc » → ouvrir (≈ 82,5) ; « cliquetis » (16 %) → vendre, + (33,3 − 15,4) × 0,16 = 2,9 ; « tic-tac » (4 %) → vendre, + 66,6 × 0,04 = 2,7 : **+ 5,6** de plus que R3. Couche 3 Très belle : + 11 ; couche 2 Très belle : + 8,6 ; couche 4 Très belle : + 7,9 ; mais couche 4 Belle + 3,4, couche 2 Belle + 4,3 et toute la couche 1 < 3 (seuil actuel du sim : 5 pièces). Donc 4 cases « oui » et ≥ 6 « non » : on secoue plus, pas partout.
- **Risque signalé : la loupe perd son rôle « quel contenu »** (R4 le donne sans charge). Il lui reste « **quelle** poupée » (sa note) : utile pour une commande (la poupée intérieure remplit-elle o3 / o5 ?), pour la vitrine (une Superbe dedans ?), sur la Grande et sur les maudites (qu'on ne secoue pas). Critère L2 (§7). **Repli si L2 échoue** (décision du chef de projet) : Oreille fine n'ajoute que « tic-tac » (piège) ; « ♪ ça sonne » reste pour pièces et poupée.
- **Textes** : « ♪ cliquetis : des pièces » · « ♪ toc : une poupée » · « ⚠ tic-tac : un piège » · « silence : vide » (existant). Nœud : effet « Secouer distingue : cliquetis (pièces), toc (poupée), tic-tac (piège), silence (vide) » ; bulle « [S] Secouer : écoute ce qu'il y a dedans ». Les 4 sons (ingenieur-son) ne portent jamais seuls l'information.
- **Gestes** : inchangés (S maintenu 0,6 s · gâchette gauche · clic droit maintenu / agiter pendant un déplacement).
- **Lien RG** : aucun direct.
- **Avocat du diable.** (1) « Avec R4, je secoue tout et la loupe ne sert plus. » — Voir le risque ci-dessus : L2 le mesure, le repli est écrit. (2) « Encore un geste de 0,6 s sur chaque poupée. » — Seulement sur 4 cases sur 15 environ ; avec Deux mains on secoue pendant que l'autre s'anime (temps gratuit, arbre §4.1).
- **Mesure** : S2, L2, P6' (§7). **Question à l'humain** : « Après l'Oreille fine, qu'as-tu fait quand ça faisait tic-tac ? Et toc ? » (réussi : une action différente pour chaque son).

### 1.3 C3a / C3b — carrefour des clients
- **Phrases du joueur** : C3a « Le client est patient, et je vois le suivant : je garde déjà la poupée pour lui. » C3b « Ils sont pressés mais paient une fois et demie plus : je livre tout de suite ou jamais. »
- **Type** : Contrainte (deux versions). **Enjeu** : choisir **jusqu'au recul** entre planifier (a) et réagir (b). **GIF de 3 s** : (a) la carte « Belle · couche 3 · × 2,5 » et dessous « Ensuite : Très belle · couche 4 · × 2,5 » ; (b) carte « × 3,75 · 6 poupées », le délai fond, livré.
- **Règle [CODE]** :
  - **Carrefour** (`exclusiveWith`) : acheter l'un grise l'autre jusqu'au recul (« Fermé : tu as choisi Clients pressés · rechoisi au recul »). Achat en **deux temps** : le 1er appui (Entrée / A / clic) affiche « L'autre sera fermé jusqu'au recul · [Entrée] confirmer · [Échap] annuler » ; le 2e achète. Les deux options ont le **même prix**.
  - **C3a Clients patients** : délais × `ORDERS.patientFactor` 1,5 (arrondi au supérieur, existant) ; **et la commande suivante est annoncée** : quand la commande n commence, la commande n + 1 est tirée aussitôt (même flux `(graine, numéro)`, liste des poupées gardées lue **à ce moment**, RG2) et affichée sous la carte ; à la fin de n (+ `gap`), n + 1 devient active sans nouveau tirage. Sans C3a : tirage actuel inchangé.
  - **C3b Clients pressés** : délais × `ORDERS.hurried.delayFactor` 0,5 (arrondi au supérieur, minimum 3 poupées), multiplicateurs × `ORDERS.hurried.multFactor` 1,5 (table normale, commandes taillées et dorées : o2 2,5 → 3,75, dorées 4,5 → 6,75 ; jamais le collectionneur).
- **Réglages [RÉGLAGE]** : `patientFactor` [1,25 ; 2] ; `hurried.delayFactor` [0,4 ; 0,7] ; `hurried.multFactor` [1,2 ; 1,8]. Prix 1 700 chacun.
- **Textes** : C3a effet « Délais × 1,5 et tu vois la commande suivante » ; ligne « Ensuite : {note} · couche {L} · × {M} » ; C3b effet « Délais × 0,5, mais chaque commande paie × 1,5 de plus ». Objectif « Livre 6 commandes ».
- **Gestes** : achat seulement (panneau). Aucune touche nouvelle.
- **Lien RG** : C3a : la ligne RG1 regarde aussi la commande suivante (« Le client suivant la paiera × {M} ») ; Livrer (C) ne sert que la commande en cours. C3b : avec une commande taillée (RG2), une poupée déjà gardée se livre aussitôt : C3b favorise celui qui garde. Ch2 le surveille (§7, §8).
- **Avocat du diable.** (1) « Un des deux est meilleur, je prendrai toujours le même. » — Ch2 exige ± 15 % de pièces sur 10 min ; trois leviers écrits ci-dessus. (2) « Voir la commande suivante, c'est juste un chiffre de plus. » — Non : c'est la seule façon de **garder pour plus tard** une poupée qui ne sert pas maintenant (la garde devient un plan, pas un pari).
- **Question à l'humain** : « As-tu hésité entre clients patients et pressés ? Qu'est-ce qui t'a décidé ? » (réussi : oui, avec une raison liée à sa façon de jouer).

### 1.4 A4 — Poupées maudites
- **Phrase du joueur** : « Une maudite ! Dedans, tout se vend × 4… mais l'ouvrir me coûte les clients pendant 8 poupées. J'ai une commande dorée en cours : je la vends, ou je la garde pour plus tard. »
- **Type** : Risque. **Enjeu** : le malus est **écrit avant d'ouvrir** ; il coûte plus ou moins selon ce qu'on est en train de faire. **GIF de 3 s** : poupée sombre à bandeau ☾ « maudite · l'ouvrir : pinceau sec (8 poupées) » ; Espace ; la poupée intérieure sort avec « ☾ × 4 » ; [V] « +141 ».
- **Règle [CODE]** :
  - Après l'achat, chaque poupée du tapis (jamais la Grande) est maudite si `u < CURSE.share` (1/12), `u` tiré d'un **flux à part** (`CURSE.seedSalt`, numéro de la poupée du tapis) : **contenu, note et poupées intérieures inchangés pour une graine** (comparaisons du sim justes). Un 2e nombre du même flux choisit le malus parmi les outils possédés, ordre fixe [loupe (R1), pinceau (A1), clients (C1)] : `index = ⌊u2 × nombre possédés⌋` (A4 exige A3, donc A1 : jamais vide).
  - **Prix** : la maudite fermée se vend et se livre à `CURSE.sellFactor` 0,5 × son prix ; **toute poupée sortie de sa chaîne** (à toute profondeur) a un prix × `CURSE.priceFactor` 4, à la vente comme à la livraison (× M). Pièces, trésors, amendes : **inchangés**.
  - **Malus** : à la 1re ouverture de la maudite (pas de ses poupées intérieures), pendant `CURSE.malusDolls` 8 poupées posées : « loupe aveugle » (regard refusé, la recharge continue) · « pinceau sec » (peindre refusé, la recharge continue) · « clients absents » (la commande en cours part sans pénalité, aucune ne commence ; avec C3a, « Ensuite » reste affiché). Même malus déjà actif : remis à 8 (pas d'addition) ; malus différents : en parallèle.
  - Garder une maudite (coin) : permis, rien ne se déclenche. Peindre une maudite : permis (la peinture multiplie pièces et trésor, la malédiction les prix : ils ne s'empilent pas sur la même chose). Loupe sur une maudite : permise (1 charge). Secouer : refusé.
  - Événement `grandeOpened` : +1 à la 1re ouverture d'une Grande.
- **Pourquoi c'est un choix et pas un cadeau** (calcul à la main, non simulé) : maudite de couche 1 Belle : vendue fermée 6,5 ; ouverte : poupée de couche 2 (65 %) dont le prix × 4 (Belle 83, Très belle 141, Superbe 320) ≈ **62** en espérance contre ≈ **30** pour une poupée normale : + 32. Coût estimé des malus (≈ 57 pièces par poupée au revenu posé) : loupe aveugle ≈ 10, pinceau sec ≈ 15, **clients absents ≈ 35 à 60** (plus si une poupée gardée attend sa commande ou si une dorée est en cours). Donc on ouvre sous loupe aveugle ou pinceau sec, on hésite ou on garde sous clients absents : la décision dépend de **ce qui est écrit** (critère MA1).
- **Pourquoi les prix et pas les pièces** (le §4 disait « contenu × 4 ») : le marteleur ouvre tout et ne vend rien ; × 4 sur les pièces et trésors lui donnait 11 + 4 = 15 parts sur 12, soit **+ 25 %** de revenu, et M1d (1,5) devenait fragile. × 4 sur les **prix** ne paie que celui qui s'arrête pour vendre : marteleur + 0 %. Bonus de design : la peinture paie la descente, la malédiction paie l'arrêt (deux risques opposés).
- **Réglages [RÉGLAGE]** (`CURSE`) : `share` [1/20 ; 1/8] ; `priceFactor` [3 ; 5] ; `sellFactor` 0,5 ; `malusDolls` [5 ; 12] ; `seedSalt`.
- **Textes** : étiquette « ☾ maudite · dedans : prix × 4 · l'ouvrir : {malus} (8 poupées) » ; poupées de sa chaîne « ☾ × 4 » ; malus actif (HUD, à côté de l'outil touché) « ☾ {malus} : encore {n} poupées » ; refus « ☾ Loupe aveugle : encore {n} » · « ☾ Pinceau sec : encore {n} ». Nœud : effet « 1 poupée sur 12 arrive maudite ☾ : tout ce qui en sort se vend × 4, mais l'ouvrir déclenche le malus écrit dessus ; vendue fermée : × 0,5 » ; bulle « ☾ Maudite : lis le malus avant de l'ouvrir ».
- **Visuel (artiste)** : la maudite se reconnaît **sans couleur** : bandeau rayé sombre + ☾ + mot. Non vérifié : le glyphe ☾ (U+263E) dans la police du HUD ; le développeur vérifie le rendu, repli : croissant dessiné (SVG / CSS).
- **Gestes** : aucun nouveau.
- **Lien RG** : « maudites gardées » (reste de l'étape 8) : oui ; la ligne RG1 affiche le vrai gain (× 0,5 pour la maudite fermée, × 4 pour sa chaîne). Une poupée de chaîne maudite gardée entre dans RG2 comme les autres.
- **Avocat du diable.** (1) « 1 sur 12, c'est une toutes les 50 secondes : ça va devenir du bruit. » — Chaque maudite porte un malus différent selon le moment (pot plein ou vide, commande en cours) : c'est une décision différente à chaque fois ; si le test humain dit « trop souvent », `share` descend à 1/20. (2) « Je ne peux pas refuser le nœud une fois acheté. » — Rien n'oblige à les ouvrir : vendre (× 0,5) ou garder reste possible ; et A4 doit rapporter ≥ 0 % au joueur posé (P6'), sinon l'acheter serait une erreur.
- **Question à l'humain** : « Devant une maudite, as-tu lu le malus avant de choisir ? En as-tu refusé une ? » (réussi : oui aux deux).

### 1.5 A5a / A5b — carrefour de la peinture
- **Phrases du joueur** : A5a « Avec le vernis, peindre une vide ne me coûte plus le pot : je peins plus souvent, plus haut. » A5b « Dorure fine : × 5, mais je ne peins plus que les poupées de couche 3 et plus. »
- **Type** : Risque (deux versions : moins de risque / plus de gain). **GIF de 3 s** : (a) poupée peinte ouverte vide, le pot revient en volant, « Vernis : le pot revient » ; (b) couche 4 peinte, cœur, trésor « × 5 ».
- **Règle [CODE]** : carrefour (même UI que C3). **A5a** : facteur de peinture `PAINT_VARIANTS.varnish.factor` 2,5 au lieu de 3,5 ; quand la poupée **peinte elle-même** s'ouvre vide (le cas où le pot est perdu aujourd'hui), +1 pot (≤ maximum). **A5b** : facteur `PAINT_VARIANTS.fineGilding.factor` 5 ; peindre une poupée de couche < `minLayer` 3 est refusé (« Dorure fine : couche 3 ou plus »). Commandes dorées inchangées (g1 couche 4, g2 couche 3 : compatibles avec A5b).
- **Réglages** : vernis [2 ; 3] ; dorure [4 ; 6], `minLayer` 3 fixe. Prix 1 800 chacun. Objectif « Peins 5 poupées ».
- **Textes** : A5a « Peinture × 2,5 au lieu de × 3,5, mais une poupée peinte vide rend le pot » ; A5b « Peinture × 5, seulement sur les couches 3 à 5 ».
- **Lien RG** : une poupée gardée peinte garde sa peinture ; « commandes dorées taillées sur une gardée peinte » : **reporté** (aucun besoin mesuré ; ajouterait un 4e nombre au flux des commandes).
- **Avocat du diable.** (1) « Dorure fine est évidemment meilleure. » — Elle ferme la peinture des couches 1 et 2, où l'on peint aujourd'hui ; Ch2 ± 15 %. (2) « Un carrefour entre deux chiffres. » — Non : A5a change **où** l'on peint (plus haut, plus souvent), A5b **quand** (attendre une couche 3).
- **Question à l'humain** : « Vernis ou dorure : lequel, et as-tu changé ta façon de peindre ? » (réussi : oui).

### 1.6 C4 — Le collectionneur
- **Phrase du joueur** : « Le collectionneur veut ma Superbe de couche 4 : 819 pièces. Mais je n'en ai vu qu'une en dix minutes… je refuse. Celle de couche 1, je la lui cède : j'en retrouverai une. »
- **Type** : Contrainte (Combinaison vitrine × clients). **Enjeu** : des pièces tout de suite contre un copeau au recul (et le bonus des 5 cases). **GIF de 3 s** : carte au-dessus de la vitrine « Le collectionneur veut ta Superbe de couche 3 : 512 · [D] Céder » ; D ; la poupée quitte la case, « +512 », la case redevient vide.
- **Règle [CODE]** : compteur de poupées posées depuis l'achat de C4 ou la fin de la dernière offre ; à ≥ `COLLECTOR.everyDolls` 60 et vitrine ≥ 1 case pleine, une offre s'ouvre (vitrine vide : elle attend la 1re case pleine). Case demandée : tirage uniforme parmi les cases pleines, flux à part (`COLLECTOR.seedSalt`, numéro d'offre). Gain = arrondi(`COLLECTOR.mult` 4 × prix d'une Superbe de cette couche), Decimal, sans peinture ni malédiction. L'offre dure `COLLECTOR.delay` 8 poupées posées ; **céder** : gain versé, case vidée, compteur de copeaux mis à jour ; ne rien faire = refuser. Une offre à la fois ; indépendante des commandes (ni carte du client, ni touche C, ni RG2) ; permise pendant une ouverture (aucune main prise).
- **Pourquoi × 4 toutes les 60 et pas × 6 toutes les 10** (§4) : × 6 toutes les 10 poupées, c'est une Superbe de couche 1 (50) revendue 300 chaque minute : ≈ + 250 par minute, **+ 30 %** de revenu, et un aller-retour sans décision (ranger, céder, ranger). Avec × 4 toutes les 60 poupées (≈ 4 à 4,7 min à 13 à 15 poupées par minute) : gain par offre acceptée ≈ 3 × 116 (prix moyen d'une Superbe des couches 1 à 4) ≈ 350, soit ≈ 75 à 87 par minute, **≈ + 9 à 10 %** au revenu posé estimé (850 par minute ; calcul à la main).
- **Pourquoi c'est un choix** (calcul à la main ; valeur d'un copeau K_c ≈ 5 000 pièces, §2 ; Superbes vues par minute, estimées : couche 1 ≈ 1, 2 ≈ 0,5, 3 ≈ 0,25, 4 ≈ 0,1, 5 ≈ 0,03 ; recul supposé à 55:00, τ = minutes restantes) : céder rapporte 3 × prix (on revend la remplaçante en moins) ; garder vaut K_c × e^(−r × τ) (risque de ne pas la remplacer). Couche 1 : 150 contre ≈ 0 à 34 → toujours céder. Couche 3 : 384 contre 2,8 (τ = 30) et 1 430 (τ = 5) → céder tôt, refuser tard. Couche 4 : 615 contre 249 et 3 030 → idem. Couche 5 : 984 contre 2 030 et 4 300 → toujours refuser. La décision change avec la couche **et** le temps : critère V1'a.
- **Réglages** : `mult` [3 ; 6] ; `everyDolls` [40 ; 90] ; `delay` [6 ; 12]. Prix 1 900.
- **Textes** : carte « Le collectionneur veut ta Superbe de couche {L} : {gain} · [D] Céder · repart dans {n} poupées » ; après « Cédée : +{gain} · case {L} vide » ; à la fin « Le collectionneur est reparti ». Nœud : effet « Toutes les 60 poupées, un collectionneur veut une Superbe de ta vitrine : × 4 son prix. Céder vide la case » ; objectif « Remplis 2 cases de la vitrine ».
- **Gestes** : souris : bouton « Céder » de la carte, ou glisser la poupée de la case sur la carte ; clavier : **D** (nouvelle) ; manette : **clic du stick droit** (bouton 11, libre).
- **Avocat du diable.** (1) « Je ne sais pas ce que vaut un copeau : je choisis à l'aveugle. » — Juste : la carte de la Poupée du monde (P★) dit désormais ce que les copeaux achèteront (§2) ; l'arbre des mains entier reste montré au recul (§6.2 de l'arbre). À poser à l'humain. (2) « J'accepte toujours, c'est de l'argent gratuit. » — Pour la couche 1, oui (c'est voulu : une petite récompense régulière) ; pour les couches 4 et 5, céder peut coûter le bonus « 5/5 : +3 » : V1'a vérifie qu'au moins une couche se refuse.
- **Question à l'humain** : « As-tu refusé une offre du collectionneur ? Pourquoi ? » (réussi : oui, avec une raison de rareté ou de recul).

## 2. Copeaux : comptés et affichés, pas encore dépensés
- **Règle [CODE]** : `copeauxAuRecul(game)` (core, pure, testée) = ⌊ √(pièces gagnées dans le monde / `COPEAUX.coinDivisor`) ⌋ + cases pleines × 1 + (5 cases ? 3 : 0). « Pièces gagnées » = somme des gains positifs (ventes, livraisons, pièces, trésors, collectionneur), amendes et achats non déduits ; compteur `earnedThisWorld` (Decimal, sauvegardé). Vérifié le 2026-11-13 : `src/core/` n'a pas de tel compteur (recherche « earned » : seulement dans `src/sim/`).
- **Réglage** : `coinDivisor` **2 500** (calcul : ≈ 41 000 pièces gagnées vers 55:00 au posé → ⌊√16,4⌋ = 4, plus ≈ 4 cases de vitrine : ≈ 8 copeaux, cible du §6.1 de l'arbre) ; recalé par l'equilibreur à l'étape du recul.
- **Affichage** : sur la carte P★ du panneau (toujours « Bientôt ») : « Au recul : {N} copeaux ({a} pièces gagnées · {b} vitrine) » et « Les copeaux achèteront des améliorations permanentes (arbre des mains) » ; sur la vitrine : « +{b} copeaux au recul ». Aucun bouton, aucune dépense.
- **Valeur d'un copeau pour le simulateur seulement** : `SIM_PROGRESS.copeauCoinValue` K_c = **5 000** (≈ 41 000 / 8, estimation ; l'equilibreur la remplace par pièces gagnées mesurées à 35:00 × 55 / 35 / 8).

## 3. Touches et boutons (vérifié dans `src/data/controls.ts` et `src/data/workbench.ts` le 2026-11-13)
| Action | Souris | Clavier | Manette | Dès |
|---|---|---|---|---|
| Ranger en vitrine | glisser sur la case | **E** (`KEYS.showcase`, `KeyE`) | **maintenir Y 0,6 s** (`PAD.holdSeconds.showcase`) | V1 |
| Garder au coin | glisser sur le coin | R (inchangé, coin seulement) | Y bref (au relâchement après V1) | M1 |
| Céder au collectionneur | bouton de la carte / glisser sur la carte | **D** (`KEYS.collector`, `KeyD`) | **clic du stick droit** (`PAD.buttons.collector` = 11) | C4 |
| Confirmer un carrefour | 2e clic | 2e Entrée / Échap annule | 2e A / B annule | C3, A5 |
- Libres : clavier `KeyE`, `KeyD` (aucune occurrence dans `src/`, recherche du 2026-11-13) ; manette : boutons utilisés 0 à 7, 9, 12 à 15 ; **11 libre**. Correspondance standard (spécification W3C Gamepad, lue le 2026-11-13) : 3 = haut du groupe droit (Y), 8 = gauche du groupe central (Vue), 10 / 11 = stick gauche / droit enfoncé. Le 8 (Vue) reste réservé à « Construire » (table-machine, arbre §2.3) ; B, M, J restent réservés au clavier.
- `KeyboardEvent.code` désigne la position physique (définition MDN) : E et D sont au même endroit en AZERTY et QWERTY. Non testé sur un clavier AZERTY réel.

## 4. Sauvegarde : version 3 (règle d'or 9) [CODE]
Nouveaux champs : `earnedThisWorld` ; vitrine (5 cases : vide ou pleine) ; événements `keepSuperbe`, `sellSilent`, `grandeOpened`, `paint` (lu dans `paint.uses` si déjà sauvegardé) ; malus actifs (nom, poupées restantes) ; offre du collectionneur (couche, poupées restantes) et son compteur ; compteur du flux des maudites. Le choix d'un carrefour est dans les nœuds achetés. Migration v2 → v3 : tout à zéro ou vide, `events` existants gardés.

## 5. Chronologie recalée (chemin « le moins cher d'abord », posé ; lent ≈ × 1,3)
Mesuré : P1 (R1) médiane ≤ 35 s ; A3 posé **4:32**, lent **5:48**, humain 7:54 (equilibreur, 2026-11-13). Le rapport lent / posé mesuré sur A3 (1,28) donne la colonne lent. Les autres minutes : estimation de conception (achats `humain` de l'étape 8 × 0,58, puis revenu posé ≈ 850 par minute après 10:00, **non mesuré** : l'equilibreur imprime la vraie liste).
| Posé | Lent | Nœud | Type | Écart façon de jouer (posé / lent) |
|---|---|---|---|---|
| 0:14 | 0:18 | R1 Loupe | I | 0:14 / 0:18 |
| 0:56 | 1:12 | C1 Carnet | Ct | 0:42 / 0:54 |
| *1:25* | | *R2 Sacoche* | *N* | |
| 2:08 | 2:44 | M1 Coin de garde | Cb | 1:12 / 1:32 |
| 3:23 | 4:20 | A1 Peinture | R | 1:15 / 1:36 |
| 4:32 | 5:48 | A3 La Grande (mesuré) | E | 1:09 / 1:28 |
| 5:40 | 7:15 | R3 Secouer | I | 1:08 / 1:27 |
| 6:50 | 8:45 | M3 Deux mains | E | 1:10 / 1:30 |
| *8:00* | | *A2 Second pot* | *N* | |
| 9:00 | 11:30 | C2 Commandes dorées | Cb | 2:10 / 2:45 |
| *10:15* | | *M2 Deuxième coin (1 050)* | *N* | |
| 11:35 | 14:50 | **R4 Oreille fine** | I | **2:35 / 3:20** (plus grand écart) |
| *13:05* | | *2e Grande (1 300, rend ≈ 1,15 × en ≈ 1 min)* | *pari* | |
| 14:05 | 18:00 | **V1 Vitrine** | Co | 2:30 / 3:10 |
| 16:00 | 20:30 | **A4 Maudites** | R | 1:55 / 2:30 |
| 18:00 | 23:05 | **C3 carrefour clients** | Ct | 2:00 / 2:35 |
| 20:05 | 25:45 | **A5 carrefour peinture** | R | 2:05 / 2:40 |
| 22:20 | 28:35 | **C4 Le collectionneur** | Ct | 2:15 / 2:50 |
| 25:20, 31:30 | | 3e et 4e Grandes (2 600, 5 200) | pari | — |
- **Règle des 5 min** : plus grand écart 2:35 posé, 3:20 lent (médiane estimée) ; marge de 1:40 pour la pire graine (à l'étape 8, la pire graine lente de A3 était + 46 % au-dessus de la médiane). Après C4, plus aucune nouveauté à l'étape 9 : P2' ne compte plus le temps restant (règle du sim, `noveltyGap`). Les maudites, le collectionneur et les Grandes occupent 22:20 → 35:00 ; l'étape 10 y ajoute T1, T2, T7.
- **Alternance** (contrôle statique, ordre des prix) : I, Ct, Cb, R, E, I, E, Cb, **I, Co, R, Ct, R, Ct** : jamais deux fois le même type à la suite. A4 et A5 (tous deux R) sont séparés par C3 : **ne jamais rendre C3 plus cher que A5**.
- **Pourquoi plus serré que le §5 de l'arbre** (R4 29:30, A4 38:00, C4 50:00) : sans la machine, 6 nœuds entre 9:00 et 35:00 donneraient des écarts de 4:20 posé, ≈ 5:40 lent (échec). Le plan permet la chronologie décalée. **Transmis à l'étape 10** : T1 (A) peut s'insérer n'importe où sans casser l'alternance (aucun nœud A ici) ; les prix de A4 à C4 remonteront alors.
- **Pourquoi M2 à 1 050** : à 1 500, M2 se place entre V1 (1 350) et A4 (1 600) : écart V1 → A4 = 1 500 + 1 600 = 3 100, soit ≈ 3:40 posé et ≈ 4:40 lent, trop près de 5:00. À 1 050, M2 passe juste après C2 (écart C2 → R4 : 1 050 + 1 100 = 2 150, ≈ 2:35 posé).
- **Risque connu** : l'écart qui contient la 2e Grande (R4 → V1) dépend du résultat de la Grande (pari) : c'est lui qui peut faire échouer P3b lent pire graine. Levier : baisser V1 (sans passer sous 1 300), jamais le prix de la Grande (G1).

## 6. Critères du simulateur de l'étape 9 (durée : **35 min**, 20 graines ; posé et lent sauf mention)
| N° | Type | Critère et seuil | Levier si échec |
|---|---|---|---|
| P2' | [RÉGLAGE] | écart entre deux nœuds façon de jouer ≤ **5:00**, posé et lent, pire graine, de 0 à 35:00 (temps après le dernier nœud non compté) ; contrôle statique d'alternance | prix des 7 nœuds (ordre §0 gardé, croissant) |
| P3b' | [RÉGLAGE] | écart entre deux achats de nœuds ≤ 2:30 (posé, médiane) et ≤ 3:30 (lent, pire) — inchangé | idem ; V1 d'abord (§5, risque) |
| Ch1 | [RÉGLAGE] | ≥ 2 nœuds achetables dans les 3 min de revenu, ≥ 2 branches, ≥ 80 % du temps (posé, médiane) ; sans objet quand il reste < 2 nœuds (règle actuelle) ; la Grande ne compte pas (nœuds de `TREE` seulement, comme aujourd'hui) | écart de prix entre branches |
| Ch2 | [RÉGLAGE] | pour C3 et A5 : à l'instant de l'achat, partie dédoublée (a contre b, mêmes graines), pièces espérées sur 10 min : \|a − b\| / max ≤ **15 %** (posé, garde comprise, somme des 20 graines) ; à l'achat normal, a pour les graines paires, b pour les impaires | C3 : `hurried.multFactor`, puis `patientFactor`, puis `keptShare` 0,25 ; A5 : facteurs du vernis et de la dorure |
| P6' | [RÉGLAGE] | partie dédoublée avec / sans le nœud à son achat, 10 min, pièces espérées : **R4 ≥ + 3 %** ; **C4 entre + 3 % et + 12 %** ; **A4 ≥ 0 %** (posé) **et marteleur ≤ + 2 %** ; V1 : **≥ 3 cases pleines** 10 min après l'achat (médiane) ; C3a, C3b, A5a, A5b : ≥ 1 usage par 5 min (livraison, peinture) ; A4 : ≥ 1 maudite ouverte par 5 min | facteurs du nœud |
| P7 | [RÉGLAGE] statique | existants gardés (L1, C1, C2, D1, S1, D2) + **S2** : avec R4, ≥ 3 cases (couche, note) où secouer rapporte ≥ 5 pièces de plus que R3 seul et ≥ 3 où non (attendu 4 / ≥ 6, §1.2) + **MA1** : la politique simulée ouvre entre **40 % et 90 %** des maudites (ni toujours, ni jamais) + **V1'a** (remplace V1', voir dessous) | `CURSE.malusDolls`, `priceFactor` ; `COLLECTOR.mult` |
| V1'a | [RÉGLAGE] statique | règle « céder si 3 × prix(L) ≥ K_c × e^(−r_L × τ) » (r_L mesuré, posé ; τ = 55 − minute) : ≥ 1 couche cédée à τ = 30 et à τ = 5 ; ≥ 1 refusée aux deux ; ≥ 2 dont la décision change | `COLLECTOR.mult` |
| V1'b | imprimé | cases pleines à 35:00 par couche (part des graines) ; attendu : couches 1 à 3 presque toujours, couche 5 dans 20 à 80 % | — |
| L2 | [RÉGLAGE] | après R4, loupe pleine ≤ **50 %** du temps (posé) | repli R4 (§1.2), décision du chef de projet |
| P8' | [RÉGLAGE] | relevés à 5, 10, …, 35 min tant qu'il reste un nœud : (a) à chaque relevé, un nœud visible non acheté coûte plus que la banque ; (b) banque < 5 min de revenu à ≥ 80 % des relevés (posé, médiane) | prix ; ne jamais retenir l'argent par un verrou |
| M1d | [RÉGLAGE] | réfléchie ≥ **1,5** × marteler en pièces gagnées de 0 à 35:00 et dans chaque tranche de 5 min, même politique d'achat (≥ 20 graines) | `CURSE.priceFactor` (ne jamais multiplier les pièces) |
| K2 | [RÉGLAGE] | inchangé (≥ + 2 %) ; + **K3 imprimé** : part des gardées livrées, attente moyenne au coin, part du gain venue des commandes taillées | §8 |
| H1 | inchangé | 1re Grande de `humain` avant 10:00 | — |
- **V1' supprimé, avec sa raison (plafond structurel)** : « garder la Superbe et la vendre à ± 15 % » exige K_c ≤ 1,15 × prix d'une Superbe ≤ 377 ; avec ≈ 8 copeaux pour ≈ 41 000 pièces au recul, K_c ≈ 5 000 : impossible à toute couche. La vitrine est une collection ; le vrai choix est céder au collectionneur (V1'a).
- **Priorité pour l'equilibreur** : M1d > P2' > P3b' > Ch1 > P8' > Ch2 > P7 (V1'a, S2, MA1) > L2 > P6' > K3 (imprimé).
- **Le simulateur doit savoir** [CODE] : (1) les 8 nœuds et leurs objectifs ; (2) garder la 1re Superbe vue quand V1 est proposé et non possédé (objectif) ; ranger toute Superbe dont la case est vide (avant vendre, livrer, ouvrir) ; (3) R4 : valeur de chaque résultat de secousse, et la valeur d'un regard **après** une secousse (le gain de la loupe dépend de ce qu'on a entendu) ; (4) maudites : ouvrir si gain espéré − coût du malus > meilleure autre action, coût de chaque malus mesuré par partie dédoublée (8 poupées avec / sans) ; (5) C3a : la garde regarde aussi la commande suivante ; (6) A5 ; (7) collectionneur selon V1'a ; (8) carrefours : graines paires / impaires et partie dédoublée pour Ch2 ; (9) le contrôle R3 (pièces espérées sans biais) tient compte de × 4 et × 0,5.

## 7. Testeur
| Mesure | Seuil |
|---|---|
| GIF « ranger une Superbe dans la vitrine » (3 s : la poupée gagne sa case, « +1 copeau au recul », compteur qui monte) | lisible, `docs/gifs/` |
| Symbole de maudite en niveaux de gris (`filter: grayscale(1)`, capture) : ☾ + « maudite » + bandeau, ≥ 12 px, contraste ≥ 4,5:1 ; distinguable d'une Superbe et d'une peinte sans couleur ; « ☾ × 4 » sur sa chaîne | oui / chiffres |
| Les 4 résultats de R4, la carte du collectionneur, « Ensuite : … », états des carrefours (choisi / fermé) : ≥ 12 px, lisibles en gris | oui |
| Ranger et céder faits à la souris, au clavier (E, D) et à la manette (Y maintenu, stick droit enfoncé ; par `padCommands` si pas de manette physique) | oui |
| Panneau de l'arbre (19 nœuds + objectifs lointains) à 1280×800 : tout lisible ; s'il défile, le curseur clavier / manette reste visible | oui |
| Pastille de note de la poupée gardée : ne chevauche plus « ✓ ta poupée gardée convient » (défaut de l'étape 8), marge ≥ 4 px | capture |
| Images/s avec vitrine pleine et une maudite | règle d'or 7 |

## 8. K2 (+ 9,0 % mesuré, + 3 à + 5 % prévu) : est-ce un problème de design ?
- **Économie : non.** Le marteleur n'y gagne rien (il ne garde jamais), M1 se renforce, et + 9 % est l'ordre de grandeur des autres outils (peinture ≥ + 10 %, commandes ≥ + 8 %). Je ne connais pas la cause de mon écart d'estimation (non analysée) : K3 imprime la part venue des commandes taillées.
- **Enjeu : oui, un signal.** K1 = 89,7 % des gardées livrées : garder est presque sans risque, le seul choix est « laquelle occupe le coin » ; et une commande sur trois est taillée sur ce qu'on a déjà (la contrainte s'efface). Je ne change rien à l'étape 9, car trois concurrents du coin arrivent (Superbes pour la vitrine, maudites à garder, poupée pour la commande suivante avec C3a) : la question « laquelle » devient plus dure. **À surveiller** : C3b + commandes taillées peut faire échouer Ch2 ; levier 1 `hurried.multFactor`, levier 2 `keptShare` 0,25 (bas de sa plage). Si K1 dépasse encore 85 % à l'étape 9, je proposerai `keptShare` 0,25.

## 9. Touche aux Fondations
Rien. La vitrine est l'« étagère de collection » de la Fondation 4 ; garder (Fondation 2) gagne des usages ; toutes les ouvertures restent à la main.

## 10. Non vérifié (et comment vérifier)
- Revenu posé après 10:00 (≈ 850 par minute supposé), Superbes vues par minute par couche, coûts des malus, valeur d'un copeau : estimations ; l'equilibreur les mesure (`npm run sim`, 35 min).
- Rendu du glyphe ☾ dans la police : développeur (capture), repli dessiné.
- Tenue du panneau à 19 nœuds sans défilement : testeur.
- Clavier AZERTY réel et manette physique : non testés (seulement `padCommands`).

## Révision après critique (2026-11-15, problème 3 du joueur-critique)
Relu : docs/journal/etape-09.md (l. 116), `src/sim/progress.ts` (l. 569-581, 1199-1238, 1364-1380), `src/sim/progressCriteria.ts` (l. 150-167), `src/core/game.ts` (l. 898-921), `src/core/tree.ts` (l. 45-51), `src/core/orders.ts` (l. 99-125), `src/data/balance.ts` (`ORDERS`, `PLAYER_PROFILES`), `src/data/tree.ts` (objectifs), `src/ui/keepModel.ts`. Calculs à la main, non simulés.

### R0. Pourquoi le simulateur allait plus vite que cette partie (trois causes, lues dans le code)
1. **Le joueur simulé poursuit des objectifs qu'il ne voit pas.** `wantsObjectiveKeep` (progress.ts l. 1368) garde la 1re Superbe dès que V1 est en état `objective`, c'est-à-dire dès l'achat de M1 (tree.ts l. 45-51 : parents possédés, objectif non rempli), vers 2 à 4 min ; `wantsShake` (l. 571-573) secoue toute poupée tant que R4 est en objectif ; `wantsObjectiveOpen` (l. 1375) ouvre la Grande pour A4. Le vrai joueur ne lit l'objectif que dans le panneau de l'arbre : rien sur la poupée ne le dit.
2. **Le coin du simulateur est toujours libre.** Les séries `pose`, `lent`, `presse`, `humain` (progressCriteria.ts l. 153-156) tournent sans `keep` : seule la Superbe de l'objectif occupe le coin. Le joueur, lui, a gardé à 3:44 une Très belle de couche 1 ; or la table `ORDERS.table` n'a **aucune** entrée de couche 1 (couches 2 à 5), et les commandes taillées ne choisissent que dans cette table (orders.ts l. 118-121) : aucun client ne pouvait la demander. La ligne « ∅ Aucun client ne demande la couche 1 » le disait (keepModel.ts l. 19), mais rien ne disait que le coin servirait à autre chose.
3. **Le temps.** À ≈ 460 pièces/min, après C2 (11:09) : M2 1 050 + R4 1 100 = 2 150, soit R4 vers ≈ 15:50 ; V1 (1 300) vers ≈ 18:40 même objectif rempli. La fiche (§5) vise R4 à 14:50 au lent : une partie neuve de 13 min **ne peut pas** juger l'étape 9. Ce point n'est pas un défaut ; le défaut est que V1 serait restée bloquée **après** 18:40.

### R1. Ligne d'objectif sur la poupée [CODE]
- **Règle** : une fonction pure du core, `objectiveHint(game, placed)`, rend la ligne d'objectif d'une poupée lue (ou `null`) ; l'interface l'affiche, le simulateur la lit (une seule source). Elle n'existe que si le nœud est en état `objective` (payable ou non : on remplit l'objectif avant d'avoir l'argent). Au plus **une** ligne ◎ par étiquette, sous la ligne de garde (RG1) ; priorité V1 > A4 > R4 (`OBJECTIVE_HINT.priority`).
- **V1** (poupée Superbe, pas la Grande ni une poupée de la Grande) : coin libre « ◎ Objectif Vitrine : garde-la au coin [R] · 0/1 » ; coins pleins « ◎ Objectif Vitrine : [R] échange-la avec la poupée du coin · 0/1 » (R2).
- **A4** (la Grande) : « ◎ Objectif Maudites : ouvre-la · 0/1 ».
- **R4** (poupée qu'on peut secouer, R3 possédé) : avant la secousse « ◎ Objectif Oreille fine : secoue [S], vends si silence · {n}/3 » ; après « silence » « ◎ Objectif Oreille fine : vends-la [V] · {n}/3 » ; après un autre résultat, aucune ligne.
- **Objectif rempli** : bandeau « ✓ Objectif rempli : {nœud} · encore {p} pièces » (ou « · achetable » si payable), `OBJECTIVE_HINT.doneToastSeconds` 2,5 s ; la ligne disparaît pour toujours.
- La touche entre crochets suit la règle de la bulle « [E] Ranger » existante. Symbole + mots (jamais la couleur seule), ≥ 12 px. Non vérifié : rendu du glyphe ◎ (U+25CE) dans la police du HUD ; le développeur vérifie par capture, repli : le mot « Objectif » seul suffit.
- **Données** : textes dans `src/data/texts.ts` (`objectiveHint*`) ; `OBJECTIVE_HINT = { priority: ['V1', 'A4', 'R4'], doneToastSeconds: 2.5 }` dans `src/data/ui.ts`.

### R2. Échanger au coin [CODE]
- **Règle** : Garder (R, Y bref, bouton) quand **tous** les coins sont pleins : la poupée visée prend le coin dont la gardée n'a aucun client (ligne « ∅ »), sinon le coin d'indice le plus bas ; glisser sur un coin plein : ce coin. La gardée délogée revient **à la place exacte** de la poupée visée, redevient sélectionnable et compte de nouveau « devant soi ». `keepSuperbe` compté comme aujourd'hui (`noteKept`). Mêmes refus que Garder (Grande, ouverture en cours selon la règle actuelle).
- **Bouton** : coins pleins → libellé « Échanger » (`keepSwap`), sous-ligne « avec la poupée du coin » (remplace « coins pleins » pour une poupée qu'on peut garder).
- Rien ne bouge sans action du joueur : la décision « rien ne bouge seul » (2026-11-13) tient.
- Non vérifié : cas où la poupée visée était sur un socle (la délogée y revient et devient la poupée du socle) ; le testeur le vérifie.

### R3. Proposition écartée : vendre ou déloger seul une gardée sans client après 3 min
Contredit « rien ne bouge seul » ; vendrait à la place du joueur une poupée gardée exprès (maudite gardée, poupée pour la commande suivante avec C3a, qui peut attendre plus de 3 min) ; cache l'erreur au lieu de la dire. R1 dit pourquoi libérer le coin, R2 le fait en un appui.

### R4'. Avocat du diable
- « Une ligne de tutoriel sur chaque poupée, c'est du bruit. » — Elle n'existe que tant que l'objectif est ouvert, une seule à la fois, et se remplit en 1 à 3 actions (V1 : 1 garde ; A4 : 1 ouverture ; R4 : 3 ventes) ; c'est l'information avant le choix (méthode de l'étape 8 : afficher le débouché avant de garder).
- « L'échange rend garder sans risque. » — Il ne change aucune valeur, seulement le nombre de gestes (3 → 1) : la délogée doit encore être vendue ou ouverte. La politique de garde K1/K2 du simulateur reste « sans échange » ; K2 est inchangé.

### R5. Ce que le simulateur doit modéliser [CODE]
- **Toutes les séries** : `wantsObjectiveKeep`, `wantsObjectiveOpen` et la secousse forcée de `wantsShake` sont remplacés par « `objectiveHint(game, placed)` n'est pas `null` → suivre la ligne ». Le joueur simulé ne poursuit plus que ce qui est écrit sur la poupée.
- **Nouvelle série `humain-naif`** : profil `humain` (2,5 s), garde activée (`keep: true`), plus l'erreur observée : dès M1 acheté, il garde la 1re poupée lue de note ≥ Très belle (`SIM_PROGRESS.naive.keepFirstNote` 4), quelle que soit sa couche, et ne la reprend jamais sauf par l'échange de R2 (coût `SIM_PROGRESS.swapSeconds` 0,4 s de plus que la décision).
- **Série témoin `humain-aveugle`** (imprimée, pas un critère) : `humain-naif` qui ignore les lignes ◎ et n'échange jamais : elle doit montrer V1 bloquée (preuve que R1 sert).

### R6. Critères (20 graines, 30 min) ; seuils dans `PROGRESS_CRITERIA`
| N° | Type | Critère | Levier si échec |
|---|---|---|---|
| Ob1 | [RÉGLAGE] | `humain-naif` : pour V1, A4 et R4, temps « payable mais objectif non rempli » ≤ **0:30** médiane et ≤ **2:00** pire graine (`objectiveBlockMedianSeconds` 30, `objectiveBlockWorstSeconds` 120) | aucun réglage : si échec, la ligne ou l'échange est faux (retour concepteur) |
| N1 | [RÉGLAGE] | `humain-naif` : 1er nœud de l'étape 9 (R4 ou V1) acheté ≤ **17:00** médiane (`naiveFirstStep9Minutes` 17) | M2 1 050 → 1 150 (passe après R4, gagne ≈ 2:15 à 460 pièces/min) ; puis R4 1 100 → 1 050 ; P3b posé et lent revérifiés |
| P2'h | [RÉGLAGE] | `humain-naif` : écart entre deux nœuds façon de jouer ≤ **5:00** médiane, 0 à 30:00 (`naiveGapSeconds` 300) | idem N1 |
| Ob0 | imprimé | `humain-aveugle` : minute d'achat de V1 (ou « jamais ») | — |
- Critères existants (P2', P3b', Ch1, P6', M1d…) : gardés ; à relancer car la secousse forcée de R4 dépend désormais de la ligne (même effet attendu pour un joueur qui la suit).
- **Testeur** : capture de la ligne ◎ (Superbe coin libre, coin plein ; Grande ; R4 avant / après secousse), ≥ 12 px, en gris ; GIF « échanger au coin » (3 s : R, la Superbe prend le coin, la Très belle revient sur l'établi, « ✓ Objectif rempli : Vitrine ») ; le bandeau ne couvre ni la carte de commande ni la vitrine (1280×800).
- **Protocole du joueur-critique pour l'étape 9** : partie neuve d'au moins **22 min** (V1 vers ≈ 18:40 à 460 pièces/min), ou reprise d'une sauvegarde prise juste après C2.
- **Question à l'humain** : « Quand ta première Superbe est arrivée, savais-tu ce qu'il fallait en faire pour la Vitrine ? Qu'as-tu fait de la poupée qui occupait le coin ? » (réussi : oui, et il l'a échangée ou vendue sans chercher dans l'arbre).
- **Touche aux Fondations** : rien (garder reste la 3e réponse ; aucune ouverture automatique).
