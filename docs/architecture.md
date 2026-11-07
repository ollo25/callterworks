# Architecture technique

État : étape 4b (4a + carnet de commandes, peinture dorée, commandes dorées, boutique complète, simulateur avec commandes et peinture). À mettre à jour à chaque étape qui change la structure.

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
    orders.ts         commandes de clients (4b) : `Order`, `ActiveOrder`, `OrdersState` (sérialisable), `drawOrder(graine, numéro, {golden, patient})` (flux propre : graine mêlée à `ORDERS.seedSalt`, donc les poupées d'une graine ne changent pas ; les 2 nombres du flux sont toujours tirés), `fillsOrder` (couche exacte, note ≥ N, peinte si dorée), `orderOf`, `orderDelay`
    doll.ts           poupée (couche, note, contenu : poupée, pièces, trésor, piège, vide), prix, bornes des pièces et du trésor, amende du piège (`trapFine`), tirage pondéré des notes, drawDoll(graine, numéro), dollHeight
    game.ts           état (argent Decimal, file, tapis, phase du socle, readTick, pending ; étape 4a : beltInterval, purchased, loupe, peekedKey, seenTrap), act() = appui (exécuté / retenu / écourtant / ignoré), perform() = toute commande (`Command` : vendre, ouvrir, `peek`, `buy1..3`), buy / visibleShop / canPeek / peek / peekedContent, step() = 1 tick, chronologie de l'ouverture, readableSlot, phaseRate, phaseTime ; 4b : `paint` / `canPaint` / `paintMax`, `matchingOrder` / `sellGain` (Vendre devient Livrer), `openedContent` (contenu × 3 d'une chaîne peinte), `createGame(graine, { owned })` (articles donnés au départ, pour les mesures)
  data/             contenu et réglages, aucune logique
    balance.ts        notes, valeurs par couche, probabilités (dont le piège), pièces, tapis/file (`instantWhenEmpty` = option de mesure), loupe (`LOUPE`), peinture (`PAINT` : × 3, 1 pot, 15 poupées), commandes (`ORDERS` : tables ordinaire et dorée, écart 2, 1 sur 3 dorée, patients × 1,5), réglages et critères du simulateur (boucle de base, profils de joueur, mode progression, seuils de peinture, critères P1 à P7)
    shop.ts           boutique : liste ordonnée des articles (nom, effet, prix, effet sur l'état) ; 4a : Loupe 100, Tapis rapide 250 (3,6 → 3,3 s), Carnet de commandes 450, Loupe : recharge 400, Loupe : grande 600, Peinture dorée 750, Second pot 850, Commandes dorées 950, Clients patients 1 100 (l'article 10, Tapis express, est conditionnel à P5 à 3,0 s et hors des 15 minutes : non ajouté)
    feel.ts           durées (s), amplitudes, tailles des poupées, INPUT (délai de lecture 0,25 s, vitesse × 3 d'une phase écourtée) ; étape 3 : graduation, réglages d'impact, anticipation, secousse de caméra, compteur, vide, trésor, éclats (aucune valeur de sensation en dur dans render/ ni ui/)
    board.ts          profil de la poupée, positions du socle/tapis/file, pièces
    controls.ts       touches (KeyboardEvent.code : vendre, ouvrir, `peek` = L, `buy` = 1 à 3), paramètre ?seed, `MAX_QUEUED_ACTIONS` (taille de la file d’appuis), `FEEL_PARAMS` (`?shake=` et `?flash=`, intensité d'accessibilité de 0 à 1) ; 4b : `paint` = P
    ui.ts · texts.ts  tailles de texte (px) · textes français
    timing.ts · graphics.ts · palette.ts · audio.ts   cadence, caméra, plongée de la caméra (CAMERA_DIVE), lumières/?debug, couleurs du gris (style 0), son
    styles/           styles visuels (StyleSpec : palette, lumières, matières, sol, peinture de la poupée, interface) ; `index.ts` choisit par ?style=0..5 ou identifiant ; défaut = `provisoire.ts` (bois peint, sol uni, voir docs/style.md), les autres sont les essais de l'étape 2
  render/           Three.js
    scene.ts          scène : fond, sol, soleil avec ombre douce, hémisphère, caméra, resize, dispose
    board.ts          socle, tapis, poupées (réserve d'objets réutilisés), pièces (InstancedMesh) ; poses calculées depuis (phase, ticks + alpha)
    cameraDive.ts     plongée de la caméra : à chaque couche elle avance de × `CAMERA_DIVE.perLayer` (0,82) vers le centre de la poupée posée (translation seule), retour à la couche 1 en 0,6 s ; lit l'état, même progression que la phase (donc écourtée avec elle)
    juice.ts          sensation de l'ouverture (étape 3) : lit la partie, annonce les événements (`subscribe`), secousse de caméra (translation, décroissante), éclair, rebond du compteur (ressort), lueur ; intensité d'accessibilité `shake` / `flash` de 0 à 1 (`?shake=`, `?flash=`)
    feelEvents.ts     détecteur d'événements (sans Three.js) : sell, openStart, impact, reveal, emptyLand, trap, coinHit, coinsArrived ; 4b : orderDelivered (gain, multiplicateur, dorée), orderLeft, paint (comparaison des compteurs de la partie, le passé n'est pas annoncé) ; calés sur le temps de phase, donc sur l'image ; pour une chaîne peinte le contenu annoncé est déjà × 3
    grade.ts · openingFx.ts   graduation (valeur → intensité, enjeu selon la couche) et poses de l'ouverture / calendrier des pièces, fonctions pures partagées par le rendu, l'interface et les événements
    anchors.ts        points d'écran que l'interface donne à la 3D (centre de la carte de commande, repli `DELIVERY_FX.targetNdc`) et `worldAtNdc` (écran -> plan z = 0) ; sensation 4 : openingFx.ts a aussi `trapBoing`, `heldBackLoss`, `rollingPrice`, `profileRadius`, `peekOpacity`, `lensPose`, `deliveryPose`, `deliveryGrade`, `paintLook` (fonctions pures testées) ; feelEvents : `trapDisc`, `peek`, `purchase`, `orderStamp`, `emptyLand.painted` ; juice : compteur qui se creuse (disques du piège), roule après un achat, tampon `orderStamp` lu par l'interface (`JuiceFrame`) ; board : ressort « boing », moitié haute translucide + silhouette + lentille (loupe), anneau d'or + brillance (peinture), poupée qui file vers la carte (livraison)
    particles.ts · treasureGlow.ts   une réserve instanciée d'éclats (1 appel) · halo, rayons et anneau « rare » du trésor (3 appels, seulement pendant le tremblement du cœur et le trésor)
    styleKit.ts       matériaux et textures d'un style (créés une fois, libérés par dispose ; dont `trap`, surface des pièces en couleur « danger », utilisée par le ressort du piège ; 4b : `dollGold`, corps d'une poupée peinte en or) ; paint.ts : textures peintes en code (poupée, poupée dorée = peinture du style + rayures obliques or et liseré sombre, sol, relief)
    dollGeometry.ts   géométries partagées : moitié basse, moitié haute (fermées), pastilles de note en arc (n pleines + 5−n vides, fusionnées)
  ui/
    quips.ts          phrases drôles du vide (tournent dans l'ordre, pas de hasard)
    hud.ts · hud.css  4b : carte de commande sous le compteur (« Belle ou mieux ●●●○○ », « couche 3 · × 2 », « encore N poupées » ; dorée = bordure à rayures + mot « dorée » ; poupée qui correspond = contour épais qui pulse + « ✓ commande » sur l'étiquette ; entre deux clients « Prochain client dans N poupées » ; messages « Livré » / « Le client est parti » 1,6 s), bouton « Livrer N » (contour double, sous-titre « commande × M ») à la place de Vendre, bouton Peindre à droite d'Ouvrir (pots, « +1 dans N poupées » / « plein »), badge « [× 3] » sur l'étiquette, montants du panneau « Dedans » × 3, « +N × 3 » et « Vide — pot perdu » ; boutique (3 cartes en bas à droite : « Acheter N » contour plein / « encore N » contour fin), bouton Loupe (charges en pastilles, sous-titre de recharge), ligne « Piège — N % — reprend N », mot « Piège » et montant « −N », bulles d'aide uniques (achat de la loupe, premier piège) ; compteur, étiquette note/couche et panneau « Dedans » (affichés pour la poupée lisible : arrivée, choix, révélation ; masqués dès que le choix est joué), boutons à 4 états (normal avec prix, « retenu », « » plus vite », « … » grisé), indicateur de file ancré en bas à gauche, texte « Prochaine poupée dans X s », file, boutons, textes « +N » / « Vide » / « TRÉSOR », bulle « Dedans : … » après une vente
  input/
    controls.ts       clavier -> commandes (vendre : V, flèche gauche ; ouvrir : Espace, O, flèche droite ; loupe : L ; boutique : 1, 2, 3 ; peinture : P)
  audio/
    synth.ts          briques Web Audio (bruit, volume + limiteur, enveloppe, ton, souffle) ; pas de son lui-même
    engine.ts         moteur sonore : joue les sons de `data/audio.ts` (fichiers décodés) dans n'importe quel BaseAudioContext, donc dans le jeu (AudioContext) comme dans la mesure de sonie (OfflineAudioContext) ; chaîne voix -> groupe -> bus effets -> général -> limiteur
    index.ts          API live : `initAudio()` (au premier geste du joueur), `playCue(nom, valeur?)`, `setVolume(bus, v)` ; ne fait rien tant que le chargement n'est pas fini ; `cueLog` (mesures, ?debug)
    gameAudio.ts      branche les événements de sensation (`juice.subscribe`) sur les sons : aucun son n'est joué ailleurs
  platform/
    pacing.ts         cadence d'images (fonction pure) : limite, 10 i/s sans focus
  sim/
    strategies.ts     stratégies (vendre, ouvrir, arret-N, note≥k dont belles, optimale ; listes dérivées de MAX_LAYER), table optimale pondérée par récurrence arrière (le piège est retranché de la valeur d'ouverture) ; 4b : `optimalTable({ factor, order })` (chaîne peinte et/ou commande ; chaque case a `sellValue` et `deliver`), `tableFor(commande, peinte)` (tables en mémoire), `contentValue` (valeur d'un contenu connu vu à la loupe, × facteur si peint), `peekGainTable` (gain G d'une charge de loupe par couche et note), graines de démonstration
    run.ts            joue une stratégie avec le même core (tapis, file, animations en ticks) et mesure ; le joueur simulé décide `decisionSeconds` après l'apparition de l'étiquette (appui retenu par le core), n'écourte jamais ; minutes par trésor ; l'amende du piège est comptée en négatif (jamais de dette)
    progress.ts       mode progression : 15 min de jeu, un profil (`pose`, `lent`, `presse` qui écourte, `marteleur`) et une politique (`optimale+`, `belles+`, `ouvrir`) ; achète le premier article achetable parmi les 3 visibles, regarde à la loupe selon le gain G de la fiche, peint si le gain de peindre atteint le seuil (60 ; 40 si le pot est plein depuis 15 poupées ou si une commande dorée est active), décide avec la table de l'état (peinte, commande en cours) ; options `owned`, `noBuy`, `paintRule` (D1) ; mesure achats, pièces gagnées, socle vide, attente la plus longue, pots, issues des chaînes peintes, commandes remplies / parties par type
    progressCriteria.ts  séries de 20 graines (dont « sans loupe / commandes / peinture / dorées » pour P6), parties de comparaison de la peinture D1 (`runPaintVariants`), critères P1 à P7 (OK / ÉCHEC / non évalué), cases C1 et C2 des commandes (`orderChoiceCells`), tableaux de sortie
    criteria.ts       les 7 conditions (4c : minutes de jeu par trésor) « aucune stratégie unique ne domine »
    simulate.ts       point d'entrée de `npm run sim` : tableau, politique optimale (avec le piège), critères P0 (boucle de base), puis mode progression et critères P1 à P7
tests/              numbers, clock, pacing, imports, rng, doll (dont le piège), game, shop (piège du core, boutique, tapis rapide, loupe), orders (tirage, correspondance, livraison, délai, événements), paint (peinture : règle du core, recharge, événement), sim, progress (table optimale avec piège, peinte, avec commande ; gain de la loupe ; mode progression avec commandes et peinture ; D1), feel (graduation, poses, calendrier des pièces, événements dont `trap`), audio-data (chaque son cité existe dans public/audio et a un gain)
  tests/audio/      pages de mesure sonore hors Vitest : loudness.html/.ts (sonie par OfflineAudioContext) ; ecoute.html/.ts (écoute à voix haute : ne jamais l'ouvrir en test automatique)
```

## Modèle de jeu (core)

- Une poupée = `{ layer, note, content }` ; `content` = poupée plus petite (couche + 1), pièces (Decimal), trésor (Decimal, cœur seulement), piège (Decimal : amende nominale, couches 2 et 3 seulement) ou vide. 5 couches, la 5e est le cœur. Note tirée selon des poids. Toute la chaîne est tirée d'un coup par `drawDoll(graine, numéro de livraison)` : même graine, mêmes poupées.
- `Game` : `money` (Decimal), `queue` (file, 3 places), `beltTicks` (minuteur du tapis, gelé quand la file est pleine), `phase` du socle (`idle`, `arriving`, `choice`, `selling`, `opening`) avec `elapsed` / `duration` en ticks (`selling` et `opening` ont aussi `rushed`), `readTick` (tick d'apparition de la poupée lisible) et `pending` (appui retenu).
- Fenêtre de lecture = `readableSlot(game)` non nul : arrivée, choix, ou révélation d'une poupée intérieure (dès son début). `act(game, action)` renvoie `executed` (choix : joué tout de suite), `held` (fenêtre de lecture : retenu dans `pending`, le dernier appui remplace le précédent, joué dans le tick où le choix commence), `rushed` (vente, ouverture hors fenêtre : le reste de la phase avance de `INPUT.rushRate` = 3 ticks par tick, une fois par phase ; la queue du trésor n'est jamais écourtée et le dernier pas atterrit pile sur son début) ou `ignored` (socle vide, queue du trésor, moins de 0,25 s après `readTick`). Rien n'est mémorisé sauf `held`.
- `phaseRate(phase)` = ticks de phase par tick de logique ; `phaseTime(phase, alpha)` = temps de phase interpolé à cette vitesse : le rendu et la caméra s'en servent, donc ils suivent une phase écourtée sans autre état. L'argent est crédité à la fin de l'animation (vente : 8 ticks ; pièces : fin du vol).
- Piège : tiré juste avant le vide dans le même tirage (seuils cumulés poupée, pièces, trésor, piège, vide), donc pour une graine donnée poupées, pièces et trésors ne changent pas (test). À la révélation (le core connaît alors la perte de façon sûre) l'argent baisse de `min(amende, argent)` (`subFloorZero` : jamais de dette, jamais −0) et ce montant est mémorisé dans `phase.loss` : c'est lui que l'interface affiche (« −N »), même si un achat a lieu pendant l'ouverture. `seenTrap` passe à vrai à la fin de l'ouverture.
- Commandes (4b) : `game.orders` = commande en cours (`active`, avec `remaining` = poupées qui peuvent encore la remplir, la poupée posée comprise), `gap` (poupées à poser avant la suivante : 2 après une commande remplie ou partie, 0 à l'achat du carnet = tirage immédiat), `count` (numéro de la prochaine, donc de son tirage), `filled` / `left`, `stats` par identifiant. Une poupée posée (`onDollPlaced`) fait baisser `remaining` ; à 0 le client part sans pénalité. `begin('sell')` : si `matchingOrder` (couche exacte, note ≥ N, peinte si dorée) le gain est `arrondi(M × prix)`, la phase `selling` garde `delivery` et la commande est finie tout de suite. Ouvrir ne remplit jamais.
- Peinture (4b) : `game.paint` = { pots, counter, uses }, `game.painted` = la chaîne en cours est peinte. `paint` (touche P) : achetée, un pot, chaîne non peinte, poupée lisible depuis 0,25 s (toute couche) ; ne touche ni la phase ni `pending`. Les phases `selling` et `opening` copient `painted` ; `openedContent(phase)` donne pièces et trésor × `PAINT.factor` (Decimal, mis en cache par phase) : le core crédite ce montant et le rendu, l'interface et les événements l'utilisent. Prix de vente et amende du piège inchangés. La peinture suit la chaîne (la poupée intérieure sort peinte) et disparaît à la fin de la chaîne (vente, livraison, pièces, trésor, piège, vide). Pots : +1 toutes les 15 poupées posées, gelé quand c'est plein (`paintMax` : 1, 2 avec Second pot).
- Boutique : les 3 premiers articles non achetés de `SHOP` ; `buy(game, position)` retire le prix et applique l'effet (Tapis rapide : `beltInterval` en ticks, lu par `runBelt`, `approachingDoll` et l'interface). Possible à tout moment. Loupe : `loupe.charges` (3 au départ) et `loupe.counter` (poupées posées depuis la dernière recharge, gelé quand elle est pleine) ; `max` et `rechargeDolls` se déduisent des articles achetés (`loupeMax`, `loupeRechargeDolls`) ; `peek` n'agit que sur la poupée lisible depuis 0,25 s, couches 1 à 4, non déjà regardée (`peekedKey`), sans toucher à la phase ni à `pending`. Tout est sérialisable (aucune sauvegarde à cette étape).
- Durées : `data/feel.ts` (secondes) converties en ticks par `ticksFor` ; `openingTimeline(kind)` est partagé par le core, le rendu et l'interface.
- La poupée en approche n'est pas un état : `approachingDoll(game)` la déduit de `nextIndex` et `beltTicks` ; le rendu la fait glisser sur le tapis.
- Les appuis du joueur sont mis en file dans `main.ts` (8 au plus) et passés à `perform(game, command)` au prochain tick, dans l'ordre ; pour un choix (vendre, ouvrir) c'est `act` qui décide de l'effet, `peek` et `buy1..3` sont traités par `peek` et `buy`.

## Boucle

`requestAnimationFrame` -> si l'onglet est caché : rien (ni tick, ni rendu) -> `pace` décide de dessiner (60 i/s en jeu, 10 i/s sans focus) -> `advance` exécute les ticks à 20/s (au plus `MAX_FRAME_SECONDS` de retard par image) : appuis en file (`requested`, au plus `MAX_QUEUED_ACTIONS`) passés à `perform(game, command)` puis `step(game)` -> `dive.update(game, alpha)` (caméra) -> `juice.update(game, alpha)` (événements, secousse de caméra, éclats, lueurs ; renvoie l'état des effets) -> `board.update(game, alpha)` -> `hud.update(game, fx)` -> `render`.

## Règles

Voir CLAUDE.md (règles d'or). Rappel utile ici : couleurs dans `data/palette.ts`, tailles de texte et montée des textes qui jaillissent dans `data/ui.ts` (l'interface les reçoit en variables CSS et en règles `@keyframes` posées par `hud.ts`), réglages de sensation dans `data/feel.ts`, formes dans `data/board.ts` ; rendu libère ce qu'il crée (`dispose`). Exception connue : la disposition des blocs de l'interface (positions en % ou px, marges, bordures) est écrite dans `src/ui/hud.css`, pas dans `data/`.

Exceptions décidées (docs/decisions.md) : (1) le simulateur (`src/sim/`) mesure ses statistiques en `number` (`toNumber()` permis pour les statistiques et les comptes d'objets, jamais pour l'argent du jeu dans `core/`) ; (2) l'import de la feuille de style `./hud.css` dans `hud.ts` est l'exception CSS à la règle 11 (un fichier .css ne finit pas par `.ts`) : `tests/imports.test.ts` ne la permet que pour l'extension .css.

## Budget d'appels de rendu (provisoire)

- Étape 3 (sensation, `?debug`, Playwright, 2026-11-07) : 17 à 23 appels au repos, 27 au plus pendant une ouverture de trésor ; 60 i/s du jeu pendant les ouvertures.
- Scène de l'étape 1 (révision 1, avant la plongée de caméra) : 25 appels relevés à la fin d'une ouverture de trésor (40 pièces instanciées), `?debug`, Playwright, 2026-11-07 ; pic et mémoire non remesurés.
- Étape 4a (piège, boutique, loupe, `?debug`, Playwright muet, 2026-11-07) : 23 à 24 appels au repos, 30 pendant l'ouverture d'un piège (ressort = 1 appel instancié, tête = 1, disques = 1).
- Étape 4b (carnet, peinture, `?debug`, `playwright-core` + Chrome `--mute-audio` vérifié dans `chrome://version`, 2026-11-07) : 23 appels relevés après l'ouverture d'une poupée peinte avec la carte de commande à l'écran (pic pendant une ouverture non mesuré) ; 0 erreur, 0 avertissement console.
- Étape 4, sensation des nouveautés (`?debug`, `playwright-core` + Chrome `--mute-audio` relu dans `chrome://version`, 2026-11-07) : 13 appels au repos, 19 pendant une loupe sur un ressort, 21 pendant le pinceau d'or, 22 au plus pendant l'ouverture d'un piège peint, 20 pendant une loupe sur une petite poupée, 15 pendant une livraison ; géométries 15, textures 5 ; 0 erreur et 0 avertissement console.
- Budget provisoire : 40 appels au plus pour cette scène (poupées en formes grises, 6 vues au plus visibles + socle, tapis, pièces instanciées).
- `?debug` expose `window.__matriochka` = { info (renderer.info), camera, clock, game, seed }. `?seed=N` rejoue une partie (entier de 0 à 2^32 − 1).
