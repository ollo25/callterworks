# Architecture technique

État : fin de l'étape 0 (page 3D vide). À mettre à jour à chaque étape qui change la structure.

## Stack

- TypeScript strict + Vite 8.3.5, Vitest 5.0.5
- Three.js 0.186.1 (rendu 3D), break_eternity.js 2.1.3 (grands nombres, `core/numbers.ts`)
- Interface HTML/CSS par-dessus le canvas (rien pour l'instant)
- Plus tard : Electron + steamworks.js, démo web
- `npm run sim` : `node src/sim/simulate.ts` (TypeScript natif de Node, sans tsx). Node ne résout pas les imports sans extension : tout import relatif finit par `.ts`, vérifié par `tests/imports.test.ts`.

## Principe central

La logique du jeu ne dépend jamais du rendu. Le rendu lit l'état et l'affiche ; le simulateur utilise la même logique sans écran.

## Arborescence

```
index.html          page : un conteneur #app plein écran, aucun style de jeu
src/
  main.ts           point d'entrée : crée la scène, boucle d'images (pacing + horloge)
  core/             logique pure (n'importe jamais render/ ui/ audio/ platform/)
    clock.ts          horloge à pas fixe : temps réel -> ticks entiers, fraction `alpha` pour l'interpolation
    numbers.ts        Decimal (break_eternity) : num, formatNum, formatCost
  data/             contenu et réglages, aucune logique
    timing.ts         TICKS_PER_SECOND (20), MAX_FRAME_SECONDS
    graphics.ts       limite d'images, caméra, sol, lumières, ombre, paramètre ?debug
    palette.ts        couleurs (provisoires, gris) : seule source des couleurs
    audio.ts          volume général, limiteur, variation de hauteur (aucun son encore)
  render/           Three.js
    scene.ts          scène vide : fond, sol, soleil avec ombre douce, hémisphère, caméra, resize, dispose
  audio/
    synth.ts          briques Web Audio (bruit, volume + limiteur, enveloppe, ton, souffle), aucun son
  platform/
    pacing.ts         cadence d'images (fonction pure) : limite, 10 i/s sans focus
  sim/
    simulate.ts       simulateur sans affichage (vide : une ligne)
  ui/ input/        vides
tests/              numbers, clock, pacing, imports
```

## Boucle

`requestAnimationFrame` -> si l'onglet est caché : rien (ni tick, ni rendu) -> `pace` décide de dessiner (60 i/s en jeu, 10 i/s sans focus) -> `advance` exécute les ticks à 20/s (au plus `MAX_FRAME_SECONDS` de retard par image) -> `render(alpha)`.

## Règles

Voir CLAUDE.md (règles d'or). Rappel utile ici : couleurs dans `data/palette.ts`, réglages dans `data/`, rendu libère ce qu'il crée (`dispose`).

## Budget d'appels de rendu (provisoire)

- Page vide : 1 appel (mesuré avec `?debug`, `window.__matriochka.info.render.calls`, Chrome via Playwright, 2026-11-07).
- Budget provisoire de la page vide : 5 appels au plus. À remplacer à l'étape 1 par un budget de la scène avec poupée.
- `?debug` expose `window.__matriochka` = { info (renderer.info), clock }.
