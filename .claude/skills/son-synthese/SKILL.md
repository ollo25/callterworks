---
name: son-synthese
description: Conception sonore d'un jeu incrémental en Web Audio (sons synthétisés, variations, mixage, sonie mesurée). À charger pour créer, régler ou mesurer un son.
user-invocable: false
---

# Sons du jeu

## Principes
- Chaque action fréquente a un son court (< 300 ms), avec 2 à 4 variantes et une hauteur aléatoire ±5 à ±10 % (plages de départ).
- Le son suit la valeur : petite récompense = son léger ; jackpot = son plus riche, plus long, plus grave en dessous.
- Un son unique réservé au rare, jamais réutilisé.
- Limite de voix simultanées par son (ex. 6), sinon les sons répétés saturent.
- Musique d'ambiance discrète, en boucle, plus basse que les effets.

## Recettes de synthèse (Web Audio)
- **Clic / bois** : bruit court filtré passe-bande + enveloppe très courte (attaque ~1 ms, déclin 30–80 ms).
- **Pop / ouverture** : sinus avec glissement de hauteur vers le haut + petit bruit.
- **Pièces** : 2–3 sinus aigus désaccordés, déclins courts, en grappe décalée de 20–40 ms.
- **Explosion douce** : bruit filtré passe-bas qui se ferme + sinus grave qui descend.
- **Montée de suspense** : oscillateur dont la hauteur monte, volume qui gonfle.
Vérifier chaque nœud et paramètre dans la doc MDN de l'API Web Audio avant usage.

## Mixage et sonie (mesurés, pas jugés)
- Méthode et outil de mesure : voir docs/environnement.md (page tests/audio/loudness.html si elle est reprise).
- Mesurer **après** le limiteur. Écart de sonie entre sons d'une même famille : cible ≤ 3 dB.
- Crête maximale sous 0 dBFS avec marge. Volume général, effets et musique réglables séparément.

## Sources
Sons synthétisés en code, packs libres (licence vérifiée, notée dans docs/licences.md) ou générés par IA (notés dans docs/ia-a-declarer.md).
