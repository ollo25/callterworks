# Plan — phase « Prototype » (3 jours maximum) — faite (étapes 0 à 5, porte plaisir du 2026-11-08 : 5/10)

Porte plaisir à la fin de la phase. Les étapes marquées [HUMAIN] s'arrêtent pour un choix de l'utilisateur.

## Étape 0 — Nettoyage et base technique
- Branche `matriochka` (créée depuis `rube-goldberg`). Retirer l'ancien jeu avec `git rm` (suppression approuvée par l'utilisateur le 2026-11-07 ; tout reste récupérable dans `rube-goldberg`).
- Garder seulement la base réutilisable, après avoir vérifié ses imports : configuration (package.json, tsconfig.json, eslint.config.js, .prettierrc.json, .gitattributes, index.html), `src/core/numbers.ts` et son test, `tests/imports.test.ts`, `src/audio/synth.ts` si indépendant, `tests/audio/loudness.*` si réutilisable, `.claude/statusline.mjs`, `docs/environnement.md`, `docs/memoire-coordination.md`, `docs/ia-a-declarer.md`.
- Retirer la dépendance Rapier si plus rien ne l'utilise (le signaler).
- Page 3D vide : fond, sol, lumière, caméra. Script `npm run sim` qui tourne (même vide).
- Critère : `npm test`, `npm run lint`, `npm run build` passent ; la page charge sans erreur console (testeur) ; `git grep -i "bille\|rube\|clatter"` ne trouve plus rien hors docs/memoire-coordination.md et docs/environnement.md.

