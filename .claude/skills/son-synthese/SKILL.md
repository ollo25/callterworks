---
name: son-synthese
description: Conception sonore d'un jeu incrémental en Web Audio (sons enregistrés libres ou IA, variations, superposition, mixage, sonie mesurée). À charger pour choisir, intégrer, régler ou mesurer un son.
user-invocable: false
---

# Sons du jeu

## Sources (décision de l'utilisateur, 2026-11-07)
La synthèse en code n'est plus la base des sons. Par ordre de préférence :
1. Packs **Kenney** en CC0 : Casino Audio, Impact Sounds, Interface Sounds (kenney.nl).
2. **Freesound** filtré sur la licence CC0.
3. Générateur **IA**, seulement si rien ne convient.

- Chaque fichier externe est noté dans docs/licences.md : date, fichier, URL de la page, licence **lue sur la page** (pas supposée), comment elle a été vérifiée.
- Chaque son IA est noté dans docs/ia-a-declarer.md.
- Ne demande jamais à l'humain d'aller chercher un son. Si un téléchargement est impossible (réseau, commande refusée), dis-le et ne contourne pas.
- Fichiers dans `public/audio/` (format lisible par le navigateur, vérifié), noms clairs, découpés et sans silence en tête.

## Rôle du code
Le code ne fabrique pas le son ; il le **travaille** :
- variations de hauteur (±5 à ±10 %, plages de départ) et choix aléatoire parmi 2 à 4 variantes ;
- superposition de couches (ex. bois + pièces + grave pour un gros gain) ;
- mixage par famille (bus effets, musique, général) ;
- égalisation de sonie : gain par fichier calculé d'après la **mesure**, rangé dans src/data/.
Paramètres dans src/data/ (jamais en dur). Vérifier chaque nœud Web Audio dans la doc MDN avant usage.

## Principes
- Action fréquente : son court (< 300 ms), plusieurs variantes, entendu 1 000 fois sans lasser.
- Le son suit la valeur : petite récompense = léger ; gros gain = plus riche, plus long, plus grave en dessous.
- Un son unique réservé au rare, jamais réutilisé ailleurs.
- Limite de voix simultanées par son (ex. 6).
- Musique d'ambiance discrète, plus basse que les effets.

## Mixage et sonie (mesurés, pas jugés)
- Méthode et outil de mesure : voir docs/environnement.md.
- Mesurer **après** le limiteur. Écart de sonie entre sons d'une même famille : ≤ 3 dB.
- Crête sous 0 dBFS avec marge. Volume général, effets et musique réglables séparément.

## Validation par l'humain
Page d'écoute `tests/audio/ecoute.html` : un bouton par son du jeu (avec ses variantes et ses couches), nom et rôle écrits à côté. L'humain valide à l'oreille en 1 minute ; l'agent pose des questions précises (« le son du vide est-il trop triste ? »), jamais « ça sonne bien ».
