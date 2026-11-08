# Fiche : le piège (contenu, étape 4)

Auteur : concepteur, 2026-11-07. Valeurs = cibles de départ ; chiffres **calculés à la main, non simulés**. Base : [boucle-de-base.md](boucle-de-base.md) (valeurs finales en tête). Progression : [progression-15-min.md](progression-15-min.md).

## Révision 1 (2026-11-08) — le piège reprend le prix de la poupée ouverte (fait foi)

Origine : marteler rapporte autant que lire (boucle-de-base §R3). Le piège devient la perte visible et juste d'un mauvais choix.
- **Amende** = `arrondi(TRAP.priceFactor × prix de vente de la poupée ouverte)`, `priceFactor` **1** [RÉGLAGE] (remplace `fine` 0,6 × base). Couches et probabilités inchangées (c2 6 %, c3 8 %).
- **Amendes** (prix de boucle-de-base §R3) : couche 2 : 5 / 10 / 16 / 32 / 64 ; couche 3 : 8 / 15 / 26 / 51 / 102 (Abîmée → Superbe).
- **Tirage** : aucun tirage de plus. `drawContent` reçoit la note de la poupée qui contient le piège ; les chaînes d'une graine (types, notes, pièces, trésors) ne changent pas, seuls les montants des pièges changent [CODE].
- **Panneau « Dedans »** : « Piège — 8 % — reprend 51 » (le prix de **cette** poupée) ; loupe et bulle d'après-vente : « un piège (−51) ». Bulle du premier piège (`texts.ts`) : « Piège : il reprend le prix de la poupée ouverte. La loupe le voit. »
- **Règle ferme n° 2 (remplace §4.2)** : l'amende vaut ce que la poupée valait en vente, jamais plus : on ne perd jamais plus que ce qu'on a choisi de risquer. Jamais de dette (inchangé). Les règles 1, 3, 4, 5 et 6 sont inchangées (couche 1 et cœur jamais piégés).
- **Effet (calcul à la main, non simulé)** : celui qui lit vend les Superbes des couches 2 et 3 et la Très belle de couche 3. Son amende moyenne : 15 (couche 2, avant 10) et 16 (couche 3, avant 15), soit 0,83 pièce par poupée (avant 0,69). L'aveugle paie 1,76 pièce par poupée (avant 0,90). Cette règle compte pour ≈ 6 % du rapport « réfléchie / aveugle » (2,16 au lieu de 2,03 avec `priceFactor` 0,5).
- **Repli** si l'humain dit « injuste » : `priceFactor` 0,5 (M1 à revérifier).
- **Vitest** : amende = prix de vente de la poupée qui contient le piège (Superbe de couche 2 → 64, Abîmée de couche 3 → 8) ; même graine → mêmes types, notes, pièces et trésors qu'avant ; argent jamais négatif.
- **Question à l'humain** (inchangée, réussi : « drôle » ou « j'aurais dû la vendre »).

## 1. Résumé
- **Phrase du joueur** : « Dans la descente, une poupée peut cacher un diable à ressort qui me reprend des pièces. Ma Très belle de couche 3, je l'ouvre ou je la vends ? Et si j'ai une charge de loupe… »
- **Type** : Risque (subi, concept n° 2 ; le désamorçage viendra avec la table de la machine).
- **Enjeu** : ouvrir ne coûte plus seulement le prix de vente ; dans les couches 2 et 3, cela peut aussi **coûter des pièces**.
- **Arrivée** : dès la seconde 0 (contenu de la boucle, probabilités affichées) ; 1er piège vu vers 0:45 en médiane (1 poupée sur ≈ 18). **Coût** : aucun.
- **GIF de 3 s** : une Ordinaire de couche 3 tremble, s'ouvre : un diable à ressort jaillit avec un nuage, « Piège −15 » ; 6 disques partent **du compteur** vers la poupée ; le compteur descend de 312 à 297 en tremblant.

## 2. Règle (core) [CODE] + [RÉGLAGE]
- Nouveau contenu `trap` dans `CONTENT_ODDS` (champ `trap`), **couches 2 et 3 seulement**, pris sur le vide :

| Couche | Poupée | Pièces | Trésor | **Piège** | Vide (avant → après) |
|---|---|---|---|---|---|
| 1 | 65 % | 30 % | — | — | 5 % |
| 2 | 65 % | 20 % | — | **6 %** | 15 → **9 %** |
| 3 | 62 % | 16 % | — | **8 %** | 22 → **14 %** |
| 4 | 62 % | 12 % | — | — | 26 % |
| 5 (cœur) | 0 % | 30 % | 22 % | — | 48 % |

