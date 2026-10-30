# Étape 22 – Rendu et animations

- **Début** : 2026-10-30 15:58 UTC. Quota au début : 5 h 50 %, 7 j 21 %.

## Objectif

Les 6 mécanismes et la lampe en 3D (jouets en bois et laiton, silhouettes reconnaissables), animations scénarisées de durée exacte, caméra qui suit la réaction (activable) en plus de la caméra libre, un son par mécanisme (synthèse). Vérifier : captures, suite d'images, ≥ 60 i/s, texte ≥ 12 px.

## Décisions

- Modèles faits en code (aucun asset externe) : dominos noirs à points, rampe + bille, levier coudé sur pivot, seau cerclé de laiton sous robinet, ballon rouge à ficelle, cloche en laiton sur portique, lampe de bureau ; fourche et porte ET : planche + flèches (non posables).
- Rendu en InstancedMesh (budget d'appels). Miroir du levier par la pose, jamais d'échelle négative.
- Animations calées sur la durée du mécanisme (fractions dans `ANIM`, data/graphics.ts) ; réarmement visuel : animation rejouée à l'envers sur `rearmTicks` à partir du tick de la lampe. core/ : ajout de `sim.events.reached` (testé).
- `TASK.litTicks` 30 → 16, `rampTicks` 3.
- Caméra qui suit : touche C + bouton HUD, désactivée par toute manipulation de caméra.
- Sons synthétisés (src/audio/synth.ts), réglages dans `SYNTH` et `SOUNDS` (data/audio.ts) ; volume général 0,35 → 0,7. Mesure de sonie : tests/audio/loudness.html (navigateur).
- Debug : `?machine=N`, `?cam=…`, `?fill`.

## Problèmes rencontrés

- Relecteur + testeur : `?machine=3` plantait (TypeError `minIntervalMs`, pas de son pour fourche et porte ET, cast `as SoundId` masquait l'erreur). Corrigé : `SOUNDS` typé `Record<SoundId,…>`, sons et modèles ajoutés ; vérifié sans erreur, 60 i/s.
- Relecteur : réglages audio et d'animation en dur, closure et `map` à chaque image, plafond de dt en dur. Corrigés (SYNTH, ANIM, FOLLOW.maxDt, progressAt).
- Testeur : boutons « Images » et « Caméra » collés → 8 px d'écart.
- Restant : moment de la frappe de cloche approximatif ; HUD haut à 2 px de la grille en vue d'édition ; sons non écoutés par un humain.

## Résultats mesurés

- npm test : 158 tests, 19 fichiers ; lint, build, prettier, sim (inchangé) : OK.
- Chrome 1280×800 : départ 60 i/s, 28 appels de rendu ; six mécanismes 59-61 i/s, 64 appels ; `?fill` (3 étages 6×6) 60 i/s, 75 appels ; `?machine=3` 60 i/s, 38 appels. Limite F : 60 / 161-165 / 30.
- Police min 12 px, aucun chevauchement de texte. Caméra qui suit : pas max 0,177 unité par image.
- Sonie : écart 2,85 dB (≤ 3), crête max −8,28 dBFS.
- Captures : captures/etape-22-ensemble, -levier, -cloche, -lampe, -seq-1 à -seq-6.

## Fichiers modifiés

- Créés : render/easing.ts, animation.ts, models.ts, instances.ts, lamp.ts, follow.ts ; audio/synth.ts ; tests/audio/loudness.html et .ts, tests easing, animation, audio-data.
- Modifiés : render/tower.ts (réécrit), editor.ts ; audio/sfx.ts (réécrit) ; data/audio, graphics, task, texts ; ui/hud.ts ; input/actions.ts ; main.ts ; core/tick.ts ; index.html ; docs/architecture.md, environnement.md.
- **Fin** : 2026-10-30 16:23 UTC. Quota à la fin : 5 h 79 %, 7 j 26 %.
- **Commit** : 4dc81fe.
