---
name: sensation-methode
description: Méthode qui a marché et erreurs corrigées pour le game feel de Matriochka (étapes 3 et correctifs critique)
metadata:
  type: feedback
---

Méthodes qui ont marché
- Tout effet = fonction pure du temps de phase (`phaseTime`) : suit les phases écourtées (×3) sans état, et l'image et l'événement tombent au même instant. Détecteur d'événements séparé (`render/feelEvents.ts`), testable sans Three.js.
- Graduer sur une échelle logarithmique entre le plus petit et le plus gros gain (lus dans core), le trésor a son préréglage à part. Taille du « +N » = `amountFontPx` (grade.ts), testée.
- Capturer sous Playwright : 1 capture ≈ 1 tick. Planche Pillow (`py`). Navigateur muet : script Node `createRequire` vers le cache npx (playwright-core), `chromium.launch({channel:'chrome', args:['--mute-audio']})`, vérifier chrome://version avant. Vite sur un port à soi : `npx vite --port 5199 --strictPort` (en arrière-plan), arrêt `taskkill //PID`.
- Mesurer les textes en page : rAF + `getComputedStyle` (font-size × échelle de `transform`, opacité) par `.float` ; durée opaque (op ≥ 0,95) et visible (> 0,05).
- Un texte qui doit rester jusqu'à un événement : animation CSS en 2 temps (apparition `both` + effacement `forwards` retardé), suppression sur `animationend` du nom `hud-out` ; durée calculée depuis `openingTimeline` et le taux d'appui écourté.
- Phrases rangées par famille de note + motif (compteur, pas de hasard) ; heart/vide au cœur : multiplicateurs dans feel.ts.

Erreurs et corrections
- Plusieurs touches envoyées sans attendre que la phase quitte `choice` : la 2e écourte l'ouverture. Attendre `phase.kind !== 'choice'`.
- Flash en couleur rare sur fond ocre = vert boueux : flash crème.
- Textes qui jaillissent à 40 % de hauteur cachent la poupée : 26 % ; trésor : mot 17 %, nombre 32 %.
- Ressort du compteur : une impulsion par pièce sature ; simuler en Node avant de régler.
- Heredoc Bash avec accents/apostrophes/`${}` échoue (le shell interprète) : outil Write ou Edit ; `rm -rf` refusé : ne pas contourner.
- Raccourcir le vide (`emptyHold` 0.8 → 0.4) fait passer le critère 7 du simulateur (socle vide 4,1 → 5,2 %) : toute durée de `DURATIONS` touche l'économie, lancer `npm run sim` ; correctif trouvé = tapis 3,65 → 3,6 (fiche boucle-de-base dit 3,65 : à valider par le chef/l'équilibreur).

Étape 4 (nouveautés)
- Méthode : état de jeu posé en page (`window.__matriochka.game` : phase `choice`, `purchased.push`, `game.money.constructor` pour Decimal) + `KeyboardEvent` sur `window` : une capture par scénario, planche Pillow `py sheet.py` avec recadrage. Marche très bien, pas besoin de graine.
- Compteur qui « paie » : le core retire l'amende à la révélation, l'affichage ajoute `heldBackLoss` qui décroît à chaque disque parti (événement `trapDisc`) ; achat : `rollingPrice`. Tampon « Livré » synchronisé par un compteur dans `JuiceFrame` (`orderStamp`), la carte garde l'ancienne commande pendant le vol.
- Erreurs : heredoc Bash avec apostrophes dans un script JS échoue encore (utiliser Write/Edit) ; `python -` sans entrée bloque (TaskStop) ; `\`` copié dans un commentaire via Edit reste littéral.
