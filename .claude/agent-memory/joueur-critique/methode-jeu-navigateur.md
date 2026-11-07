---
name: methode-jeu-navigateur
description: Methodes et erreurs de joueur-critique pour jouer Matriochka au navigateur automatise et mesurer
metadata:
  type: feedback
---
- Marche : un seul browser_run_code_unsafe de 150 s qui lit .note, .layer, boutons et body.innerText toutes les 100 ms, joue la politique optimale du sim, compte echantillons boutons inactifs / file pleine / socle vide. Economise le quota.
- Erreur : detecter TRESOR via innerText donne un faux instant (texte present dans le DOM avant la revelation). Correction : verifier par le compteur ou un element visible.
- Pas de Write/Edit pour cet agent : ecrire la memoire via Bash heredoc sans apostrophes.
- Captures Playwright : seulement dans .playwright-mcp/ du projet. Arreter le serveur vite avec TaskStop.
**Why:** quota serre (89 % sur 5 h le 2026-11-07).
**How to apply:** reprendre ce script pour chaque passe critique ; voir [[historique-critiques]].
