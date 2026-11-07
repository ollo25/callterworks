# Fiche : boucle de base (étape 1)

Auteur : concepteur, 2026-11-07. Toutes les valeurs sont des **cibles de départ** : l'équilibreur les règle au simulateur ; tout changement est noté dans docs/decisions.md (ancienne valeur, nouvelle, raison).
Les chiffres d'espérance de cette fiche sont **calculés à la main, non simulés** : le simulateur fait foi.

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
5 notes, tirées selon leur poids, indépendantes du contenu :

| Indice | Nom | Facteur de prix f | Poids |
|---|---|---|---|
| 1 | Abîmée | 0,4 | 20 % |
| 2 | Ordinaire | 0,7 | 20 % |
| 3 | Belle | 1,0 | 25 % |
| 4 | Très belle | 1,3 | 25 % |
| 5 | Superbe | 2,0 | 10 % |

### 3.3 Valeur de base par couche
`base(d) = 10 × 1,6^(d−1)` : 10 ; 16 ; 25,6 ; 40,96 ; 65,536.
**Prix de vente** = `arrondi(base(d) × f)` (moitié vers le haut), en Decimal. Table (à vérifier par un test) :

| Couche | Abîmée | Ordinaire | Belle | Très belle | Superbe |
|---|---|---|---|---|---|
| 1 | 4 | 7 | 10 | 13 | 20 |
| 2 | 6 | 11 | 16 | 21 | 32 |
| 3 | 10 | 18 | 26 | 33 | 51 |
| 4 | 16 | 29 | 41 | 53 | 82 |
| 5 (cœur) | 26 | 46 | 66 | 85 | 131 |

### 3.4 Contenus

| Couche | Poupée plus petite | Pièces | Trésor | Vide |
|---|---|---|---|---|
| 1 | 65 % | 30 % | — | 5 % |
| 2 | 65 % | 20 % | — | 15 % |
| 3 | 62 % | 16 % | — | 22 % |
| 4 | 62 % | 12 % | — | 26 % |
| 5 (cœur) | 0 % | 30 % | **10 %** | 60 % |

