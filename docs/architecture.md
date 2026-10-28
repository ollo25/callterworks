# Architecture technique

## Stack

- TypeScript (strict) + Vite
- Three.js (rendu 3D, InstancedMesh pour les billes)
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

La **logique du jeu ne dépend jamais du rendu**. Le rendu lit l'état et l'affiche. L'économie se calcule exactement à partir de la tour ; l'animation des billes l'illustre.

## Arborescence

```
src/
  core/        logique pure, testable sans écran
    state.ts       état complet du jeu (sérialisable)
    motion.ts      trajet en segments (chute du distributeur, cases, chutes entre étages, chute au collecteur ; étage cassé : cases jusqu'à la cassure, chute 'fall' sur la goulotte, cases 'chute' (chuteCells ≥ size − cases parcourues), chute suivante raccourcie de CHUTE_DEPTH) ; durée d'un segment (case = 1 / vitesse, chute = √(2h/g)) ; Kinematics { rollSpeed, gravity } ; seule source des durées
    tick.ts        tick(state, sim) : avance d'un pas fixe (1/20 s), au temps, segment par segment ; createSim(state, kinematics?), invalidateRoutes(sim), dropBall(sim) (bille bonus : un trajet, retirée au collecteur, au plus BONUS_BALLS_MAX) ; SimState (billes, file d'ascenseur, crédits, trajet compilé, compteurs `events` cashed/hits/landings lus par le son, `cashedValue` (cumul Decimal encaissé) et `cellHits` (passages par segment, remis à zéro à la recompilation) lus par render/effects.ts ; `SimBall.lane` -1/0/+1 : voie visuelle des billes issues d'un diviseur, sans effet économique) non sauvegardé
    route.ts       compile un étage (grille + pièces) en trajet : segments, longueur, effets ; `fall` = bord de cassure si incomplet
    economy.ts     débit, valeur par trajet, revenu/s, coûts (formules du concept) ; `incomeByFloor` : gain de chaque étage + base (somme = revenu/s)
    prestige.ts    Effondrement, plans, commandes
    offline.ts     catchUp(state, secondes, k) : crédite revenu/s × secondes (onglet caché, image en retard : sans plafond ni réduction) ; le gain hors ligne plafonné viendra ici
    save.ts        sérialisation versionnée + migrations
    numbers.ts     enveloppe break_eternity + formatage
    shop.ts        achats hors pièces (bille, ascenseur, étage, agrandissement, capacité de l'anneau) : canBuy (comparaison Decimal), buy, previewPurchase (revenu/s avant/après via economy.ts, sur une copie) ; l'appelant appelle invalidateRoutes après étage, grille, anneau
    edit.ts        poser / tourner / supprimer une pièce (EditResult) ; coût = pieceCost, remboursement = pieceCost après suppression ; orientation automatique (autoOrient, previewPlacement pour l'aperçu) ; l'appelant appelle invalidateRoutes
  data/        tout le contenu et l'équilibrage, aucune logique
    pieces.ts  materials.ts  upgrades.ts  eras.ts  orders.ts  balance.ts  graphics.ts  geometry.ts (hauteurs, gravité ; lu par core/ et render/)
  sim/
    run.ts         runSimulation(options) : robot idle analytique (formules d'economy.ts), pur et déterministe ; achète billes, ascenseur, anneau (capacité), et les dispositions, agrandissements de grille et nouveaux étages (avec le circuit posé dessus), au meilleur délai + coût/gain
    layouts.ts     `layoutsFor(taille)` : dispositions d'un étage de côté n (rails, k anneaux, diviseur + k anneaux), toutes candidates ; `LAYOUTS` = celles du côté de départ (données de simulation)
    simulate.ts    npm run sim : tableau des paliers, puis cible / obtenu / écart
  physics/     Rapier : entonnoir à clous, Effondrement
  render/      Three.js : scène, tour, billes instanciées, vue édition d'étage, caméra, effets (effects.ts : chiffres flottants selon sim.events ; billes teintées par valeur)
    path.ts        SimBall.distance (segment + fraction, segments de core/motion.ts) → point 3D (Bézier par case, chute verticale en fraction², étages impairs tournés de 180°) ; worldToCell (inverse de cellPoint), goulottes (`chutes`), liens de chute (`links`, enveloppés par les tubes), testé
    scene.ts       renderer, caméra orbitale (OrbitControls), lumières, redimensionnement ; `projectToScreen` : point monde → pixels (étiquettes et chiffres DOM)
    tower.ts       buildTower(floors, path) : dalles, pièces en formes simples, distributeur, collecteur, ascenseur, tubes de liaison (chutes) et tuyaux collecteur/ascenseur/distributeur
    editor.ts      FloorEditor : clic sur un étage → vue de dessus (caméra non pilotée par OrbitControls, plans near/far qui coupent les autres étages), case survolée via worldToCell, aperçu fantôme ; étage impair : caméra tournée de 180° (nord de la grille toujours en haut)
    balls.ts       BallsView : InstancedMesh plafonné par RENDER_BALL_BUDGET (data/graphics.ts), interpolation via snapshot() avant chaque tick ; teinte par palier de valeur (BALL_VALUE_TIERS, couleur d'instance) ; écart latéral des voies SPLIT_LANE
  audio/       banque de sons, mixage dynamique (limite de voix simultanées)
    sfx.ts         sons provisoires synthétisés (Web Audio, aucun fichier) : contexte créé au premier geste, MAX_VOICES, regroupement par minIntervalMs, suspendu onglet caché, muet (M), limiteur avant la sortie (LIMITER) ; réglages dans data/audio.ts
  ui/          HUD, menus, infobulles, options (DOM) (floaters.ts : chiffres flottants en pool DOM ; floorLabels.ts : revenu par étage, base, badge « Ascenseur saturé »)
    floorPreview.ts (render/) surlignage de l'étage visé par « Agrandir » ; data/texts.ts : textes d'interface
    hud.ts         une phrase par achat, compteur de billes bonus ; barre du haut (pièces, revenu/s, limite active) et colonne d'achats à droite (coût formatCost, effet avant achat, grisé selon core/shop.ts) ; DOM réécrit HUD_REFRESH_PER_SECOND fois/s (data/graphics.ts)
    editPanel.ts   panneau d'édition (pièces, coûts, aide), visible seulement en vue d'édition, sous la colonne d'achats ; boutons → actions
  input/       actions unifiées souris / clavier / manette
    actions.ts     Action (select, rotate, remove, exitEdit, drop, toggleMute, cycleFrameLimit, debugAddBalls, selectPiece, buy) ; touche B (debugAddBalls) : en mode ?debug seulement, ajoute DEBUG_LOAD_BALLS (5 000) vraies billes ; le compteur ?debug affiche i/s, billes en jeu, billes affichées, temps moyen d'un tick (ms) ; souris : clic = select (sur le distributeur en vue 3D : drop), Maj + clic = remove, clic droit = rotate ; clavier : R, Suppr, Échap, Espace (drop), M (son), 1–4
  platform/    prefs.ts (préférences localStorage : limite d'images) ; plus tard Electron (main), Steam, modes de fenêtre, gestion de l'énergie, sauvegarde fichier
tests/         tests Vitest de core/
docs/          plan.md, progress.md, decisions
```

