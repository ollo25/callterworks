# Étape 5 — Critique et porte plaisir

- Début : 2026-11-07 (soir). Quota au début : 5 h 83 %, 7 j 59 %.

## Objectif
`joueur-critique` joue les 15 minutes et rapporte ; problèmes graves corrigés (3 allers-retours max). `testeur` : GIF « TikTok » de 5 s et build web jouable. Porte plaisir (arrêt) : l'utilisateur joue 15 minutes ; questions 1 à 4 du plan.

## Décisions
- Reprise 2026-11-08 00:51 (quota 5 h remis à zéro, 7 j 62 %). Utilisateur : priorité au problème 1 ; règle corrigée par le concepteur ; critère réfléchie ≥ 1,5 × marteler sur 15 min ; puis problèmes 2 et 3.

- concepteur, M1 : règle « une belle se vend cher » + piège au prix de la poupée + « renoncé » ; fiches révisées (boucle-de-base R3, progression R1, piège R1, loupe, commandes, peinture) ; liste de 22 points pour le developpeur (progression §R1.6).

## Problèmes rencontrés
- Joueur-critique (15 min lecteur graine 5531 + 4 min marteleur graine 5532, navigateur muet, 0 erreur console) : 1) de 0:28 à 6:28 aucune nouveauté, lire rapporte 49 à 99 pièces/min contre 373 pour le marteleur (carnet dès 1:15 chez lui) ; correction proposée : carnet en 2e article (≈ 100–120), profil « humain lent » et critère nouveauté avant 3:00, vente juste en couches 1–2. 2) dernière nouveauté à 10:09, boutique presque vide à 15:00, écran de 15:00 semblable à 0:20 ; proposition : objectif cher visible, trace de progrès dans le monde. 3) arrivée des poupées : file pleine 39 % (lecteur), socle vide 52 % (marteleur) ; proposition : tapis qui accélère quand socle et file sont vides (borné), rebond à l'arrivée. Bon : premier achat 0:28, attente max 3,2 s, un achat toutes les 1,5–2,5 min, piège doux, bulles par nouveauté. Captures : docs/gifs/critique-05-*.png.

## Résultats mesurés
- M1 implémenté (293 tests) : M1a réfléchie / marteler = 2,371 sur 15 min (100 graines ; min par graine 1,44) ; M1b minutes 1–5 = 1,521 / 2,398 / 2,445 / 1,742 / 2,836 (minute 1 par graine : min 0,27, médiane 1,60) ; M1c lent 1,989 ; M2 ÉCHEC (optimale / belles 1,033 pour 1,04) ; P0 6/7 (6a 0,97 pour 0,95) ; P5 ÉCHEC (posé 0,971) ; D1 15,7 % pour 15 %. Pièces par poupée : réfléchie 39,4, marteler 12,7.

## Fichiers modifiés

## Reprendre ici
- Arrêt quota : 5 h à 91 % (21:42) après le rapport du joueur-critique ; rien d'autre lancé. Remise à zéro à 00:10.
- Prochaine action : traiter ses 3 problèmes (concepteur sur 1 et 3 : ordre de la boutique, prix de vente couches 1–2, tapis qui accélère ; equilibreur ; developpeur), 3 allers-retours max ; puis testeur (GIF TikTok 5 s, build web), puis arrêt porte plaisir.
