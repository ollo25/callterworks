---
name: sons-lecons
description: Pièges et méthodes vérifiés pour les sons Kenney, la mesure de sonie et le limiteur Chrome
metadata:
  type: project
---

- Erreur : mesuré un son à t = 0 d'un OfflineAudioContext neuf, le DynamicsCompressorNode l'écrasait de ~14 dB. Correction : départ à 0,25 s (LOUDNESS.leadInSeconds) ; égalisation des fichiers calculée AVANT le limiteur.
- Erreur : curl vers kenney.nl = 403. Méthode qui marche : Playwright, `waitForEvent('download')` + clic `#donate-text` sur la page du pack (zip dans .playwright-mcp/).
- Méthode : page tests/audio/loudness.html, lire `window.__loudness` via browser_evaluate ; les variantes trop faibles en RMS (chip-lay-2, chips-handle-2, chips-stack-2, chips-collide-2/3) ont été écartées plutôt que forcées.
- Prettier réécrit les fichiers audio : le lancer sur ses propres fichiers (`npx prettier --write <fichiers>`) avant `--check`.
- Méthode (étape 3, trésor) : script playwright-core (cache npx, `--mute-audio` relu dans chrome://version), enveloppe `push` de `__matriochka.cues`/`.events` pour horodater, Espace toutes les 150 ms jusqu'au cue final. Python absent sur ce PC : éditer par un script node.
- Erreur : un cue ajouté à la famille `rare` à -3 dB sous `treasure` faisait échouer l'écart (3,03 dB). Correction : famille propre `counter` pour le tic, gain du final relevé de 2 dB (écart 1,0).
- Méthode (ton général) : la mesure d'énergie > 4 kHz ne voit pas les sons « stridents » dont l'énergie est basse (shake : 0 % > 4 kHz) ; ajouter la pondération A, et poser la question du son réellement entendu (le `click` de bouton précède le shake). Compensation de sonie : mesurer avec 0, puis fixer compensationDb = moyenne(A) − moyenne(X), remesurer (écart ≤ 0,04 dB). Les heredocs/`node -e` avec apostrophes imbriquées échouent : utiliser Edit.
- Étape 4 (nouveaux sons) : zips Kenney absents du disque -> re-téléchargés par playwright-core muet, `page.evaluate(() => document.querySelector('#donate-text').click())` (le `page.click` échoue : élément invisible en headless). Choix : analyser ~280 fichiers (part >4 kHz, centroïde, contour) hors ligne AVANT de choisir ; les sons Kenney « interface » (maximize, question, drop, confirmation) sont graves (0 % > 4 kHz).
- Erreur : lancer 2 mesures loudness.html en parallèle / éditer des fichiers pendant une mesure (HMR recharge la page) -> timeout 280 s. Correction : une seule mesure à la fois, timeout 550 s, ne rien éditer pendant. Mesure ≈ 4-5 min pour ~20 cues.
- Les événements de test posés par `game.purchased.push` déclenchent un faux `purchase` : ignorer dans cues.cjs.
- Étape 5 (Grande) : 3 cues sans nouveau fichier (réutilisation + `rate` bas). 1re mesure : écarts action 4,34 / feedback 4,58 ; correction : gainDb de palier -1,5 / -2,5 -> 2,84 / 1,01. Un son ralenti (rate 0,6-0,8) sort ~2-4 dB plus fort en RMS : prévoir un gain négatif. `buyGrande` ne pousse pas dans `purchased` : événement `grandeBought` ajouté dans feelEvents.ts. Tuer un processus (Stop-Process) refusé : laisser le Vite de mesure tourner et le signaler.
