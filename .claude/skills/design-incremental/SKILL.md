---
name: design-incremental
description: Méthode de conception d'un incrémental court et actif (boucle, améliorations, rythme, prestige, fin). À charger pour concevoir ou juger une mécanique, une amélioration ou une courbe de progression.
user-invocable: false
---

# Concevoir un incrémental court et actif

Les chiffres ci-dessous sont des **cibles de départ**, pas des faits : elles se vérifient au simulateur (`npm run sim`) et au test humain. Toute cible changée est notée dans docs/decisions.md avec l'ancienne valeur et la raison.

## 1. La boucle centrale (à écrire en 1 phrase avant tout code)
Action → récompense visible → dépense → l'action devient plus forte ou différente.
- L'action se comprend sans texte, en moins de 3 secondes.
- Chaque action a un **enjeu** (risque, choix, hasard ou habileté). Une action sans enjeu devient du travail.
- La récompense est **visible dans le monde** (objets, piles, transformation de l'espace), pas seulement un chiffre.

## 2. Deux sortes d'améliorations
- **Chiffres** (+x %, plus vite) : nécessaires, mais seules elles rendent le jeu vide.
- **Façon de jouer** : nouvelle action, nouveau choix, nouvelle contrainte, nouvelle information, automatisation d'une décision.
Règle : à tout moment des 30 premières minutes, la prochaine amélioration « façon de jouer » est à moins de 5 minutes (cible de départ). Le testeur mesure l'écart réel.

## 3. Types de nouveautés à faire tourner
Information (voir avant de choisir) · Risque (gros gain possible, perte possible) · Collection (séries à compléter) · Combinaison (deux éléments qui se renforcent) · Contrainte (objectif imposé, commande) · Échelle (l'objet devient géant, le lieu grandit) · Automatisation (une décision qu'on ne fait plus soi-même) · Révélation (le monde est plus grand que prévu).
Ne pas enchaîner deux nouveautés du même type.

## 4. Rythme cible d'un jeu de 3 à 6 h (à mesurer)
- 0–10 s : première action et première récompense.
- 0–60 s : premier achat.
- 5 min : le joueur a fait au moins un vrai choix.
- 15–30 min : première automatisation partielle.
- 45–90 min : premier prestige ou changement de monde.
- Fin : une vraie fin, avec un moment spectaculaire. Le joueur doit pouvoir dire « j'ai fini ».

## 5. Économie (règles techniques)
- Coûts géométriques : `cout(n) = base × croissance^n`, croissance typique 1,07 à 1,25 (à régler au simulateur).
- Revenus qui croissent moins vite que les coûts d'un même palier, puis un multiplicateur (prestige, combinaison) relance.
- Aucune attente morte de plus de 2 min sans choix possible (à mesurer).
- Toutes les valeurs dans src/data/, jamais en dur.

## 6. Prestige
- Le joueur doit **vouloir** le faire : il voit ce qu'il gagne avant de confirmer.
- Après un prestige, les 2 premières minutes vont 3 à 10 fois plus vite que la première fois (cible de départ).
- Chaque prestige débloque au moins une nouveauté « façon de jouer ».

## 7. Fiche d'une mécanique (à remplir avant de la donner au développeur)
- Nom, phrase du joueur (« maintenant je peux… »).
- Type de nouveauté (section 3), enjeu, ce qu'on voit à l'écran.
- Quand elle arrive (minute visée), ce qu'elle coûte.
- Comment on saura qu'elle marche : mesure du testeur + question au joueur humain.

## 8. Signaux d'alerte
Une amélioration qu'on achète sans regarder · une ressource qu'on ne dépense jamais · un écran où l'on attend sans rien faire · une mécanique qu'on ne voit pas dans un GIF · un choix évident (toujours la même option).
