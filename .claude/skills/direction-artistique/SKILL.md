---
name: direction-artistique
description: Méthode de direction artistique pour un dev sans compétence en art : fiche de style, palette, règles de forme, chaîne de production d'assets (y compris par IA), contrôle de cohérence sur captures. À charger pour créer ou juger tout visuel.
user-invocable: false
---

# Direction artistique

L'utilisateur n'a aucune compétence en art : il **choisit** entre des options, il ne crée pas. Ton travail est de lui proposer peu d'options très différentes, puis de faire respecter son choix partout.

## 1. La fiche de style (docs/style.md), source de vérité
- **Image de référence** choisie par l'utilisateur (une seule), et ce qu'on en garde.
- **Palette** : 1 couleur de fond, 2 couleurs principales, 1 couleur d'accent réservée aux récompenses, 1 couleur réservée au rare, 1 couleur danger. Valeurs dans src/data/palette.ts.
- **Formes** : proportions (rondes ou anguleuses), épaisseur des contours, niveau de détail maximum.
- **Lumière** : direction, dureté des ombres, ambiance (heure du jour).
- **Interdits** : ce qui casse le style (dégradés réalistes, textures photo, etc.).
- **Lisibilité** : contraste vérifié entre éléments importants et fond ; une information n'est jamais portée par la couleur seule (daltonisme).

## 2. Proposer des styles
- Même petite scène (1 objet principal, le sol, la lumière, le compteur) rendue dans 3 ou 4 styles **très différents**.
- Une capture par style, côte à côte, avec un nom court. L'utilisateur choisit en 2 minutes.

## 3. Chaîne de production d'un asset
1. Besoin écrit (objet, taille à l'écran, rôle, rareté).
2. Source : forme codée (préférée pour le simple) · pack libre (licence vérifiée et notée dans docs/licences.md) · génération IA (outil, invite et date notés).
3. Mise au style : palette, contours, échelle, origine.
4. Contrôle : capture en jeu à côté de 3 assets existants. Si ça « sort » du lot, on reprend.
5. Si IA : ligne ajoutée à docs/ia-a-declarer.md.

## 4. Contrôle de cohérence (à chaque étape visible)
Sur les captures fournies par le testeur, vérifier : palette respectée · contours identiques · échelle cohérente · lumière identique · lisibilité à 1280×800 · le rare se reconnaît immédiatement.
Rapport : liste des écarts avec la capture et la règle de la fiche enfreinte.

## 5. Images générées par IA : cohérence
- Une invite de base fixe (style, lumière, fond, cadrage), recopiée à chaque génération ; seul le sujet change.
- Générer en série, garder le lot le plus homogène, rejeter les « trop beaux » qui détonnent.
- Ne jamais mélanger plusieurs générateurs pour la même famille d'objets.