- **Pièces, toutes couches** : entier uniforme dans `[arrondi(0,4 × base(d)), arrondi(0,8 × base(d))]` bornes incluses → c1 : 4–8 ; c2 : 6–13 ; c3 : 10–20 ; c4 : 16–33 ; c5 : 26–52.
- **Trésor (cœur seulement)** : entier uniforme dans `[arrondi(5 × base(5)), arrondi(9 × base(5))]` = **328–590** (moyenne ≈ 459, soit ≈ 46 ventes d'une Belle de couche 1).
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
- Pendant une animation, les deux actions sont **ignorées** (pas de mémorisation).

### 3.7 Livraison (file d'attente)
- Un tapis livre **une poupée toutes les 4,5 s** dans une **file visible de 3 places**. File pleine → le tapis s'arrête (le minuteur ne compte plus).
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
  - couche 5 : « Trésor — 10 % — 328 à 590 » (icône : étoile) · « Pièces — 30 % — 26 à 52 » · « Vide — 60 % ». Pas de ligne poupée.
- **Bouton Ouvrir** : « Ouvrir » + sous-titre « renonce à 33 ».
- Les poupées de la file **et la poupée en approche** montrent leurs pastilles de note.
- **Non affiché** : l'espérance calculée, le contenu réel. Le joueur juge.

## 5. Écran en formes grises (render + ui)

Durées dans `src/data/feel.ts` (le simulateur lit les mêmes) ; couleurs dans `src/data/palette.ts` ; positions et tailles dans `src/data/` (fichier de mise en page existant).

### 5.1 Formes
- **Poupée** : profil `LatheGeometry` inchangé (voir code existant) ; coupe à la taille, y = 0,55.
- **Taille** : hauteur `1,6 × 0,8^(d−1)` (1,6 ; 1,28 ; 1,02 ; 0,82 ; 0,66).
- **Pastilles de note (R10, remplacent les anneaux)** : 5 emplacements sur le ventre, face à la caméra, en arc horizontal à y = 0,30 (hauteur relative), de −40° à +40° autour de l'axe vertical, espacés régulièrement. Les n premiers (n = indice de note) sont des **disques pleins** gris foncé (rayon 0,035 × hauteur) ; les autres des **cercles fins vides** de même rayon. Se lit comme ●●●○○, pas comme des couches.
- **Socle** : cylindre bas au centre. **File** : 3 emplacements à gauche du socle. **Tapis** : boîte longue qui prolonge la file jusqu'au bord gauche de l'écran à 1280×800. Non vérifié : que le cadrage actuel de la caméra montre ce bord ; le développeur le vérifie par une capture.
- **Pièces** : disques plats gris moyen. **Trésor** : mêmes disques, en gerbe (§5.4). **Vide** : rien dans la moitié basse + texte.

### 5.2 Interface HTML (lisible à 1280×800)
- Compteur en haut à gauche : « Pièces : 123 » (≥ 20 px), formaté par `formatNum`.
- Étiquette au-dessus de la poupée : note (mot + points) et couche (≥ 16 px). Panneau « Dedans » à droite (≥ 14 px).
- **Cycle de vie de l'étiquette et du panneau (R9)** :
  - début de l'arrivée sur le socle : ils apparaissent (fondu 0,12 s) pour la poupée qui arrive ; on peut lire pendant qu'elle glisse ; boutons inactifs (« … ») jusqu'à la fin de l'arrivée ;
  - appui sur Vendre ou Ouvrir : ils disparaissent **immédiatement** (fondu 0,12 s) ;
  - fin de la révélation d'une poupée plus petite : ils réapparaissent pour elle ;
  - pièces, trésor, vide, socle vide : aucun (seul le texte de résultat).
- **Sous la file** : barre fine « prochaine livraison » + « File 2/3 » ou « File pleine : tapis arrêté » (≥ 12 px).
- **Socle vide (R7)** : à la place de « En attente d'une poupée », texte « Prochaine poupée dans 2,1 s » (une décimale, virgule ; ≥ 16 px) ; la poupée en approche est visible sur le tapis.
- **Bulle « Dedans » après une vente (R8)** : au moment où l'on vend, une bulle apparaît à droite du socle, à mi-hauteur de la poupée (le « +33 » monte au-dessus du socle, ils ne se recouvrent pas) ; fondu 0,15 s, tenue 0,9 s, fondu 0,15 s (total 1,2 s). Contenu : **seulement le contenu immédiat**, pas le reste de la chaîne :
  - poupée → silhouette grise de la poupée intérieure (à sa taille) + « Dedans : une Belle (16) » (nom de note + son prix de vente) ;
  - pièces → « Dedans : 12 pièces » ; vide → « Dedans : vide » ; trésor → « Dedans : TRÉSOR 512 ».
  - Elle ne bloque rien : la poupée suivante arrive et les boutons s'activent comme d'habitude. Texte ≥ 14 px.
- Deux boutons en bas au centre, ≥ 160 × 56 px, texte ≥ 18 px : « [←] Vendre 33 » et « [Espace] Ouvrir / renonce à 33 ». Pendant les animations : grisés **et** texte « … ».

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
- Modèle de temps : `T_decision = 0,8 s` par choix + durées du §5.4 (trésor compris) + tapis du §3.7.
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
3. **Cas serrés** : au moins **3** cases où `|prix − ouvrir(d)| / prix < 10 %` (attendu : c1 Superbe, c3 Très belle, c4 Très belle).
4. **La profondeur se voit** (remplace l'ancien 4) : avec optimale, (a) couche 4 atteinte par ≥ **15 %** des poupées (attendu 19 %) ; (b) cœur atteint par ≥ **5 %** (attendu 7,7 %) ; (c) ≥ **25 trésors** sur 10 000 (attendu ≈ 31).
5. **Descendre à l'aveugle n'est pas une faute** (remplace « ouvrir ≥ 0,7 × vendre ») : `ouvrir` ≥ **1,2** × `vendre` par poupée (attendu ≈ 1,43).
6. **La couche compte** (nouveau) : (a) `belles` ≤ **0,90** × optimale par poupée (attendu ≈ 0,88) **et** ≤ **0,95** par minute (attendu ≈ 0,94) ; (b) meilleure stratégie `note≥k` ≤ **0,95** × optimale par poupée (attendu ≈ 0,94, `note≥5`) ; (c) au moins **2 notes** dont la décision optimale change selon la couche (attendu : Belle, Très belle).
7. **Pas d'attente morte pour qui joue bien** (nouveau) : optimale, socle vide ≤ **5 %** du temps.

**Leviers de l'équilibreur (src/data/ seulement)** : poids et facteurs des notes, croissance, table des contenus, plage du trésor, intervalle du tapis (4,0 à 5,0 s).
Liens connus (calcul à la main) : baisser le seuil du cœur (plus de vide, trésor plus rare) renforce 6b mais affaiblit 4c ; baisser le seuil de la couche 4 renforce 6b mais affaiblit 4b ; rapprocher les seuils des facteurs crée des cas serrés (3) mais affaiblit 6a et 6b.
**Si des critères se contredisent après 3 essais, ordre de priorité** : 4 > 5 > 1 > 6a > 7 > 2 > 6c > 6b > 3. Le critère sacrifié est noté dans docs/decisions.md avec sa valeur mesurée.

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