## Simulation des billes

- Chaque étage est compilé en **trajet** (route) : une suite de segments avec leur longueur et l'effet de chaque pièce.
- Une bille = position le long du trajet + matériau + valeur. Elle avance à vitesse donnée ; en franchissant une pièce, l'effet s'applique. Pas de physique.
- Logique à pas fixe (20 ticks/s) ; le rendu interpole entre deux ticks pour la fluidité.
- Le rendu affiche au plus un **budget de billes** (ex. 5 000 selon le préréglage) ; au-delà, le revenu est calculé par la formule de débit, sans entités supplémentaires.
- Petits détails visuels (tangage, rebonds aux virages) ajoutés au rendu seulement, jamais dans la logique.

## Économie (formules, dans core/economy.ts)

- revenu/s = débit × valeur moyenne par trajet
- débit = min(billes / temps de cycle, capacité ascenseur ÷ charge de l'ascenseur) ; une pièce à capacité (anneau) ne bloque pas : débordement (13b)
- valeur moyenne par trajet : une pièce à capacité applique ses effets à min(billes/s qui arrivent, capacité) billes/s ; le surplus passe sans effet (`traceValue` dans economy.ts, `tick.ts` : crédit de passage, réserve = capacité × durée du trajet pour absorber les groupes de billes)
- temps de cycle = somme des durées des segments (core/motion.ts) : cases / vitesse + chutes √(2h/g)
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
- Toute somme d'argent ou valeur de bille est un Decimal (break_eternity), jamais un `number`.
- Toute nouvelle règle de `core/` a un test.
