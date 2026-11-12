# Étape 6 — Squelette du gameplay (fiches et plan, aucun code)

- **Début** : 2026-11-11 23:41 (heure du PC). Quota au début : 5 h 2 %, 7 j 0 % (`.claude/usage.json`, lu à 23:41, vieux de 5 s).
- **Objectif** : rôle `concepteur`. D'après le retour de la porte plaisir du 2026-11-08 (decisions.md, 1re ligne, points 1 à 8 ; docs/retours/2026-11-08-porte-plaisir-5-min.md) : écrire docs/mecaniques/arbre-de-competences.md, mettre à jour docs/mecaniques/table-machine.md, découper docs/plan.md en étapes avec critère, lister les critères du simulateur à réécrire. Aucun code. Porte de validation humaine à la fin (changement important).

## Décisions
- Forme : arbre de compétences par monde (6 branches) + arbre permanent des mains (12 nœuds, copeaux). Raison : préférence de l'utilisateur, nœuds suivants visibles, carrefours contre les critiques de Keep on Mining!.
- Déblocages : pièces + objectifs de choix ; verrous de temps et de poupées supprimés, Tapis rapide supprimé, la Grande suivante offerte dès la fin de la précédente. Raison : exigence 1.
- Prestige : 2 reculs (≈ 55 et ≈ 113 min) + la Mère ; arbre de l'atelier remis à zéro, arbre des mains permanent. Raison : renouvellement sans punition (question 1 à l'humain).
- Établi manipulé à la main, chaque geste avec touche et manette ; le cœur ne se secoue ni ne se regarde. Raison : exigence 5, règle d'or 8.
- Arrivée : une place d'attente, la suivante part à la prise, A = 4,0 s. Raison : exigence 6 ; M1 inchangé (calcul à la main).
- Critères du simulateur : 5 supprimés, 5 réécrits, 2 étendus, 6 nouveaux (arbre §10).
- Table-machine = branche Atelier, T1 ≈ 19:30.
- 3 points touchent aux Fondations (garder, « à la main », durée du pressé) : à trancher par l'utilisateur ; docs/concept.md non modifié.
- Toutes ces décisions sont copiées en haut de docs/decisions.md (8 lignes « [agent] concepteur », 2026-11-11).

## Problèmes rencontrés
- Scritchy Scratchy : aucune vidéo regardable par l'agent ; manipulation des tickets sur la table, disposition et manette non vérifiées (arbre §2.1). Sources : page Steam, The Escapist, gaming.net, deux guides non officiels, un résumé automatique d'avis.
- Article de PC Gamer : page tronquée, rien de lisible.
- Le mot « pilier » n'existe pas dans docs/concept.md (recherche : 0 occurrence) ; 4 piliers identifiés à partir des Fondations et de « Pourquoi ce concept » (arbre §1).
- 1re version de la chronologie du monde 2 : écart de 8 min avant le 2e recul ; corrigé (nouveautés toutes les ≈ 4:30, recul à ≈ 113 min).
- 1re version du décompte : la Mère comptée comme nœud en plus de P★3 (69) ; corrigé à 68 nœuds.
- Non vérifié : API Gamepad du navigateur et d'Electron, vibration (à vérifier par le développeur avant l'étape 7).

## Résultats
- 68 nœuds : Information 7, Risque 10, Contrainte 10, Combinaison 6, Automatisation 8, Collection 5, Échelle 7, Révélation 4, Confort 1, chiffres 10 (15 %, dont 3 « +x % »).
- Monde 1 : 28 nœuds, 23 nouveautés façon de jouer en ≈ 55 min, plus grand écart 3:30 posé / 4:22 lent (estimation de conception, non simulée).
- Total : 50 nouveautés, ≈ 3 h 03 posé, ≈ 3 h 50 lent (estimation de conception).
- Aucun calcul simulé : tous les chiffres sont à la main.

## Fichiers modifiés
- docs/mecaniques/arbre-de-competences.md (nouveau)
- docs/mecaniques/table-machine.md (Révision 1, passages remplacés marqués)
- docs/mecaniques/progression-15-min.md, docs/mecaniques/la-grande.md (une note « remplacé le 2026-11-11 » en tête)
- docs/plan.md (phase Squelette, étapes 6 à 13 ; phase Contenu en titre)
- docs/decisions.md (8 lignes en haut)
- docs/journal/etape-06.md

## Fin
- **Fin des fiches** : 2026-11-12 01:57 (heure du PC). Quota à la fin : 5 h 10 %, 7 j 2 % (`.claude/usage.json`).
- Aucun code modifié : `npm test` et `npm run lint` non lancés (rien à tester).
- En attente : validation de l'utilisateur (porte de validation, 3 questions de goût, 3 points touchant aux Fondations).

## Validation (2026-11-12)
- L'utilisateur valide le squelette avec une correction prioritaire de la manipulation : placement libre, aucun poste, maintenir le clic pour déplacer, double-clic pour ouvrir, ouverture en boucle au socle sans déplacer, clavier / manette gardés.
- Intégré par le chef de projet : arbre §2.2 (espace), §2.2 bis (à quoi sert de déplacer), §2.2 ter (recalcul à la main de M1 : cadences 4,0 / 4,7 = 0,85 ; sans écart minimal A entre départs, 3,0 s et 0,64 : M1 casserait), §2.3 (gestes), §2.4 (règle d'arrivée), M3 « Deux mains », §10, §11, §13, §14, §15 ; table-machine R1.1, R1.3, R1.4, R1.11 ; plan étape 7.
- Vérifié : `src/data/controls.ts` n'a pas de touche de livraison ; « Livrer » prend C.
- Fondations 1 à 3 acceptées (docs/concept.md mis à jour) ; questions de goût répondues ; décisions de l'utilisateur en haut de docs/decisions.md.
- Quota au moment de la validation : 5 h 10 %, 7 j 7 %.
