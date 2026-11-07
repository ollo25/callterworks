# Étape 3 — Sensation et son de l'ouverture

- Début : 2026-11-07 14:28. Quota au début : 5 h 17 %, 7 j 32 %.

## Objectif
`sensation` : anticipation (la poupée tremble), impact, ouverture, pièces qui volent au compteur, « vide » (déception douce et drôle), rare (traitement unique). `ingenieur-son` : sons d'ouverture, pièces, vide, rare, d'après packs Kenney CC0, puis Freesound CC0, puis IA ; sonie mesurée ; page d'écoute tests/audio/ecoute.html. Critère : couches du skill sensation-de-jeu cochées pour chaque cas ; écart de sonie ≤ 3 dB ; GIF de chaque cas.

## Décisions
- Chef : sensation et ingenieur-son en parallèle sur des fichiers séparés ; le son est branché au jeu après la sensation (main.ts commun).

- ingenieur-son : 30 fichiers Kenney CC0 (Casino Audio, Impact Sounds, Interface Sounds) dans public/audio/, licence lue sur les pages et les License.txt ; aucun son IA. API `initAudio`, `playCue(name, value)`, `setVolume` (src/audio/index.ts) ; hasard de lecture par `createRng` sur une graine dédiée. Clic volontairement plus bas (−33), trésor ≈ 4 dB au-dessus des actions.

- sensation : 5 cas (anticipation graduée par couche, impact avec pause, pièces qui volent 3 à 16 disques, vide drôle avec 6 phrases, trésor unique en turquoise) ; réglages dans src/data/feel.ts ; événements `juice.subscribe` pour le son ; accessibilité `?shake=` `?flash=`. core/ intact.
- [agent] Lueur turquoise au cœur gardée quel que soit le contenu (tension) ; 6 phrases du vide et anneau en demi-cercle gardés : questions posées à l'humain à la porte plaisir.

- ingenieur-son, branchement : src/audio/gameAudio.ts abonné à `juice.subscribe` ; vide joué à `emptyLand` ; pièces ordinaires : au plus 6 petits sons par vague puis un son gradué ; trésor sans sons de pièce (cascade incluse).
- Utilisateur (≈ 15:10) : tout navigateur d'agent avec `--mute-audio`, sons mesurés hors ligne seulement, page d'écoute réservée à l'utilisateur. Chef : `.mcp.json` (serveur `playwright-muet`) + `.claude/playwright-muet.json`, règle dans docs/environnement.md, skill mesure-et-preuve et 8 agents ; navigateurs des plugins fermés.

## Problèmes rencontrés
- Avant la règle, l'ingenieur-son a joué des sons à voix haute dans le navigateur Playwright du plugin (non muet) : page d'écoute et ~50 s de jeu. Fermé.
- `curl` vers kenney.nl : 403 du serveur (pas un refus de permission) ; packs téléchargés par le navigateur Playwright via le lien officiel du site.
- OfflineAudioContext neuf : un son à t = 0 est écrasé ≈ 14 dB par le limiteur ; mesure démarrée à 0,25 s (noté dans docs/environnement.md).

## Résultats mesurés
- Sonie (RMS max 0,4 s, après limiteur, 6 graines) : action 2,0 dB d'écart, coins 2,6, anticipation 0,3, ui 0,0, rare 0,4 ; crête max −1,1 dBFS (limite −1,0). 141 tests.
- Sensation : 157 tests ; 17 à 23 appels de rendu au repos, 27 max pendant un trésor ; 60 i/s ; géométries 10 → 12 puis stables (45 s) ; trésor ≈ 2,35 s.
- Branchement : 157 tests ; scénarios de chevauchement : crête max −1,3 dBFS, sonie max −21,6 dBFS (pire cas naïf 40 sons). AudioContext démarré au premier appui (constaté dans un navigateur non muet).

## Fichiers modifiés
