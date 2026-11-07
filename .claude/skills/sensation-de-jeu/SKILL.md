---
name: sensation-de-jeu
description: Recettes de « game feel » (juice) pour rendre une action satisfaisante : anticipation, impact, réaction, récompense. À charger pour créer, régler ou juger le retour visuel et sonore d'une action.
user-invocable: false
---

# Rendre une action satisfaisante

Les durées et amplitudes sont des **plages de départ** à régler en regardant le GIF et en mesurant ; la décision finale vient du test humain.

## Les 4 temps d'une action
1. **Anticipation** (50–200 ms) : l'objet se prépare (se tasse, tremble, la musique retient).
2. **Impact** (1 image à 80 ms) : pause d'impact (hitstop 30–80 ms), flash, son le plus fort.
3. **Réaction** (100–400 ms) : éclats, particules, déformation (écrasement/étirement), secousse de caméra qui décroît.
4. **Récompense** (300–1 000 ms) : les pièces volent vers le compteur, le compteur gonfle puis revient, son « caisse ».

## Couches de retour (cocher pour chaque action)
- [ ] Son principal + variation (hauteur aléatoire ±5 à ±10 %, 2 à 4 variantes)
- [ ] Particules (nombre et taille selon la valeur gagnée)
- [ ] Déformation de l'objet (échelle 0,85–1,15, ressort amorti)
- [ ] Secousse de caméra proportionnelle (petite pour 1 €, grosse pour un jackpot)
- [ ] Pause d'impact sur les gros événements seulement
- [ ] Nombre qui jaillit (« +12 »), taille selon la valeur
- [ ] Le compteur réagit (rebond, couleur)
- [ ] Un événement rare a un traitement à part (ralenti, lumière, son unique)

## Règles
- **Graduation** : l'intensité suit la valeur. Si tout explose, plus rien n'impressionne.
- **Lisibilité d'abord** : un effet ne cache jamais l'information utile.
- **Répétition** : une action faite 1 000 fois doit rester agréable. Raccourcir et varier, ne pas alourdir.
- **Réglage d'accessibilité** : intensité de secousse et de flash réglable, 0 possible.
- **Cohérence** : mêmes courbes d'amorti partout (définies une fois dans src/data/feel.ts).

## Rareté et suspense
- Montrer que quelque chose de rare *peut* arriver avant qu'il arrive (lueur, son, tremblement).
- Le rare a son propre son et sa propre couleur, jamais réutilisés ailleurs.
- La « presque réussite » visible (le jackpot raté de peu) crée l'envie de recommencer ; ne jamais mentir au joueur sur les probabilités.

## Vérification
Le testeur filme un GIF de l'action. L'agent sensation vérifie la liste ci-dessus image par image et note ce qui manque. Le verdict « c'est satisfaisant » appartient à l'humain.
