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

### 9. Édition d'étage

Clic sur l'étage → vue de dessus ; poser, tourner, supprimer une pièce ; coût déduit ; retour en vue 3D.
**Vérifier** : construire un circuit complet à la souris sans bug.

### 10. Interface

HUD DOM : pièces, revenu/s, acheter une bille, améliorer l'ascenseur, 3 améliorations avec effet affiché avant achat.
**Vérifier** : texte lisible à 1280×800.

### 11. Sensations

Clic = lâcher une bille ; sons provisoires (cliquetis, encaissement) avec limite de voix simultanées ; petit tangage visuel des billes.
**Vérifier** : 5 minutes de jeu sans son agaçant.

### 12. Énergie

Limite d'images, 10 i/s onglet inactif, aucun rendu onglet caché (la logique continue).
**Vérifier** : utilisation CPU/GPU mesurée dans le gestionnaire des tâches, onglet caché.

### 13. Test de charge

Touche debug : 5 000 billes.
**Vérifier** : noter les images par seconde sur ton PC (et un portable à puce intégrée si possible).

### 14. Test joueurs

Faire jouer 3 personnes 15 minutes sans explication. Noter : comprennent-ils la grille ? améliorent-ils l'ascenseur ? ont-ils envie de continuer ?
**Décision** : passer à la tranche verticale, ou corriger le cœur du jeu.