- **Amende** : `arrondi(0,6 × base(d))` = **10** (couche 2), **15** (couche 3) : la moyenne des pièces de la couche, en négatif. [RÉGLAGE] `TRAP_FINE = 0.6`.
- **Jamais de dette** : on retire `min(amende, argent)`. Le texte affiche ce qui est vraiment pris (« −15 », ou « Piège ! Il n'a rien trouvé » à 0 pièce).
- **Tirage** : ordre des seuils cumulés **poupée, pièces, trésor, piège, vide** (le piège est placé juste avant le vide). Conséquence voulue : pour une même graine, les poupées, pièces et trésors ne changent pas ; seuls certains vides deviennent des pièges. Les graines de démonstration restent valables (leur chaîne ne contient que des poupées puis le trésor) — le simulateur le revérifie.
- Fin de chaîne comme pièces et vide. La peinture **ne multiplie pas** l'amende (fiche peinture). La commande en cours n'est pas touchée.
- Durée : révélation 0,4 s + **0,5 s** (comme le vol des pièces, jamais plus long), puis livraison 0,6 s ; on peut l'écourter (« » plus vite »).

## 3. Lisible sans la couleur
- Panneau « Dedans » (couches 2 et 3) : ligne « **Piège — 8 % — reprend 15** » avec icône de **forme** propre (ressort en zigzag sous une tête ronde), entre « Pièces » et « Vide ». Ordre des lignes = ordre du tirage.
- Révélation : forme 3D distincte (ressort + boule) qui jaillit à la verticale ; texte « Piège » (≥ 27 px) puis « −15 » avec **le signe moins** ; les disques vont **du compteur vers la poupée** (sens inverse des pièces) ; le compteur tremble et décompte.
- Son propre (ingénieur-son : « boing » + souffle), jamais le son des pièces.
- Bulle après une vente (R8) : « Dedans : un piège (−15) » : le joueur voit les pièges qu'il a évités.
- **Premier piège de la partie** : bulle unique de 2,5 s « Piège : il reprend des pièces. La loupe le voit. » (`texts.ts`).

## 4. Juste et non punitif (règles fermes)
1. Probabilités exactes affichées dès la seconde 0 ; aucune correction cachée.
2. Amende ≤ moyenne des pièces de la couche (≈ une poupée moyenne de revenu) ; jamais de dette.
3. Couche 1 jamais piégée (première ouverture toujours sûre) ; cœur jamais piégé (le cœur reste l'endroit du trésor).
4. Il ne touche que la chaîne ouverte : jamais la file, les achats, les charges, la commande.
5. Pas plus long qu'une ouverture à pièces : aucune punition en temps.
6. Contre visible : la loupe le voit (fiche loupe) ; la bulle d'après-vente montre ceux qu'on a évités.

## 5. Effet sur la politique optimale (calcul à la main, non simulé)
Valeurs d'ouverture : c5 57,8 · c4 48,8 · **c3 34,2** (35,4 avant) · **c2 24,6** (25,9) · **c1 18,3** (19,0). Optimale ≈ **18,4** pièces par poupée (−3,6 %).
- **Aucune décision ne change** (voulu : la couche 4 et le cœur restent atteints aussi souvent, critères 4a, 4b, 4c inchangés).
- **Cas serrés** (critère 3) : c1 Superbe −8,7 % · **c3 Très belle +3,5 %** (7,2 % avant) · c4 Très belle −7,9 % → 3 cases ✓.
- La règle « j'ouvre tout sauf la Superbe » perd donc surtout à la **couche 3** : c'est là que la loupe vaut le plus en haut (fiche loupe).
- Pièges vus (optimale) ≈ 0,056 par poupée (1 sur 18, ≈ 1 par 65 s) ; coût moyen ≈ 0,69 pièce par poupée.
- Critère 5 (`ouvrir` ≥ 1,2 × `vendre`) : `ouvrir` ≈ 13,3 contre 9,95 → 1,34 ✓.

## 6. Avocat du diable
**Objection 1 — « Perdre des pièces sans l'avoir vu venir, c'est injuste. »**
Réponse : la probabilité et l'amende sont écrites sur le panneau avant chaque ouverture des couches 2 et 3 ; l'amende vaut au plus la moyenne des pièces de la couche ; jamais de dette, jamais sur la file ni sur les achats ; la couche 1 et le cœur sont sûrs ; la loupe le voit. Le premier piège explique tout cela en une ligne.

**Objection 2 — « 15 pièces, je m'en fiche : le piège ne change rien. »**
Réponse : c'est voulu qu'il ne renverse aucune décision (sinon la profondeur, déjà juste, tombe : critère 4a). Son rôle : rendre la Très belle de couche 3 hésitante (3,5 %), donner à la loupe une vraie cible en haut de la descente, et un moment drôle. Repli si l'humain dit « rien ne change » : amende **1,0 × base(d)** (16 ; 26) avec 5 % et 7 % ; à vérifier au simulateur, car le cas serré c1 Superbe passe alors à ≈ −10 % (critère 3 à risque).

## 7. Comment on saura que ça marche
- **Vitest (core)** : fréquences du piège à ± 1 point sur 100 000 tirages par couche ; aucun piège en couches 1, 4, 5 ; amende retirée à la fin de l'ouverture ; argent jamais négatif (partie à 0 pièce : « rien trouvé ») ; même graine → mêmes poupées, pièces et trésors qu'avant le piège (seuls des vides changent) ; Decimal partout.
- **Simulateur** : critères 1 à 7 de la boucle avec le piège ; table optimale imprimée avec la colonne piège ; pièges par poupée imprimés.
- **Testeur** : capture de la révélation : « −15 » ≥ 27 px avec le signe moins, icône visible en niveaux de gris ; disques du compteur vers la poupée ; compteur −15 exactement ; ouverture à piège ≤ durée d'une ouverture à pièces (± 0,05 s) ; GIF de 3 s du §1.
- **Question à l'humain** : « Quand tu as vu un piège, tu as trouvé ça injuste, drôle, ou tu ne l'as pas remarqué ? » (réussi : drôle, ou « j'aurais dû regarder »).
