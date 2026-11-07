# Plan – Prototype (phase 1)

Question à laquelle le prototype répond : **est-ce agréable à regarder et à modifier ?**
Une étape = une session de Claude Code. Après chaque étape validée : commit Git, `/clear`.

## Étapes

### 0. Initialisation

Vite + TypeScript strict + Vitest + ESLint + Prettier. Scripts `dev`, `test`, `sim`, `build`, `lint`. Arborescence de `docs/architecture.md` avec dossiers vides. Dépendances : three, @dimforge/rapier3d-compat, break_eternity.js.
**Vérifier** : `npm run dev` affiche une page ; `npm test` passe un test vide ; premier commit.

### 1. Nombres

`core/numbers.ts` : enveloppe Decimal, formatage « 1,23 K / M / B… » puis notation scientifique.
**Vérifier** : tests de formatage (0, 999, 1 234, 1e6, 1e15, 1e300).

### 2. Données

`data/materials.ts` (bronze, argent, or), `data/pieces.ts` (rail, virage, anneau doré, diviseur, collecteur), `data/balance.ts` (coûts de base, croissances, vitesses, capacités).
**Vérifier** : types stricts, aucune logique dans `data/`.

### 3. État et sauvegarde

`core/state.ts` (grille de départ GRID_START_SIZE (3×3, data/balance.ts), pièces posées, billes, pièces de monnaie, niveaux) et `core/save.ts` (JSON versionné, localStorage pour l'instant).
**Vérifier** : test aller-retour sauvegarde → chargement identique ; test de migration factice v1 → v2.

### 4. Compilation d'un étage

`core/route.ts` : grille + pièces → trajet (segments, longueur, effets). Circuit incomplet → les billes tombent sans gain.
**Vérifier** : tests sur 3 grilles (ligne droite, circuit avec anneau, circuit cassé).

### 5. Économie

`core/economy.ts` : temps de cycle, débit (min des trois limites), valeur par trajet, revenu/s, coût du n-ième achat.
**Vérifier** : tests avec des valeurs calculées à la main.

### 6. Simulation

`core/tick.ts` : distributeur, billes qui avancent le long du trajet, effets des pièces, file de l'ascenseur, encaissement.
**Vérifier** : test « après 60 s simulées, le revenu réel est à ± 5 % de la formule ».

### 7. Simulateur

`sim/simulate.ts` : un robot qui achète l'option la plus rentable ; affiche la minute de chaque palier (2e bille, anneau, diviseur…).
**Vérifier** : `npm run sim` tourne en moins de 5 s et affiche un tableau lisible.

### 8. Rendu 3D

`render/` : scène Three.js, un étage et ses pièces en formes simples, ascenseur, caméra orbitale, billes en InstancedMesh avec interpolation, compteur d'images par seconde (mode debug).
**Vérifier** : 1 000 billes à 60 i/s sur ton PC.

### 8b. Chute réaliste et vitesse des billes

`data/geometry.ts` (hauteurs, gravité) ; `core/motion.ts` : trajet en segments (cases et chutes), durée de chaque segment (case = 1 / vitesse, chute = √(2h/g)), seule source pour `economy.ts`, `tick.ts` et `render/path.ts` ; chute affichée en t². Debug `?speed=X` et `?g=X` (lus au chargement). Choix de la vitesse et rééquilibrage : reportés à l'étape 13b.
**Vérifier** : test (dont tick à ± 5 % de la formule), lint, build, prettier, sim ; chutes jugées à l'œil dans le navigateur.

### 9. Édition d'étage

Clic sur l'étage → vue de dessus ; poser, tourner, supprimer une pièce ; coût déduit ; retour en vue 3D.
**Vérifier** : construire un circuit complet à la souris sans bug.

### 9b. Étage cassé : chute et goulotte de secours

Circuit incomplet (concept : « les billes tombent à l'étage suivant sans gain ») : la bille roule sur la piste jusqu'à la cassure, tombe sur une goulotte de secours visible sous l'étage, qui la ramène à l'entrée de l'étage suivant à vitesse de roulement. Effets des pièces de l'étage cassé ignorés. Durée d'un étage cassé (début du trajet + chute + goulotte) ≥ `size` cases de roulement (anti-exploit). Segments dans `core/motion.ts` (seule source pour economy, tick et rendu) ; profondeur de la goulotte dans `data/geometry.ts`.
**Vérifier** : test obligatoire « un étage vide ne rapporte jamais plus qu'un circuit complet en rails seuls, ni qu'un circuit avec anneau » ; tick à ± 5 % de la formule ; test, lint, build, prettier, sim ; chute et goulotte jugées à l'œil.

### 10. Interface

HUD DOM : pièces, revenu/s, acheter une bille, améliorer l'ascenseur, 3 améliorations avec effet affiché avant achat.
**Vérifier** : texte lisible à 1280×800.

### 11. Sensations

Clic = lâcher une bille ; sons provisoires (cliquetis, encaissement) avec limite de voix simultanées ; petit tangage visuel des billes.
**Vérifier** (mesuré par le `testeur`, pas d'écoute demandée à l'utilisateur) : volume de chaque son mesuré et normalisé (aucun son plus fort que les autres, aucune saturation avec 8 voix), test, lint, build, prettier sous Windows. L'écoute subjective est faite par l'utilisateur à la revue de fin de phase.

### 12. Énergie

Limite d'images (30/60/illimité), 10 i/s onglet inactif, aucun rendu onglet caché (la logique continue). Au retour d'un onglet caché, le temps perdu au-delà de 0,25 s par image est rattrapé par le calcul d'`economy.ts` (même règle que le hors ligne), pas par des ticks.
**Vérifier** : utilisation CPU/GPU mesurée onglet caché et onglet inactif ; test de rattrapage (revenu après 10 min cachées = formule, ± 5 %).

### 13. Test de charge

Touche debug : 5 000 billes.
**Vérifier** : images par seconde mesurées sur le PC de l'utilisateur (Playwright + mode ?debug). Le test sur un portable à puce intégrée est reporté à la revue de fin de phase (facultatif, fait par l'utilisateur s'il en a un).

### 13b. Vitesse des billes et rythme

- Vitesse de roulement : choisie par l'agent à partir de l'échelle physique (une case ≈ 5 cm) et de la lisibilité mesurée, notée « [agent] » dans docs/decisions.md ; l'utilisateur la révisera à la revue de fin de phase.
- Anneau saturé (problème connu) : trancher entre débordement (les billes en trop passent sans bonus) et blocage actuel ; noter « [agent] ».
- Robot du simulateur : il doit aussi acheter étages, agrandissements de grille et capacité d'anneau.
- Régler au simulateur le rythme de la première heure avec les coûts, l'ascenseur, `START`, `COSTS.ringCapacity` et `RING_CAPACITY_PER_LEVEL` (ces deux derniers sont PROVISOIRES), jamais avec la vitesse. Mettre à jour les tests economy/tick et lister les valeurs changées.
  **Vérifier** : `npm run sim` atteint les cibles de la première heure (± 30 %), y compris « ascenseur saturé » ; test, lint, build, prettier.

### 13c. Ambiance minimale et lisibilité

But : que les testeurs jugent un jeu présentable, pas un rendu de test (pas le style final).

- Éclairage chaud, matériaux simples bois et laiton, billes brillantes, une ombre, un fond.
- Problèmes connus à corriger : bille qui traverse la dalle pleine à une cassure (case vide ouverte ou trou visible) ; goulotte cachée par la dalle avec la caméra de départ ; chute oblique sur les grilles de taille paire (vérifier à l'écran, puis corriger si confirmé).
- Montée de l'ascenseur : l'animer seulement si `tick` reçoit un temps de montée défini dans `core/motion.ts` (source unique des durées, compté aussi par `economy.ts`) ; sinon laisser tel quel et le noter.
  **Vérifier** : captures 1280×800 avant/après dans le journal de l'étape ; images par seconde toujours ≥ 60 avec 1 000 billes ; test, lint, build, prettier.

### 14. Préparation du test joueurs (fait)

Ce test demande de vrais joueurs : l'agent ne le fait pas.

- L'agent prépare `docs/test-joueurs.md` : comment lancer le jeu, consigne à lire aux testeurs (« 15 minutes, sans explication »), grille d'observation (comprennent-ils la grille ? améliorent-ils l'ascenseur ? veulent-ils continuer ? ce qui les gêne), et la liste des décisions « [agent] » à relire par l'utilisateur.
- Puis il s'arrête et prévient l'utilisateur : revue de fin de phase (son, vitesse, visuel, décisions [agent]) et test avec 3 personnes.
  **Décision** (utilisateur) : passer à la tranche verticale, ou corriger le cœur du jeu.

## Phase 1b – Lisibilité (d'après docs/retours-phase-1.md)

La revue de fin de phase 1 montre que le joueur ne comprend pas ce qui se passe. Ces étapes passent avant le test avec 3 personnes. Chaque étape vérifie, par captures dans le journal, que le problème visé est visible et compréhensible sans texte d'aide long.

### 15. Sens des pièces et circuit cassé

Retours n° 3 et 4. Sens visible sur chaque pièce orientée ; aperçu fantôme dans le bon sens ; case où le circuit casse surlignée. Corriger le bug (pièce posée à l'avance dans le mauvais sens, circuit visuellement lié mais cassé). Envisager l'orientation automatique des pièces le long du chemin, si elle simplifie la construction sans toucher aux fondations.
**Vérifier** : test qui reproduit le bug ; captures d'un circuit valide et d'un circuit cassé.

### 16. Passage entre les étages

Retour n° 1. Liaison visible et logique entre la sortie d'un étage et l'entrée du suivant (trou, tube ou goulotte). Plus aucune bille qui sort par le bord sans raison visible.
**Vérifier** : captures de la tour sous deux angles ; durées toujours issues de `core/motion.ts` (même temps de cycle pour economy et tick).

### 17. Montrer la valeur

Retours n° 2, 4 et 5. Effet de chaque pièce visible sur la bille (chiffre, couleur ou éclat après l'anneau ; séparation visible au diviseur) ; montant qui apparaît au collecteur ; revenu de chaque étage ; file d'attente de l'ascenseur visible quand il est saturé.
**Vérifier** : captures ; images par seconde toujours ≥ 60 avec 1 000 billes.

### 18. Comprendre les achats

Retours n° 5, 6 et 7. Chaque achat explique en une phrase ce qu'il fait ; l'étage visé par « Agrandir » est surligné avant l'achat (ou choisi) ; limite de billes lâchées avec Espace rendue visible, ou supprimée si rien ne la justifie (décision [agent]). Son : variations de hauteur pour réduire la répétition (retour n° 8, si le temps le permet).
**Vérifier** : captures du HUD ; texte ≥ 12 px à 1280×800.

### 19. Préparation du test (fait ; test reporté après la phase 1c)

L'agent met à jour docs/test-joueurs.md, puis s'arrête et prévient l'utilisateur : revue rapide, puis test avec 3 personnes, 15 minutes chacune, sans explication.
**Décision** (utilisateur) : passer à la tranche verticale, ou corriger le cœur du jeu.

## Phase 1c – Réactions en chaîne (annulée)

Remplacée le 2026-10-30 par la phase 2 : l'utilisateur a choisi de faire évoluer le jeu vers une vraie machine de Rube Goldberg (docs/concept.md, concept v2).

## Phase 2 – Mini-prototype « machine de Rube Goldberg » (concept v2)

Travail sur la branche Git `rube-goldberg` (créée depuis main, qui garde le prototype v1). On réutilise la tour, la caméra libre, l'éditeur sur grille, l'interface, la sauvegarde, le simulateur et l'outillage ; on remplace les billes, les rails et les anneaux par des mécanismes.
Question à laquelle la phase répond : **est-ce satisfaisant de regarder sa machine se déclencher, et reconnaît-on chaque objet ?**

### 20. Branche et modèle des mécanismes

Créer la branche `rube-goldberg`. Dans `core/` : un mécanisme = entrée, sortie, durée exacte ; la machine = un graphe de déclenchements sur les plateaux (fourche et porte ET prévues dans le modèle, pas encore en jeu). Durées issues d'une source unique (comme `core/motion.ts`). Économie d'un passage : longueur × variété × combos ; revenu/s = score ÷ (durée de la chaîne + réarmement). Retirer de la logique ce qui ne sert plus (billes, ascenseur) en gardant les tests verts ; migration de sauvegarde.
**Vérifier** : tests de propagation, de durée, de score ; revenu exact = tick à ± 5 %.

### 21. Six mécanismes, une tâche, le réarmement

En données et en logique : dominos, bille sur rampe, levier, seau, ballon, cloche ; une tâche finale (ex. allumer une lampe) ; le réarmement automatique.
**Vérifier** : tests ; une machine de 6 mécanismes se propage du haut vers la tâche et recommence.

### 22. Rendu et animations

Les 6 mécanismes et la tâche en 3D, style « jouets en bois et laiton », silhouettes reconnaissables ; animations scénarisées avec mouvement crédible et durée exacte ; caméra qui suit la réaction (mode activable) en plus de la caméra libre ; un son par mécanisme (pack libre à licence vérifiée, ou synthèse).
**Vérifier** : captures et courte vidéo ou suite d'images dans le journal ; ≥ 60 i/s ; texte ≥ 12 px.

### 23. Construction

Poser les mécanismes sur la grille, connexion automatique entrée → sortie (comme l'orientation automatique de l'étape 15), case où la chaîne casse surlignée, voisinage visible.
**Vérifier** : construire une chaîne complète à la souris (Playwright) ; tests de l'éditeur.

### 23b. DA provisoire (fait : 3 styles comparés)

Décision de l'utilisateur (2026-10-31) : pas de DA définitive maintenant. Il choisit un des 3 styles comme **base provisoire**, simple et lisible ; les deux autres sont retirés du code. On ne peaufine pas le visuel avant d'avoir toutes les mécaniques.

### 24. Première couche incrémentale

Achats (nouveaux mécanismes, réarmement plus rapide) et **montée en niveau des mécanismes à l'usage**, visible (bois → laiton → or). Simulateur adapté : un robot « stratégie » et un robot naïf (le moins cher) ; le robot naïf doit perdre nettement.
**Vérifier** : `npm run sim` ; tests ; rythme des 15 premières minutes réglé (sous-agent `equilibreur`).

### 25. Point d'arrêt : validation (fin de la phase 2)

L'agent met à jour docs/test-joueurs.md : test de reconnaissance (3 personnes nomment chaque objet sans légende), « est-ce satisfaisant à regarder ? », grille d'observation. Il prépare aussi 2 ou 3 captures animées de la machine qui se déclenche, prêtes à être postées par l'utilisateur. Puis il s'arrête et prévient l'utilisateur.
**Décision** (utilisateur) : continuer (profondeur, clients, page Steam), ajuster, ou changer d'idée.

## Phase 3 – Direction artistique définitive (après les mécaniques)

Décision de l'utilisateur (2026-10-31) : une fois toutes les mécaniques en place, l'utilisateur fera générer par Gemini des images de référence de DA ; l'agent s'en inspire pour la DA du jeu. Les images générées servent **uniquement de référence interne** : jamais intégrées au jeu, à la page Steam ni au marketing.
Pistes à explorer à ce moment-là :

- **Remplacer les plateaux carrés abstraits par des surfaces réelles** (étagères d'atelier, table de cuisine, pile de livres, rebord de fenêtre…), avec la même logique de grille. Chaque lieu (cuisine, atelier, jardin…) a ses surfaces.
- Garder des références compatibles avec une 3D stylisée faite en code et des packs low-poly : sinon l'agent ne pourra pas les reproduire.
- **Recette low-poly stylée** (techniques de rendu, sans outil externe) : ombrage plat (flat shading), palette limitée et cohérente, éclairage en dégradé doux ou toon, occlusion ambiante (SSAO), ombres douces, léger brouillard de profondeur, contour en post-traitement, bloom discret sur les éléments lumineux. Comparer avant/après par captures, et garder ≥ 60 i/s.
- Modèles complexes : packs low-poly libres (Kenney, Quaternius, Poly Pizza), licence de chaque modèle vérifiée.
