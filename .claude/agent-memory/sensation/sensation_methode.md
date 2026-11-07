---
name: sensation-methode
description: Méthode qui a marché et erreurs corrigées pour le game feel de Matriochka (étape 3)
metadata:
  type: feedback
---

Méthodes qui ont marché
- Tout effet = fonction pure du temps de phase (`phaseTime`) : suit les phases écourtées (×3) sans état, et l'image et l'événement tombent au même instant. Détecteur d'événements séparé (`render/feelEvents.ts`), testable sans Three.js.
- Graduer sur une échelle logarithmique entre le plus petit et le plus gros gain (lus dans core), le trésor a son préréglage à part.
- Capturer sous Playwright : le jeu avance de 0,6 à 1 tick par capture, donc 1 capture ≈ 1 image du jeu. Planche Pillow (`py`) de 8 à 12 images, 640x400.
- Chercher des graines de démonstration avec `drawDoll` dans un script Node (import `file:///C:/...`).

Erreurs et corrections
- Plusieurs touches envoyées sans attendre que la phase quitte `choice` : la 2e écourte l'ouverture. Attendre `phase.kind !== 'choice'` après chaque appui.
- Flash en couleur rare sur fond ocre = vert boueux : flash crème, la couleur rare reste sur les rayons et le mot TRÉSOR.
- Textes qui jaillissent à 40 % de hauteur cachent la poupée : les mettre au-dessus (26 %).
- Ressort du compteur : une impulsion par pièce sature (plafond atteint pour 16 pièces). Part par pièce 0,15, finale ×2 ; simuler en Node avant de régler.
- Heredoc Bash avec accents/apostrophes échoue : outil Write puis `node fichier.cjs`. `rm -rf` refusé : ne pas contourner.
