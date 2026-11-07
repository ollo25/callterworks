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
