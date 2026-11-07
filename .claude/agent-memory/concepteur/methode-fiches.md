---
name: methode-fiches
description: Méthodes qui ont marché et erreurs à éviter pour écrire les fiches de mécanique de Matriochka (modèle vendre/ouvrir, seuils par couche, temps, critères de simulateur)
metadata:
  type: feedback
---

- Pour que « vendre ou ouvrir » reste un choix : une variable visible change le prix mais PAS le contenu (note) ; le seuil dépend de la note et de la couche. Calcul : t_d = P_poupée·g·M(t_{d+1}) + P_pièces·0,6 ; M(t) = Σ poids·max(f, t).
**How to apply:** à chaque nouveau contenu, recalculer les seuils ; garder ≥ 1 note vendue et ≥ 1 ouverte par couche.

- Perte d'une règle simple = Σ (atteinte sous cette règle × base(d) × regret de la case) (lemme de différence de performance) : calcul à la main exact et rapide.
- Erreur de l'étape 1 : critère « une même note change selon la couche » satisfait à la lettre mais belles = 97 % de l'optimale. Toujours chiffrer l'écart (belles ET meilleure règle « note seule »), pas seulement la lettre.
- Trilemme découvert (révision 1) : profondeur atteinte souvent + gros lot visible + décision dépendant de la couche se contredisent avec trop de couches ; leviers : nombre de couches, notes plus écartées et pondérées (Superbe rare).
- Penser au revenu PAR MINUTE : le tapis doit aller à peu près à la vitesse du joueur qui lit (≈ temps par poupée de l'optimale), sinon la stratégie peu profonde gagne par minute ; vérifier belles par minute.
- Donner à l'équilibreur un ordre de priorité des critères en cas de conflit : il n'a alors aucune décision de design à prendre.
- Pas de Bash dans cet agent : calculs à la main, toujours marqués « calcul à la main, non simulé ».
- Critères du simulateur numérotés et chiffrés ; marquer chaque changement [RÉGLAGE] (src/data/) ou [CODE].
- Transmettre aux étapes suivantes les contraintes découvertes sans écrire leurs fiches.
