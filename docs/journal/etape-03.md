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

- Testeur (Chrome 156 par playwright-core, `--mute-audio` prouvé dans chrome://version) : 6 GIF 960×540 (3,3 à 5,96 Mo) ; 59,7–59,9 i/s ; 15–23 appels au repos, 29 max ; 0 erreur console ; géométries 9 → 15 puis stables ; polices ≥ 13 px ; sonie par famille ≤ 2,6 dB, crête −1,1 dBFS ; AudioContext démarré au 1er appui. Couches : son, particules, nombre, compteur, rare cochés ; secousse graduée (0 → 0,057). Non vérifié à l'image : pause d'impact (réglée 0,06/0,12 s, testée par tests/feel.test.ts) et écrasement/étirement.
- Commit intermédiaire : 1f9081d.

- Joueur-critique (3 min 15, 115 ouvertures, navigateur muet) : 1) trésor : « +160 » 34 px contre 28 px pour « +4 », 0,6 s, caché par les pièces ; arrivée des 40 pièces muette (0 cue de 0,55 à 2,37 s). 2) en martelant, socle vide 39 % du temps, attente jusqu'à 10,95 s. 3) vide = résultat le plus long (1,75 s) ; 6 phrases, une contredit la note. Bon : son/image synchrones (0 ms), pas de bouillie (≤ 9 sons/s).
- Chef : 1 → sensation (chiffre) + ingenieur-son (tics et final), en parallèle ; 3 → sensation ; 2 → **reporté à l'étape 4** : c'est une règle de livraison du tapis (core + économie), hors du périmètre sensation/son de l'étape 3 ; candidat « tapis plus rapide » déjà noté, et question « arrivée trop lente ou trop plate ? » posée à la porte plaisir.

- ingenieur-son, retouche trésor : `treasureTick` (verre Kenney, 8 tics max, hauteur ×1,0 → ×1,9) puis `treasureEnd` à `coinsArrived` ; scénario trésor −22,9 dBFS, crête −3,3 ; famille rare 1,0 dB ; crête globale −1,13 dBFS. Cues graine 71 : tics de 0,68 à 1,48 s, final 1,55 s ; plus grand trou 0,22 s (contre 1,8 s).

- sensation, retouches : « +N » de 27 px (+4) à 53 px (trésor), visible 1,68 s pour le trésor (0,52 avant) ; vide 1,75 → 1,35 s ; 12 phrases (src/ui/quips.ts, déterministe) ; vide du cœur plus marqué (EMPTY_HEART_FX). Le tapis a dû passer à 3,6 s (critère 7) : accepté par le chef, `npm run sim` 7/7 relancé.
- Pas de 2e passage du joueur-critique : problèmes 1 et 3 corrigés et mesurés, 2 reporté ; quota 5 h à 71 %.

## Fichiers modifiés
- Créés : src/render/{juice,feelEvents,grade,openingFx,particles,treasureGlow}.ts ; src/audio/{engine,index,gameAudio}.ts ; src/ui/quips.ts ; tests/{feel,audio-data,quips}.test.ts ; tests/audio/{loudness,ecoute}.{html,ts} ; public/audio/ (30 fichiers Kenney) ; .mcp.json ; .claude/playwright-muet.json ; docs/gifs/etape-03-*.gif et .png, critique-03-*.png.
- Modifiés : src/data/{feel,audio,ui,texts,controls,palette,balance}.ts ; src/render/board.ts ; src/ui/hud.{ts,css} ; src/main.ts ; tests/game.test.ts ; docs/{architecture,environnement,licences,ia-a-declarer,decisions,plan}.md ; docs/mecaniques/boucle-de-base.md ; .claude/agents/*.md ; .claude/skills/mesure-et-preuve/SKILL.md.
- Tests : 166 ; lint, prettier, sim 7/7 OK.
- Commits : 1f9081d, 15fc6b7.
- Fin : 2026-11-07 15:50. Quota à la fin : 5 h 71 %, 7 j 41 %.
