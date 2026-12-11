---
name: methode-fiches
description: Méthodes qui ont marché et erreurs à éviter pour écrire les fiches de mécanique de Matriochka (vendre/ouvrir, seuils, temps par profil, critères du simulateur, arbre et squelette)
metadata:
  type: feedback
---

- Pour que « vendre ou ouvrir » reste un choix : une variable visible change le prix mais PAS le contenu ; seuil t_d = P_poupée·g·M(t_{d+1}) + P_pièces·0,6 ; M(t) = Σ poids·max(f, t). Garder ≥ 1 note vendue et ≥ 1 ouverte par couche.
- Perte d'une règle simple = Σ (atteinte × base(d) × regret) : calcul à la main exact et rapide. Contrôle utile : refaire la récurrence et la comparer au simulateur avant d'en tirer des chiffres.
- Toujours chiffrer l'écart (belles ET meilleure « note seule »), pas seulement la lettre du critère (erreur étape 1).
- Trilemme : profondeur atteinte + gros lot visible + décision selon la couche se contredisent avec trop de couches ; leviers : nombre de couches, notes écartées et pondérées.
- Temps : penser au revenu PAR MINUTE ; tout gain de vitesse (appui retenu, animation, tapis, livraison) paie surtout le marteleur ou le peu profond : faire le tableau s/poupée × pièces/poupée par profil (posé, lent, pressé, marteleur) avant toute règle d'arrivée.
- Seul gain de cadence admissible : celui qui ne paie que le lecteur (ex. 2e poste : le marteleur est déjà borné par l'arrivée A).
- Marteler : revenu/min = (V_lu / V_aveugle) × B / max(T_lu, B) ; vérifier V_lu/V_aveugle ≥ 1,5 × T_lu/B (humain à 1,15 s, T ≈ 4,4 s).
- Une progression comptée en ouvertures/couches paie le marteleur : à écarter d'office ; les objectifs doivent exiger une action que le marteleur ne fait jamais (regarder, livrer, garder, peindre).
- Gros lot plus fréquent sans toucher aux seuils : garder P × moyenne constant. Queue haute des prix (rares très chères, vendues seules) : lire rapporte ×2.
- Lot énorme (Grande) dans un critère comparatif : valeur espérée (martingale), symétrie, contrôle de biais imprimé ; rapport des sommes sur ≥ 100 graines, jamais la médiane des rapports.
- Critère « A ≥ k × B » : lire dans src/sim/ ce que B fait avec les outils ; plafond = 1 + (r−1) × s ; le calculer AVANT de fixer k (P5 avait un plafond 1,036 < 1,05 : supprimé à l'étape 6).
- Avant d'accuser une mécanique, chercher la part qui existe sans elle ; un joueur simulé naïf se corrige dans sa politique, pas dans le jeu.
- Règle des 5 min : la tenir pour le LENT (minutes × 1,25) ; dans une fenêtre fixe de 15 min elle est impossible à l'argent (fenêtres disjointes) ; avec un contenu ouvert (arbre), la mesurer en ÉCARTS sur un chemin « moins cher d'abord ».
- Chronologie : faire un tableau minute / nœud / type / écart, vérifier écarts ET alternance des types, puis tout revérifier après chaque modification (erreur étape 6 : écart de 8 min oublié, un nœud compté deux fois).
- Prix d'un arbre : en minutes de revenu à la minute visée (stables entre économies) ; l'equilibreur les convertit.
- Automatisation : garde-fou = prime de la main ×M (seuils inchangés) ; machine seule / avec main ≈ 1/(1+(M−1)s) ; recalculer la moyenne pondérée des W (erreur 49 au lieu de 53).
- Nouveau contenu négatif : le tirer avant le vide (mêmes poupées pour une graine) et vérifier qu'il ne renverse aucune décision de profondeur.
- Poser le calcul de chaque phrase du joueur et de chaque montant (plage × base(d)), jamais de tête ; aucune auto-correction laissée dans une fiche.
- Taille à l'écran : px ≈ 800 × h / (2 × distance × tan(fov/2)).
- Pas de Bash dans cet agent : calculs à la main, toujours marqués « calcul à la main, non simulé » ; minutes visées marquées « estimation de conception ».
- Critères numérotés et chiffrés, marqués [RÉGLAGE] ou [CODE], avec un ordre de priorité pour l'equilibreur ; pour chaque critère existant : garder / réécrire / supprimer + raison.
- Recherche de référence (Scritchy Scratchy) : page Steam + presse + guides de fans marqués non officiels ; pas de vidéo possible : le dire et lister ce qui reste non vérifié.
- Critère sim vert mais critique « invisible » : lire la politique simulée (étape 8 : déplacement payé 0,4 s que l'humain ne fait pas ; étape 9 : objectifs poursuivis sans être affichés, coin toujours libre car séries sans `keep`) ; la règle doit marcher sans geste ni savoir caché : une fonction du core partagée UI/sim, + série « naïve » qui rejoue l'erreur humaine.
- Avant d'accepter « rien atteint en N min » : calculer la minute visée au revenu du critique ; si elle dépasse N, c'est le protocole qui change (durée de partie), pas le jeu.
- Une option sans usage visible (garder) : vérifier dans les données qu'un débouché existe (aucune commande en couche 1), l'afficher AVANT le choix, et tirer une part du contenu sur ce que le joueur a gardé ; deux chaînes en parallèle : étiquette figée jusqu'à l'action du joueur.
- Prix d'un écart = nœud + chiffres (N) + Grandes achetées dedans (le sim achète la Grande dès que payable et qu'aucun nœud ne l'est) ; ne jamais mettre deux gros achats N/Grande dans le même écart ; P3b (2:30 / 3:30) est plus serré que P2'.
- Multiplier les pièces/trésors paie le marteleur (il ouvre tout) ; multiplier les PRIX ne paie que celui qui vend : choisir les prix pour un bonus de risque (maudites, étape 9).
- Fréquence × multiplicateur d'une offre répétable : calculer le revenu par minute AVANT (C4 × 6 / 10 poupées = + 30 %) ; objectif rare (piège vu à la loupe ≈ 10 min) = objectif trop aléatoire pour P2'.
- Erreur étape 8 : K2 estimé + 3 à 5 %, mesuré + 9 % (K1 90 %) : une part de commandes taillée sur l'existant rend garder presque sans risque.
- Transmettre aux étapes suivantes les contraintes découvertes sans écrire leurs fiches ; tout ce qui touche concept.md (Fondations) va dans une section « Touche aux Fondations », jamais dans concept.md.
