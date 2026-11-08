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
- Tout gain de temps (appui retenu, animation écourtée) change le temps par poupée : recalculer tapis et critère d'attente tout de suite (révision 2 : −1 s/poupée → tapis 4,5 → 3,6 s).
- Rendre un gros lot plus fréquent sans toucher aux seuils : garder P × moyenne constant (aucun seuil de la récurrence ne bouge).
- Taille à l'écran : px ≈ 800 × h / (2 × distance × tan(fov/2)) ; caméra qui plonge de k = rétrécissement garde la poupée à taille constante.
- Erreur révision 2 : ratios « ≈ N ventes » faits de tête et faux ; toujours poser la division.
- Donner à l'équilibreur un ordre de priorité des critères en cas de conflit : il n'a alors aucune décision de design à prendre.
- Pas de Bash dans cet agent : calculs à la main, toujours marqués « calcul à la main, non simulé ».
- Critères du simulateur numérotés et chiffrés ; marquer chaque changement [RÉGLAGE] (src/data/) ou [CODE].
- Transmettre aux étapes suivantes les contraintes découvertes sans écrire leurs fiches.
- Automatisation (fiche table-machine) : une machine qui encode la stratégie optimale rend la main inutile ; garde-fou = prime de la main ×M sur ventes ET ouvertures (seuils inchangés) ; machine seule / avec main ≈ 1/(1+(M−1)s), s = part de valeur passant par la main.
- Erreur table-machine : valeur d'une poupée prise = seuil d'ouverture (49) au lieu de la moyenne pondérée des W (53) ; toujours recalculer la moyenne pondérée.
- Étape 4 : tout gain de vitesse (tapis, livraison immédiate) profite surtout aux stratégies peu profondes par minute ; toujours faire le tableau s/poupée × pièces/poupée par profil (posé, pressé) avant de proposer une règle anti-attente.
- Règle des 5 min : la tenir pour le joueur LENT (revenu ≈ 0,8×, minutes ×1,25) et garder une nouveauté ≥ minute 10 pour le rapide ; il faut 4 nouveautés en 15 min (palier 2 = combinaison bon marché en données).
- Nouveau contenu négatif : le placer avant le vide dans l'ordre du tirage (mêmes poupées pour une graine) et vérifier qu'il ne renverse aucune décision qui porte la profondeur (4a).
- Erreur étape 4 : affirmé qu'une commande « pousse à ouvrir » sans calcul (faux pour o5) ; poser le calcul de chaque phrase du joueur.
- Étape 5 (marteler) : revenu par minute = (V_lu / V_aveugle) × B / max(T_lu, B) ; le tapis B plafonne le marteleur, donc l'accélération ne compte pas ; vérifier V_lu/V_aveugle ≥ 1,5 × T_lu/B avec un humain à 1,15 s (T ≈ 4,4 s).
- Levier qui a marché : queue haute des prix (notes rares très chères, vendues seules) : lire rapporte ×2 sans perdre la profondeur ; décomposer l'espérance de l'aveugle par couche (76 % venait du cœur).
- Critères par minute avec gros lots rares : rapport des sommes sur ≥ 100 graines, jamais la médiane des rapports (asymétrie). Minute 1 : la réserve de départ avantage le marteleur.
- Lot unique énorme (Grande × 96) dans un critère comparatif : le compter à sa valeur espérée (martingale : révélations retirées, outils comptés) ; justifier sans assouplir = même espérance + symétrie + « ne fait pas passer seul » + contrôle de biais imprimé.
- Avant d'accuser une mécanique d'un échec, chercher la part qui existe sans elle (P5 1,016 sans Grande) ; un joueur simulé naïf (dernier pot dépensé avant la Grande) se corrige dans sa politique, pas dans le jeu.
- Étape 5 (P2) : payée à l'argent, une boutique ne tient pas « 5 min » pour rapide ET lent (fenêtres de prix disjointes dès revenu ×1,8) ; marche : déblocage à D poupées posées (borné par le tapis : ≤ 1 + t/intervalle) OU temps T (filet du très lent).
- Attente de qui joue plus vite que le tapis = plancher 1 − s_jeu/intervalle : critère sur l'excès, pas sur l'attente brute ; tout gain de vitesse paie le marteleur ou casse le critère 7 (posé ≈ rythme du tapis).
- Contrôle utile : refaire la récurrence (W par couche/note) et la comparer au simulateur (aveugle 12,88 contre 12,98) avant d'en tirer des chiffres.
- Erreur étape 5 : une auto-correction laissée dans une fiche (pièces de couche 1) ; poser chaque montant (plage × base(d)) avant d'écrire.
- Critère « A ≥ k × B » entre deux stratégies : lire dans src/sim/ ce que B fait avec les outils (belles+ joue optimal dès qu'elle regarde ou peint) ; plafond = 1 + (r−1) × s (s = part de valeur sans outil) ; le calculer AVANT de fixer k.
- Une règle de progression comptée en ouvertures/couches paie le marteleur et fausse vendre/ouvrir : à écarter d'office.
