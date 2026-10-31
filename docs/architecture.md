# Architecture technique

## Stack

- TypeScript (strict) + Vite
- Three.js (rendu 3D)
- Rapier (physique WebAssembly) : uniquement pour l'entonnoir à clous et l'Effondrement
- break_eternity.js (grands nombres)
- Interface en HTML/CSS par-dessus le canvas (texte net, mise à l'échelle simple)
- Vitest (tests de la logique)
- Electron pour l'exécutable Steam + steamworks.js (succès, Steam Cloud, overlay) — vérifier l'état de la bibliothèque au moment de l'intégration
- Git dès le premier jour

### Versions installées (étape 0, 2026-10-26, `npm ls --depth=0`)

- Dépendances : three 0.186.1, @dimforge/rapier3d-compat 0.21.0, break_eternity.js 2.1.3
- Développement : typescript 6.0.3, vite 8.3.5, vitest 5.0.5, eslint 10.13.0, typescript-eslint 8.72.0, prettier 3.9.10, eslint-config-prettier 10.1.8, @types/three 0.186.0
- `npm run sim` : `node src/sim/simulate.ts` (TypeScript natif de Node 24, pas de tsx). Node ne résout pas les imports sans extension : tout import relatif finit par `.ts` (`allowImportingTsExtensions`), vérifié par `tests/imports.test.ts`.

## Principe central

La **logique du jeu ne dépend jamais du rendu**. Le rendu lit l'état et l'affiche. L'économie se calcule exactement à partir de la machine ; l'animation l'illustre.

## Arborescence

```
src/
  core/        logique pure, testable sans écran
    state.ts       état complet (sérialisable) : pièces, `unlocks` (déblocages achetés), `rearmLevel`, étages { size, mechanisms: PlacedMechanism[] } avec PlacedMechanism = { id, x, y, rotation, mirror, uses } (`uses` = déclenchements comptés, perdus si on retire le mécanisme) ; createInitialState pose START.machine
    grid.ts        directions (rotateDir, mirrorDir, orientDir = miroir puis rotation, OPPOSITE, DELTA), inGrid, case d'entrée (mid, size−1, côté S) et de sortie (mid, 0, côté N)
    timing.ts      source unique des durées, en ticks entiers : mechanismTicks, triggerTicks, floorFallTicks, taskFallTicks, rearmTicks, ticksToSeconds (valeurs dans data/)
    machine.ts     compileMachine(floors) : graphe (un étage sans mécanisme est traversé directement par le tube ; l'entrée d'un étage tombe le long de la colonne centrale jusqu'au premier mécanisme) de déclenchements (nœud par mécanisme, arêtes par sortie avec délai, déclencheur fixe, tâche fixe) ; propagation d'un passage : startPassage / stepPassage / isFinished (incrémental, utilisé par tick.ts) et runPassage / summarize (utilisés par economy.ts) ; PassageResult { reached, taskTick, fires, length, kinds, comboTicks, scoreFactors, broken } ; broken = case où la chaîne casse
    economy.ts     passageOf(state), passageScore (BASE × poids^LENGTH_EXP (SCORE.lengthExponent, 1 = linéaire) × variété × combos × cloches ; poids = somme des multiplicateurs de niveau des mécanismes déclenchés, LEVELS dans data/balance.ts), levelOfUses / usesToNextLevel, cycleTicks, incomePerSecond / incomeOf (instantané, exact), `advance(state, secondes)` (gain exact par morceaux jusqu'au prochain franchissement de seuil de niveau ; avance les compteurs d'usage ; utilisé par offline et le simulateur), isUnlocked / nextUnlock / unlockCost, rearmCost, coûts (mechanismCost, floorCost, gridExpandCost)
    tick.ts        tick(state, sim) : joue le passage tick par tick (propagation de machine.ts, crédit du score quand la tâche est déclenchée, réarmement, relance) ; createSim(), invalidateMachine(sim) ; SimState non sauvegardé ; sim.events : fired (FireEvent : étage, case, type, tick) et reached (ticks où la tâche est atteinte), que le rendu vide ; completed, cashedValue
    prestige.ts    (à venir) Grande Démonstration, brevets
    offline.ts     catchUp(state, secondes) : crédite economy.advance (niveaux à l'usage compris, compteurs d'usage avancés), sans plafond pour l'instant
    save.ts        sérialisation versionnée (version 5 : déblocages, niveau de réarmement, usage par mécanisme) + migrations (v2 → v3 état de départ ; v3 → v4 miroir ; v4 → v5 usage 0, déblocages déduits des types posés) ; lecture bornée (taille de grille, cases, niveaux, usages)
    numbers.ts     enveloppe break_eternity + formatage
    shop.ts        achats : déblocage du prochain mécanisme (UNLOCKS), niveau de réarmement (rearmTicks(niveau) = max(min, round(base × facteur^niveau))), nouvel étage (vide, traversé par le tube), agrandir la grille ; canBuy, buy, previewPurchase (revenu/s avant/après sur une copie), cloneState ; poser un mécanisme = edit.ts (refusé s'il est verrouillé : 'locked') ; l'appelant appelle invalidateMachine
    edit.ts        poser / tourner / basculer le miroir / supprimer un mécanisme (EditResult) ; connexion automatique à la pose (bestOrientation sur les 8 orientations : liaison amont ×10, liaison aval ×4, sinon sortie qui rapproche de la sortie de l'étage ×1, à égalité l'orientation demandée ; poids dans data/balance.ts AUTO_ORIENT) ; fedByEntry ; previewPlacement (aperçu fantôme) ; l'appelant appelle invalidateMachine
  data/        tout le contenu et l'équilibrage, aucune logique
    mechanisms.ts  les 6 mécanismes posables (domino, rampe, levier, seau, ballon, cloche) + fourche et porte ET (`available: false`) : durée en ticks, entrées, sorties (orientation de base), coût, `scoreMultiplier` (cloche = 1 + BELL_BONUS ; la logique multiplie le score par ce champ pour chaque exemplaire déclenché)
    task.ts  tâche finale fixe : nom, objet (lampe), durée d'allumage
    balance.ts  graphics.ts  audio.ts  texts.ts  geometry.ts  (autres données)
  sim/
    machines.ts    machines fixes (courte, longue, avec fourche et porte ET)
    builder.ts     constructeur commun des robots : chemin par étage = colonne centrale tant que le levier est verrouillé, serpentin sur toute la grille avec un levier (et son miroir) à chaque virage ensuite ; actions (débloquer, poser le type X sur le prochain étage incomplet, remplacer la case k, réarmement, grille, étage) ; débloquer le levier et agrandir la grille reconstruisent l'étage d'un coup ; coût net et revenu/s calculés sur une copie
    run.ts         deux robots idle sur 15 min de jeu : naïf (action la moins chère, sans remplacement) et stratégie (meilleur gain de revenu/s par coût, anticipation pour déblocages, grilles et étages) ; rapport à 1, 5, 10, 15 min
    simulate.ts    npm run sim : tableau des machines fixes, puis rapport des deux robots (revenu/s, déblocages, réarmement, étages, grille, mécanismes, achats à 1, 5, 10, 15 min) et rapport stratégie / naïf à 15 min
  physics/     Rapier : entonnoir à clous, Effondrement (à venir)
  render/      Three.js : scène, tour, vue édition d'étage, caméra
    path.ts        cases ↔ points 3D (cellPoint, worldToCell, floorLevel, floorFlipped, entryPoint, exitPoint, towerEnds), étages impairs tournés de 180°
    scene.ts       renderer, caméra orbitale (OrbitControls), lumières, redimensionnement
    materials.ts   makeMaterial(rôle) : matériaux partagés des modèles ; l'aspect (jouets en bois peints, étape 23b) est dans LOOK (data/graphics.ts) : matières par rôle, fond, lumières, couleurs des dominos
    easing.ts      easings (quad, cubic, back, bounce), dampedSine, damp (lissage exponentiel) : purs, testés
    animation.ts   PoseTracker : calendrier des animations à partir des événements de tick (fired, reached) ; pose(clé, T) = avancement 0..1 de départ à départ + durée (durées de core/timing.ts), puis retour à 0 pendant rearmTicks ; lamp(T) ; active(T) ; T = sim.now + alpha (interpolation du rendu)
    models.ts      modèles 3D faits en code (domino, rampe, levier, seau, ballon, cloche) : liste de pièces {géométrie, matériau, pose(p)} partagées par type ; miroir du levier = pose différente (jamais d'échelle négative) ; staticModel pour l'aperçu fantôme
    instances.ts   MechanismInstances : tous les mécanismes en InstancedMesh (un appel de rendu par couple géométrie/matériau, ~25 au total) ; matrices recalculées seulement quand p change
    lamp.ts        lampe de bureau (pied, bras, abat-jour, ampoule, halo dégradé généré en code, lumière ponctuelle) ; setLevel(0..1)
    follow.ts      CameraFollow : caméra qui suit le centre des mécanismes actifs (touche C, bouton du HUD) ; toute manipulation OrbitControls la désactive
    links.ts       LinkOverlay (éditeur) : barres vertes sur les liaisons valides, flèche d'entrée (laiton) et de sortie (verte) de l'étage ; reconstruit seulement quand l'étage édité ou la machine change
    tower.ts       buildTower(floors, broken) : dalles, instances des mécanismes, déclencheur, lampe, tubes, marque de cassure ; ghostObject (aperçu de l'éditeur) ; floorOfHit (clic sur une dalle ou une instance)
    editor.ts      FloorEditor : clic sur un étage → vue de dessus, case survolée, aperçu fantôme
    floorPreview.ts surlignage de l'étage visé par « Agrandir »
  audio/       sfx.ts : lecture (limite de voix, regroupement, muet) ; synth.ts : synthèse d'un son par mécanisme (clics, roulement, clonk, glouglou, pop, ding) et de la lampe, dans n'importe quel BaseAudioContext (jeu et mesure) ; réglages dans data/audio.ts
  ui/          HUD (hud.ts : pièces, revenu/s, chaîne ou cassure, achats), panneau d'édition (editPanel.ts)
  input/       actions unifiées souris / clavier / manette (actions.ts)
  platform/    prefs.ts (préférences localStorage : limite d'images), pacing.ts ; plus tard Electron, Steam
tests/         tests Vitest de core/ et du simulateur (helpers.ts : étages de test)
docs/          plan.md, progress.md, decisions
```

## Simulation de la machine

- Tout le temps de `core/` est en **ticks entiers** (20 par seconde). Les durées viennent de `data/mechanisms.ts` et `data/balance.ts` (TIMING) par `core/timing.ts`.
- `compileMachine` transforme les étages en graphe : une sortie déclenche le mécanisme de la case voisine s'il a une entrée de ce côté ; sortie (mid, 0) côté N → entrée (mid, size−1) côté S de l'étage suivant après `floorFallTicks` ; sortie du dernier étage → tâche après `taskFallTicks`.
- Un mécanisme démarre quand toutes ses entrées sont arrivées (porte ET : la plus tardive) et déclenche ses sorties à début + durée ; fourche = branches parallèles ; une seule fois par passage. Le passage s'arrête au tick où la tâche est déclenchée (les mécanismes démarrés après ne comptent pas).
- Tâche non atteinte : le passage rapporte 0 et `broken` donne la case où la chaîne casse.
- Logique à pas fixe (20 ticks/s) ; le rendu lit `sim.events.fired` et `sim.events.reached` pour caler les animations (PoseTracker) et les sons.

## Rendu et sons (étape 22)

- Animation d'un mécanisme : p = (T − départ) / durée, T = sim.now + alpha ; elle finit au tick exact où la machine déclenche le suivant. Réarmement : retour à 0 pendant `rearmTicks` à partir du tick où la lampe est atteinte.
- Tous les mécanismes sont instanciés : environ 75 appels de rendu pour 3 étages 6×6 pleins (`?debug&fill` les affiche) contre 28 pour la machine de départ.
- Mesure de sonie : `tests/audio/loudness.html` (voir docs/environnement.md) ; critère : écart ≤ 3 dB, crête < 0 dBFS.
- Éditeur : la cassure (core/machine.ts, `broken`) est marquée en rouge sur la case et décrite dans le panneau ; le HUD du haut et le panneau de droite ne recouvrent jamais la grille (PANEL_RESERVE_PX, TOP_RESERVE_PX dans render/editor.ts).
- Essais : `?clean` (cache l'interface), `?follow` (caméra qui suit), `?coins=N`, `?machine=N` (machine fixe de sim/machines.ts), `?cam=x,y,z,tx,ty,tz`, `?fill`, `?debug`.

## Économie (formules, dans core/economy.ts)

- score d'un passage = baseScore × (poids des mécanismes déclenchés)^lengthExponent × variété (1 + varietyBonus × (types − 1)) × combos (1 + comboBonus × ticks où ≥ 2 mécanismes démarrent ensemble) × niveaux (1 pour l'instant)
- revenu/s = score ÷ ((durée de la chaîne + réarmement) / 20), calculé exactement ; mesuré par tick = identique (tests/economy.test.ts)
- coût_n = base × r^n
  Les mêmes fonctions servent au jeu, au simulateur et au calcul hors ligne.

## Énergie et performances

- Limite d'images réglable (30/60/illimité, défaut 60 ; FRAME_LIMITS dans data/graphics.ts), action `cycleFrameLimit` (touche F, bouton du HUD), enregistrée dans localStorage par platform/prefs.ts (hors sauvegarde de partie).
- Fenêtre visible sans focus (`document.hasFocus()` faux) : rendu à INACTIVE_FPS (10). Onglet caché (`document.hidden`) : main.ts ne rend ni ne tick ; au retour, les ticks couvrent au plus MAX_FRAME_SECONDS (0,25 s) et le reste du retard est crédité par `catchUp` (core/offline.ts, formules d'economy.ts). Les ticks ne tournent que sur les images dessinées (le retard entre deux images est compté dans `last`).
- Fenêtre réduite (Electron) : même traitement que l'onglet caché pour l'instant.
- Préréglages graphiques (bas/moyen/haut) choisis automatiquement au premier lancement par un mini test, modifiables.
- Résolution de rendu réglable ; ombres et particules désactivables.
- WebGL créé avec powerPreference: 'high-performance'.

## Sauvegarde

- JSON versionné (`version`), fonction de migration par version.
- Électron : fichier dans le dossier utilisateur, écriture dans un fichier temporaire puis remplacement (jamais de sauvegarde corrompue), 3 copies de secours tournantes.
- Sauvegarde auto toutes les 30 s, à la fermeture et à la perte de focus.
- Steam Cloud sur le dossier de sauvegarde.
- Heure de dernière sauvegarde stockée pour le hors ligne ; écart négatif ou absurde = ignoré.

## Entrées

- Toutes les commandes passent par des actions (`select`, `rotate`, `place`, `zoomFloor`…) liées à la souris, au clavier et à la manette.
- En manette : curseur sur la grille de l'étage, boutons affichés selon l'appareil.

## Règles pour l'agent

- Ne jamais importer `render/`, `ui/` ou `audio/` depuis `core/`.
- Aucune valeur d'équilibrage en dur dans la logique : tout vient de `data/`.
- Toute somme d'argent et tout score de passage est un Decimal (break_eternity), jamais un `number`.
- Toute nouvelle règle de `core/` a un test.
