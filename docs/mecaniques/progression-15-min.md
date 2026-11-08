# Fiche : progression des 15 premières minutes, boutique, tapis rapide (étape 4)

Auteur : concepteur, 2026-11-07. Valeurs = **cibles de départ** ; l'équilibreur les règle au simulateur selon les règles du §7 ; tout changement va dans docs/decisions.md (ancienne valeur, nouvelle, raison).
Tous les chiffres de revenu, de temps et de gain sont **calculés à la main, non simulés** : le simulateur fait foi.
Fiches liées : [piege.md](piege.md) · [loupe.md](loupe.md) · [commandes.md](commandes.md) · [peinture-doree.md](peinture-doree.md) · base : [boucle-de-base.md](boucle-de-base.md) (valeurs finales en tête : tapis 3,6 s, trésor 22 %).

Légende : **[RÉGLAGE]** = valeur dans `src/data/` ; **[CODE]** = code et tests à écrire.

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
