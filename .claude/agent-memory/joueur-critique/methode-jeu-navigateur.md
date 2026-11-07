---
name: methode-jeu-navigateur
description: Methodes et erreurs de joueur-critique pour jouer Matriochka au navigateur automatise et mesurer
metadata:
  type: feedback
---
- Navigateur : script Node playwright-core (cache npx, voir docs/environnement.md) avec chromium.launch channel chrome args --mute-audio ; lire chrome://version avant le jeu. Jamais les MCP des plugins (non muets).
- Marche (etape 3) : 3 graines x 65 s, 3 politiques (masher Espace toutes les 150 ms, reactif 350 ms, mixte avec ventes) ; enveloppe push de __matriochka.cues et .events pour horodater (performance.now) ; echantillons de phase toutes les 50 ms. Analyse par un 2e script sur rec.json. Le masher revele des attentes que la politique optimale cache.
- Marche : mesurer .float (taille, opacite, duree visible) par getComputedStyle pour juger la graduation des nombres.
- Planches PNG du testeur (docs/gifs/etape-NN-*.png) : moins cheres a lire que les GIF.
- Erreur : detecter TRESOR via innerText donne un faux instant. Correction : lire game.phase.slot.doll.content.
- Pas de Write/Edit : memoire via Bash heredoc quote sans apostrophes. Background auto apres 180 s : attendre la notification.
**Why:** quota et regle navigateur muet de l utilisateur (2026-11-07).
**How to apply:** reprendre ces scripts a chaque passe ; voir [[historique-critiques]].