## Étape 1 — Boucle de base, en formes grises
- core : poupée (couches, contenu), tirage au hasard à graine, vendre / ouvrir, argent en Decimal. data : probabilités et valeurs.
- render : une poupée qui arrive, s'ouvre en deux moitiés, révèle son contenu ; deux boutons Vendre / Ouvrir (et clavier).
- Simulateur : 10 000 ouvertures, valeur moyenne par stratégie (toujours vendre / toujours ouvrir / s'arrêter à la couche N).
- Critère : tests du tirage et des règles ; au simulateur, aucune stratégie unique ne domine (sinon il n'y a pas de choix) ; GIF de 5 s.

## Étape 2 — [HUMAIN] Choix du style
- `artiste` propose 3 ou 4 styles très différents sur la même scène (poupée, sol, lumière, compteur), une capture chacun.
- Arrêt : l'utilisateur choisit. Puis `artiste` écrit docs/style.md et src/data/palette.ts et applique le style.
- Décision de l'utilisateur (2026-11-07) : pas de DA définitive maintenant ; style provisoire simple (le moins coûteux, plancher calme), rareté montrée uniquement par des points. DA définitive plus tard, d'après des images de référence fournies par l'utilisateur.

## Étape 3 — Sensation et son de l'ouverture
- `sensation` : anticipation (la poupée tremble), impact, ouverture, pièces qui volent au compteur, « vide » (déception douce et drôle), rare (traitement unique).
- `ingenieur-son` : sons d'ouverture, pièces, vide, rare ; sources : packs Kenney CC0, puis Freesound CC0, puis IA (pas de synthèse comme base) ; sonie mesurée.
- Page d'écoute `tests/audio/ecoute.html` : un bouton par son du jeu, pour que l'utilisateur valide à l'oreille en 1 minute.
- Critère : liste des couches du skill sensation-de-jeu cochée pour chaque cas ; écart de sonie ≤ 3 dB ; GIF de chaque cas.

## Étape 4 — Premières nouveautés et 15 minutes de contenu
- `concepteur` choisit 3 améliorations « façon de jouer » parmi les 10 du concept (dont au moins une d'information et une de risque) et écrit leurs fiches.
- 4 types de contenu (pièces, poupée plus petite, rare, vide) + piège.
- `equilibreur` : 15 minutes de progression.
- Critère : au simulateur, premier achat < 60 s, une nouveauté au plus toutes les 5 min sur 15 min, aucune attente sans choix > 2 min.

## Étape 5 — Critique et porte plaisir
- `joueur-critique` joue les 15 minutes et rapporte ; les problèmes graves sont corrigés (3 allers-retours max).
- `testeur` : GIF « TikTok » de 5 s (le meilleur moment) et build web jouable (`npm run build` + aperçu local).
- **Porte plaisir (arrêt)** : l'utilisateur joue 15 minutes. Critère écrit d'avance :
  1. As-tu envie de continuer à jouer ? (oui / non)
  2. Note de 1 à 10.
  3. Le GIF : tu t'arrêterais en scrollant ? (oui / non)
  4. L'arrivée des poupées est-elle trop lente ou trop plate ?
  Oui à 1 et 3 → on s'engage (phase suivante à écrire). Non → idée n°2, une seule fois (règle anti-boucle).

# Plan — phase « Squelette » (établi, arbre, automatisation, prestige)

Origine : retour de la porte plaisir du 2026-11-08 (docs/decisions.md, points 1 à 8). Fiche maîtresse : docs/mecaniques/arbre-de-competences.md (« arbre » ci-dessous) ; table-machine : docs/mecaniques/table-machine.md, Révision 1.
**Agents sautés dans toute la phase** : `artiste`, `sensation`, `ingenieur-son`, sauf pour corriger un défaut bloquant (texte illisible < 12 px, son absent ou saturé, geste invisible) ; style provisoire, sons et sensations déjà faits réutilisés. DA, skins et lisibilité fine viennent après la porte plaisir de cette phase.
Critères du simulateur : arbre §10 (P2', Ch1, M1d, Pr1, Pr2…), qui remplacent progression-15-min §6.4 et §R2.6.

## Étape 6 — Fiches du squelette (aucun code)
- `concepteur` : arbre-de-competences.md (établi et gestes, arbre du monde 1 chiffré, prestige, mondes 2 et 3 en squelette, critères du simulateur), table-machine.md révisée, ce plan. Agents sautés : tous les autres.
- Critère : la fiche contient un nœud par ligne avec nature, condition, prix, effet, « visible avant », pilier ; les tableaux des exigences 1, 2, 3 (arbre §8) n'ont aucune case vide ; aucune condition de temps dans l'arbre ; **l'utilisateur répond aux 3 questions de goût (arbre §14)** avant l'étape 7. **Fait le 2026-11-12** : réponses et correction de la manipulation (placement libre, double-clic, ouverture en boucle au socle) intégrées à l'arbre §2.2 à §2.4 et §14.

## Étape 7 — L'établi : déplacer, ouvrir (double-clic), vendre à la main ; nouvelle arrivée
- core : socle au bout du tapis ; feutre à **placement libre** (positions des poupées, aucun poste) ; cibles (comptoir) ; règle d'arrivée de l'arbre §2.4 (la suivante part quand il reste ≤ 1 poupée fermée devant soi, ≥ A = 4,0 s entre deux départs, glissement g) ; une ouverture à la fois. input : gestes de l'arbre §2.3 (choisir, ouvrir par double-clic, déplacer en maintenant le clic, vendre au comptoir, annuler, regarder, peindre, Grande) à la souris, au clavier, à la manette. render : établi vu de trois quarts, poupée saisie qui suit le curseur. Les outils et la boutique actuels restent branchés tels quels.
- Agents : `developpeur` → `relecteur` → `testeur` ; `equilibreur` si le critère 7' ou M1 échoue (A).
- Critère : tests Vitest (au plus 1 poupée fermée devant soi hors celle qui arrive ; écart entre deux départs ≥ A ; une poupée fermée laissée sur le feutre retient la suivante ; ouvrir au socle en boucle sans déplacement ; une 2e ouverture pendant une ouverture est refusée ; geste et touche donnent le même état) ; `npm run sim` : critères 1 à 6, 7', M1a–c, M2 passent, impression A0 et A1 (déplacer ne donne pas de cadence) ; testeur : chaque geste réussi à la souris, au clavier et à la manette (Non vérifié : moyen d'envoyer une manette dans Playwright ; sinon test unitaire de la table des actions manette, à dire dans le rapport), écart souris − touche ≤ 0,3 s (double-clic et vendre au comptoir compris), 20 ouvertures de suite au socle sans déplacement, poupée du socle et poupée ouverte ≥ 140 px, textes ≥ 12 px, règle d'arrivée tenue sur une partie de 3 min, GIF de 3 s « déplacer, double-clic, vendre ».

## Étape 8 — L'arbre, monde 1 jusqu'à la Grande
- data : l'arbre remplace `SHOP` (R1, R2, R3, M1, M2, M3, C1, C2, A1, A2, A3) ; suppression de `unlockDolls`, `unlockSeconds`, des verrous de la Grande et du Tapis rapide. core : objectifs, carrefours (structure), sauvegarde migrée (règle d'or 9). ui : panneau de l'arbre (4 états lisibles sans couleur, enfants visibles, silhouettes, 3 objectifs lointains). sim : politique d'achat « moins cher d'abord » et « branche d'abord » ; Deux mains (M3) ; garde hors coin ; Secouer.
- Agents : `developpeur` → `relecteur` → `testeur` → `equilibreur` (prix pour la chronologie de l'arbre §5).
- Critère : test Vitest « aucun nœud n'a de condition de temps ni de poupées posées » ; `npm run sim` : P1, P2' jusqu'à 20:00, Ch1, P3, M1 (a à d), D2, S1, G1 passent ; testeur : panneau lisible en niveaux de gris, textes ≥ 12 px, achat possible souris / clavier / manette.

## Étape 9 — Monde 1, suite : vitrine, oreille fine, carrefours, maudites, collectionneur
- Nœuds V1, R4, C3a/C3b, A4, A5a/A5b, C4 ; copeaux comptés (affichés, recul pas encore construit).
- Agents : `developpeur` → `relecteur` → `testeur` → `equilibreur`.
- Critère : `npm run sim` : P2' jusqu'à 35:00 (sans la machine, la chronologie de l'arbre §5 décalée est permise si l'écart reste ≤ 5:00), Ch1, Ch2, P6', P7 (V1'), P8', M1d ; testeur : GIF « ranger une Superbe dans la vitrine », symbole de maudite lisible en niveaux de gris.

## Étape 10 — Branche Atelier, tranche A (T1, T2, T7)
- Table-machine (fiche table-machine.md §3 tranche A + Révision 1) entre le tapis et l'établi ; mode construction ; geste « prendre sur la machine ».
- Agents : `developpeur` → `relecteur` → `testeur` → `equilibreur`.
- Critère : `npm run sim` : T1, T3, T7 (table-machine §9) au palier T+5, M1d sur 30 min ; testeur : T8 partiel (1re pose utile ≤ 60 s, partie de 10 min), case ≥ 56 px, images/s au seuil de la règle d'or 7 avec la table pleine.

## Étape 11 — Branche Atelier, tranche B (T3, T4, T5, T6, T8) et fin du monde 1
- Agents : `developpeur` → `relecteur` → `testeur` → `equilibreur`.
- Critère : `npm run sim` : T1 à T9 aux paliers T+15 et T+30 ; P2' de 0 à 55:00 (`pose` et `lent`, pire graine) ; P3b', P8', Ch1.

## Étape 12 — Le recul : Poupée du monde, copeaux, arbre des mains, ouverture du monde 2
- Nœud P★, écran des copeaux avant confirmation, recul (caméra), arbre des mains (H1 à H12), remise à zéro de l'arbre de l'atelier ; monde 2 : règle des maisons, K1 et K2 seulement (preuve que le recul change le jeu).
- Agents : `developpeur` → `relecteur` → `testeur` → `equilibreur`.
- Critère : `npm run sim` : Pr1 (minute 20 retrouvée en 2:00 à 6:40), Pr2 (1er recul 45 à 90 min, `pose` médiane ; `lent` pire graine ≤ 90 min), P2' 10 min après le recul ; test Vitest : sauvegarde avant et après le recul relue à l'identique, migration depuis la sauvegarde de l'étape 11 ; testeur : GIF de 5 s du recul.

## Étape 13 — Critique et porte plaisir du squelette
- `joueur-critique` joue de 0 au recul puis 10 min du monde 2 et rapporte ; ses 3 problèmes traités ou notés « reporté » (3 allers-retours max). `testeur` : build web jouable, GIF « TikTok » de 5 s.
- **Porte plaisir (arrêt)** : l'utilisateur joue jusqu'au recul (≈ 55 min) puis 5 min du monde 2. Critère écrit d'avance :
  1. As-tu envie de continuer après le recul ? (oui / non)
  2. Note de 1 à 10 (la porte précédente : 5).
  3. As-tu dû attendre pour débloquer quelque chose ? (réussi : non)
  4. Combien de fois as-tu hésité entre deux nœuds de l'arbre ? (réussi : au moins 3)
  5. Déplacer et ouvrir la poupée à la main (double-clic) : mieux que les boutons ? (oui / non)
  Oui à 1, non à 3, oui à 5 et note ≥ 7 → on s'engage dans la phase Contenu. Sinon : retour au concepteur avec les réponses (règle anti-boucle : le concept ne change pas sans un test raté contre ce critère).

# Phase « Contenu » (à découper après la porte plaisir du squelette)
- [HUMAIN] Discussion de la rareté (axes, raisons de ne pas ouvrir : arbre §9) avant toute fiche.
- Monde 2 complet, monde 3, la Mère et la fin, critère Pr3 (durée) ; puis DA définitive, skins, lisibilité fine (`artiste`, `sensation`, `ingenieur-son` reviennent).
