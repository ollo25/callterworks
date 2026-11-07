# Architecture technique

État : étape 3 (boucle de base en formes grises, 5 couches, trésor du cœur, appuis retenus ou écourtant, caméra qui plonge, sensation de l'ouverture, sons). À mettre à jour à chaque étape qui change la structure.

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
    numbers.ts        Decimal (break_eternity) : num, formatNum (entier groupé par 3 jusqu'à 999 999, suffixes dès 1 000 000), formatCost, roundHalfUp
    rng.ts            générateur à graine (mulberry32) + deriveSeed(graine, numéro) : un flux par poupée livrée
    doll.ts           poupée (couche, note, contenu : poupée, pièces, trésor, vide), prix, bornes des pièces et du trésor, tirage pondéré des notes, drawDoll(graine, numéro), dollHeight
    game.ts           état (argent Decimal, file, tapis, phase du socle, readTick, pending), act() = appui (exécuté / retenu / écourtant / ignoré), step() = 1 tick, chronologie de l'ouverture, readableSlot, phaseRate, phaseTime
  data/             contenu et réglages, aucune logique
    balance.ts        notes, valeurs par couche, probabilités, pièces, tapis/file, réglages et critère du simulateur
    feel.ts           durées (s), amplitudes, tailles des poupées, INPUT (délai de lecture 0,25 s, vitesse × 3 d'une phase écourtée) ; étape 3 : graduation, réglages d'impact, anticipation, secousse de caméra, compteur, vide, trésor, éclats (aucune valeur de sensation en dur dans render/ ni ui/)
    board.ts          profil de la poupée, positions du socle/tapis/file, pièces
    controls.ts       touches (KeyboardEvent.code), paramètre ?seed, `MAX_QUEUED_ACTIONS` (taille de la file d’appuis), `FEEL_PARAMS` (`?shake=` et `?flash=`, intensité d'accessibilité de 0 à 1)
    ui.ts · texts.ts  tailles de texte (px) · textes français
    timing.ts · graphics.ts · palette.ts · audio.ts   cadence, caméra, plongée de la caméra (CAMERA_DIVE), lumières/?debug, couleurs du gris (style 0), son
    styles/           styles visuels (StyleSpec : palette, lumières, matières, sol, peinture de la poupée, interface) ; `index.ts` choisit par ?style=0..5 ou identifiant ; défaut = `provisoire.ts` (bois peint, sol uni, voir docs/style.md), les autres sont les essais de l'étape 2
  render/           Three.js
    scene.ts          scène : fond, sol, soleil avec ombre douce, hémisphère, caméra, resize, dispose
    board.ts          socle, tapis, poupées (réserve d'objets réutilisés), pièces (InstancedMesh) ; poses calculées depuis (phase, ticks + alpha)
    cameraDive.ts     plongée de la caméra : à chaque couche elle avance de × `CAMERA_DIVE.perLayer` (0,82) vers le centre de la poupée posée (translation seule), retour à la couche 1 en 0,6 s ; lit l'état, même progression que la phase (donc écourtée avec elle)
    juice.ts          sensation de l'ouverture (étape 3) : lit la partie, annonce les événements (`subscribe`), secousse de caméra (translation, décroissante), éclair, rebond du compteur (ressort), lueur ; intensité d'accessibilité `shake` / `flash` de 0 à 1 (`?shake=`, `?flash=`)
    feelEvents.ts     détecteur d'événements (sans Three.js) : sell, openStart, impact, reveal, emptyLand, coinHit, coinsArrived ; calés sur le temps de phase, donc sur l'image
    grade.ts · openingFx.ts   graduation (valeur → intensité, enjeu selon la couche) et poses de l'ouverture / calendrier des pièces, fonctions pures partagées par le rendu, l'interface et les événements
    particles.ts · treasureGlow.ts   une réserve instanciée d'éclats (1 appel) · halo, rayons et anneau « rare » du trésor (3 appels, seulement pendant le tremblement du cœur et le trésor)
    styleKit.ts       matériaux et textures d'un style (créés une fois, libérés par dispose) ; paint.ts : textures peintes en code (poupée, sol, relief)
    dollGeometry.ts   géométries partagées : moitié basse, moitié haute (fermées), pastilles de note en arc (n pleines + 5−n vides, fusionnées)
  ui/
    hud.ts · hud.css  compteur, étiquette note/couche et panneau « Dedans » (affichés pour la poupée lisible : arrivée, choix, révélation ; masqués dès que le choix est joué), boutons à 4 états (normal avec prix, « retenu », « » plus vite », « … » grisé), indicateur de file ancré en bas à gauche, texte « Prochaine poupée dans X s », file, boutons, textes « +N » / « Vide » / « TRÉSOR », bulle « Dedans : … » après une vente
  input/
    controls.ts       clavier -> actions (vendre : V, flèche gauche ; ouvrir : Espace, O, flèche droite)
  audio/
    synth.ts          briques Web Audio (bruit, volume + limiteur, enveloppe, ton, souffle) ; pas de son lui-même
    engine.ts         moteur sonore : joue les sons de `data/audio.ts` (fichiers décodés) dans n'importe quel BaseAudioContext, donc dans le jeu (AudioContext) comme dans la mesure de sonie (OfflineAudioContext) ; chaîne voix -> groupe -> bus effets -> général -> limiteur
    index.ts          API live : `initAudio()` (au premier geste du joueur), `playCue(nom, valeur?)`, `setVolume(bus, v)` ; ne fait rien tant que le chargement n'est pas fini ; `cueLog` (mesures, ?debug)
    gameAudio.ts      branche les événements de sensation (`juice.subscribe`) sur les sons : aucun son n'est joué ailleurs
  platform/
    pacing.ts         cadence d'images (fonction pure) : limite, 10 i/s sans focus
  sim/
    strategies.ts     stratégies (vendre, ouvrir, arret-N, note≥k dont belles, optimale ; listes dérivées de MAX_LAYER), table optimale pondérée par récurrence arrière, graines de démonstration
    run.ts            joue une stratégie avec le même core (tapis, file, animations en ticks) et mesure ; le joueur simulé décide `decisionSeconds` après l'apparition de l'étiquette (appui retenu par le core), n'écourte jamais ; minutes par trésor
    criteria.ts       les 7 conditions (4c : minutes de jeu par trésor) « aucune stratégie unique ne domine »
    simulate.ts       point d'entrée de `npm run sim` : tableau, politique optimale, critère OK/ÉCHEC
tests/              numbers, clock, pacing, imports, rng, doll, game, sim, feel (graduation, poses, calendrier des pièces, événements), audio-data (chaque son cité existe dans public/audio et a un gain)
  tests/audio/      pages de mesure sonore hors Vitest : loudness.html/.ts (sonie par OfflineAudioContext) ; ecoute.html/.ts (écoute à voix haute : ne jamais l'ouvrir en test automatique)
```

## Modèle de jeu (core)

- Une poupée = `{ layer, note, content }` ; `content` = poupée plus petite (couche + 1), pièces (Decimal), trésor (Decimal, cœur seulement) ou vide. 5 couches, la 5e est le cœur. Note tirée selon des poids. Toute la chaîne est tirée d'un coup par `drawDoll(graine, numéro de livraison)` : même graine, mêmes poupées.
- `Game` : `money` (Decimal), `queue` (file, 3 places), `beltTicks` (minuteur du tapis, gelé quand la file est pleine), `phase` du socle (`idle`, `arriving`, `choice`, `selling`, `opening`) avec `elapsed` / `duration` en ticks (`selling` et `opening` ont aussi `rushed`), `readTick` (tick d'apparition de la poupée lisible) et `pending` (appui retenu).
- Fenêtre de lecture = `readableSlot(game)` non nul : arrivée, choix, ou révélation d'une poupée intérieure (dès son début). `act(game, action)` renvoie `executed` (choix : joué tout de suite), `held` (fenêtre de lecture : retenu dans `pending`, le dernier appui remplace le précédent, joué dans le tick où le choix commence), `rushed` (vente, ouverture hors fenêtre : le reste de la phase avance de `INPUT.rushRate` = 3 ticks par tick, une fois par phase ; la queue du trésor n'est jamais écourtée et le dernier pas atterrit pile sur son début) ou `ignored` (socle vide, queue du trésor, moins de 0,25 s après `readTick`). Rien n'est mémorisé sauf `held`.
- `phaseRate(phase)` = ticks de phase par tick de logique ; `phaseTime(phase, alpha)` = temps de phase interpolé à cette vitesse : le rendu et la caméra s'en servent, donc ils suivent une phase écourtée sans autre état. L'argent est crédité à la fin de l'animation (vente : 8 ticks ; pièces : fin du vol).
- Durées : `data/feel.ts` (secondes) converties en ticks par `ticksFor` ; `openingTimeline(kind)` est partagé par le core, le rendu et l'interface.
- La poupée en approche n'est pas un état : `approachingDoll(game)` la déduit de `nextIndex` et `beltTicks` ; le rendu la fait glisser sur le tapis.
- Les appuis du joueur sont mis en file dans `main.ts` (8 au plus) et passés à `act` au prochain tick, dans l'ordre ; c'est `act` qui décide de leur effet.

## Boucle

`requestAnimationFrame` -> si l'onglet est caché : rien (ni tick, ni rendu) -> `pace` décide de dessiner (60 i/s en jeu, 10 i/s sans focus) -> `advance` exécute les ticks à 20/s (au plus `MAX_FRAME_SECONDS` de retard par image) : appuis en file (`requested`, au plus `MAX_QUEUED_ACTIONS`) passés à `act` puis `step(game)` -> `dive.update(game, alpha)` (caméra) -> `juice.update(game, alpha)` (événements, secousse de caméra, éclats, lueurs ; renvoie l'état des effets) -> `board.update(game, alpha)` -> `hud.update(game, fx)` -> `render`.

## Règles

Voir CLAUDE.md (règles d'or). Rappel utile ici : couleurs dans `data/palette.ts`, tailles de texte et montée des textes qui jaillissent dans `data/ui.ts` (l'interface les reçoit en variables CSS et en règles `@keyframes` posées par `hud.ts`), réglages de sensation dans `data/feel.ts`, formes dans `data/board.ts` ; rendu libère ce qu'il crée (`dispose`). Exception connue : la disposition des blocs de l'interface (positions en % ou px, marges, bordures) est écrite dans `src/ui/hud.css`, pas dans `data/`.

## Budget d'appels de rendu (provisoire)

- Étape 3 (sensation, `?debug`, Playwright, 2026-11-07) : 17 à 23 appels au repos, 27 au plus pendant une ouverture de trésor ; 60 i/s du jeu pendant les ouvertures.
- Scène de l'étape 1 (révision 1, avant la plongée de caméra) : 25 appels relevés à la fin d'une ouverture de trésor (40 pièces instanciées), `?debug`, Playwright, 2026-11-07 ; pic et mémoire non remesurés.
- Budget provisoire : 40 appels au plus pour cette scène (poupées en formes grises, 6 vues au plus visibles + socle, tapis, pièces instanciées).
- `?debug` expose `window.__matriochka` = { info (renderer.info), camera, clock, game, seed }. `?seed=N` rejoue une partie (entier de 0 à 2^32 − 1).
