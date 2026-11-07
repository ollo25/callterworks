# Étape 4 — Premières nouveautés et 15 minutes de contenu

- Début : 2026-11-07 15:52. Quota au début : 5 h 71 %, 7 j 41 %.

## Objectif
`concepteur` choisit 3 améliorations « façon de jouer » parmi les 10 du concept (au moins une d'information, une de risque) et écrit leurs fiches ; 4 types de contenu (pièces, poupée plus petite, rare, vide) + piège ; `equilibreur` : 15 minutes de progression. Critère : au simulateur, premier achat < 60 s, une nouveauté au plus toutes les 5 min sur 15 min, aucune attente sans choix > 2 min. Reporté de l'étape 3 : attente du joueur qui martèle (socle vide 39 %).

## Décisions
- concepteur : 3 améliorations : loupe (information, 100 pièces), carnet de commandes (contrainte, 450), peinture dorée (risque, 750) ; palier 2 « commandes dorées » (950) ; piège aux couches 2 et 3 (amende 0,6 × base, jamais de dette) ; anti-attente = achat « tapis rapide » 3,6 → 3,3 s (livraison immédiate écartée : ne pas lire rapporterait plus) ; critères simulateur P0 à P7. Fiches : docs/mecaniques/{progression-15-min,piege,loupe,commandes,peinture-doree}.md. Découpe : 4a = piège, boutique + tapis rapide, loupe, profils et mode progression du simulateur ; 4b = commandes, peinture, commandes dorées.
- Chef : construire en 4a puis 4b (étape trop grosse pour un seul passage).

- Avant la reprise (demande de l'utilisateur, 19:19) : sons jugés stridents. ingenieur-son : mesure hors ligne de la part > 4 kHz et du centroïde (plus strident : coins 47,7 % / 3733 Hz ; open 4,3 %, aigus portés par la couche carton ; shake 0,0 %, 306 Hz) ; préréglages de ton A/B/C/D (`TONE_PRESETS`, `ACTIVE_TONE` = A) sur le bus des effets, sonie égalisée à 0,04 dB près ; section « Comparer le ton général » sur tests/audio/ecoute.html. Choix de l'utilisateur en attente ; le jeu reste sur A.

## Problèmes rencontrés

## Résultats mesurés

## Fichiers modifiés

## Reprendre ici
- Arrêt quota : 5 h à 85 % après les fiches du concepteur (aucun code de l'étape 4 écrit). Je n'ai pas lancé le developpeur : la tâche 4a est grosse et dépasserait 90 % en cours de route.
- Prochaine action : developpeur sur 4a (§9 de docs/mecaniques/progression-15-min.md : piège, boutique + tapis rapide, loupe, profils et mode progression du simulateur), puis relecteur, testeur, equilibreur.
