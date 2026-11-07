# Architecture technique

État : étape 1, révision 1 de la fiche (boucle de base en formes grises, 5 couches, trésor du cœur). À mettre à jour à chaque étape qui change la structure.

## Stack

- TypeScript strict + Vite 8.3.5, Vitest 5.0.5
- Three.js 0.186.1 (rendu 3D), break_eternity.js 2.1.3 (grands nombres, `core/numbers.ts`)
- Interface HTML/CSS par-dessus le canvas (`src/ui/`)
- Plus tard : Electron + steamworks.js, démo web
- `npm run sim` : `node src/sim/simulate.ts` (TypeScript natif de Node, sans tsx). Node ne résout pas les imports sans extension : tout import relatif finit par `.ts`, vérifié par `tests/imports.test.ts`.

## Principe central

La logique du jeu ne dépend jamais du rendu. Le rendu lit l'état et l'affiche ; le simulateur utilise la même logique (`core/game.ts`) sans écran.

## Arborescence

```
index.html          page : un conteneur #app plein écran, aucun style de jeu
src/
  main.ts           point d'entrée : partie (graine ?seed=N), scène, plateau, interface, clavier, boucle d'images
  core/             logique pure (n'importe jamais render/ ui/ audio/ platform/)
    clock.ts          horloge à pas fixe : temps réel -> ticks entiers, fraction `alpha` pour l'interpolation
    numbers.ts        Decimal (break_eternity) : num, formatNum, formatCost, roundHalfUp
    rng.ts            générateur à graine (mulberry32) + deriveSeed(graine, numéro) : un flux par poupée livrée
    doll.ts           poupée (couche, note, contenu : poupée, pièces, trésor, vide), prix, bornes des pièces et du trésor, tirage pondéré des notes, drawDoll(graine, numéro), dollHeight
    game.ts           état (argent Decimal, file, tapis, phase du socle), actions vendre/ouvrir, step() = 1 tick, chronologie de l'ouverture
  data/             contenu et réglages, aucune logique
    balance.ts        notes, valeurs par couche, probabilités, pièces, tapis/file, réglages et critère du simulateur
    feel.ts           durées (s), amplitudes, tailles des poupées
    board.ts          profil de la poupée, positions du socle/tapis/file, pièces
    controls.ts       touches (KeyboardEvent.code) et paramètre ?seed
    ui.ts · texts.ts  tailles de texte (px) · textes français
    timing.ts · graphics.ts · palette.ts · audio.ts   cadence, caméra/lumières/?debug, couleurs (provisoires, gris), son
  render/           Three.js
    scene.ts          scène : fond, sol, soleil avec ombre douce, hémisphère, caméra, resize, dispose
    board.ts          socle, tapis, poupées (réserve d'objets réutilisés), pièces (InstancedMesh) ; poses calculées depuis (phase, ticks + alpha)
    dollGeometry.ts   géométries partagées : moitié basse, moitié haute (fermées), pastilles de note en arc (n pleines + 5−n vides, fusionnées)
  ui/
    hud.ts · hud.css  compteur, étiquette note/couche et panneau « Dedans » (masqués dès qu'on agit), texte « Prochaine poupée dans X s », file, boutons, textes « +N » / « Vide » / « TRÉSOR », bulle « Dedans : … » après une vente
  input/
    controls.ts       clavier -> actions (vendre : V, flèche gauche ; ouvrir : Espace, O, flèche droite)
  audio/
    synth.ts          briques Web Audio (bruit, volume + limiteur, enveloppe, ton, souffle), aucun son
  platform/
    pacing.ts         cadence d'images (fonction pure) : limite, 10 i/s sans focus
  sim/
    strategies.ts     stratégies (vendre, ouvrir, arret-N, note≥k dont belles, optimale ; listes dérivées de MAX_LAYER), table optimale pondérée par récurrence arrière, graines de démonstration
    run.ts            joue une stratégie avec le même core (tapis, file, animations en ticks) et mesure
    criteria.ts       les 7 conditions « aucune stratégie unique ne domine »
    simulate.ts       point d'entrée de `npm run sim` : tableau, politique optimale, critère OK/ÉCHEC
tests/              numbers, clock, pacing, imports, rng, doll, game, sim
```

## Modèle de jeu (core)

- Une poupée = `{ layer, note, content }` ; `content` = poupée plus petite (couche + 1), pièces (Decimal), trésor (Decimal, cœur seulement) ou vide. 5 couches, la 5e est le cœur. Note tirée selon des poids. Toute la chaîne est tirée d'un coup par `drawDoll(graine, numéro de livraison)` : même graine, mêmes poupées.
- `Game` : `money` (Decimal), `queue` (file, 3 places), `beltTicks` (minuteur du tapis, gelé quand la file est pleine), `phase` du socle (`idle`, `arriving`, `choice`, `selling`, `opening`) avec `elapsed` / `duration` en ticks.
- `act(game, 'sell' | 'open')` : sans effet (renvoie false, rien de mémorisé) hors phase `choice`. L'argent est crédité à la fin de l'animation (vente : 8 ticks ; pièces : fin du vol).
- Durées : `data/feel.ts` (secondes) converties en ticks par `ticksFor` ; `openingTimeline(kind)` est partagé par le core, le rendu et l'interface.
- La poupée en approche n'est pas un état : `approachingDoll(game)` la déduit de `nextIndex` et `beltTicks` ; le rendu la fait glisser sur le tapis.
- Les actions du joueur sont appliquées au tick suivant (`main.ts`) ; hors phase `choice` elles sont perdues immédiatement.

## Boucle

`requestAnimationFrame` -> si l'onglet est caché : rien (ni tick, ni rendu) -> `pace` décide de dessiner (60 i/s en jeu, 10 i/s sans focus) -> `advance` exécute les ticks à 20/s (au plus `MAX_FRAME_SECONDS` de retard par image) : action en attente puis `step(game)` -> `board.update(game, alpha)` -> `hud.update(game)` -> `render`.

## Règles

Voir CLAUDE.md (règles d'or). Rappel utile ici : couleurs dans `data/palette.ts`, tailles de texte et montée des textes qui jaillissent dans `data/ui.ts` (l'interface les reçoit en variables CSS et en règles `@keyframes` posées par `hud.ts`), réglages de sensation dans `data/feel.ts`, formes dans `data/board.ts` ; rendu libère ce qu'il crée (`dispose`). Exception connue : la disposition des blocs de l'interface (positions en % ou px, marges, bordures) est écrite dans `src/ui/hud.css`, pas dans `data/`.

## Budget d'appels de rendu (provisoire)

- Scène de l'étape 1 (révision 1) : 25 appels relevés à la fin d'une ouverture de trésor (40 pièces instanciées), `?debug`, Playwright, 2026-11-07 ; pic et mémoire non remesurés.
- Budget provisoire : 40 appels au plus pour cette scène (poupées en formes grises, 6 vues au plus visibles + socle, tapis, pièces instanciées).
- `?debug` expose `window.__matriochka` = { info (renderer.info), clock, game, seed }. `?seed=N` rejoue une partie (entier de 0 à 2^32 − 1).
