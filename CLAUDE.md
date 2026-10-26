# Clatterworks (nom provisoire)

Jeu incrémental 3D pour Steam : une tour-machine à billes. Chaque étage est un circuit construit sur une grille vue de dessus ; les billes descendent, prennent de la valeur, sont encaissées en bas et remontées par un ascenseur. Prestige = l'Effondrement.

Dev solo en vibe coding sur abonnement Pro : sois économe en tokens (lis seulement les fichiers utiles, réponses courtes).

## Documents de référence (à lire seulement si la tâche le demande)

- `docs/concept.md` : design complet (pièces, économie, ères)
- `docs/architecture.md` : découpage du code et règles techniques
- `docs/plan.md` : étapes en cours, chacune avec son critère de vérification
- `docs/progress.md` : ce qui est fait, ce qui reste
- `docs/decisions.md` : décisions prises
- `docs/environnement.md` : faits **vérifiés** sur le PC (outils, versions, réglages, pièges). À lire avant toute commande ou vérification d'environnement.

## Stack

TypeScript strict, Vite, Three.js (InstancedMesh), Rapier (seulement entonnoir à clous et Effondrement), break_eternity.js, UI en HTML/CSS par-dessus le canvas, Vitest. Plus tard : Electron + steamworks.js.

## Commandes

- `npm run dev` : lancer le jeu dans le navigateur
- `npm test` : tests Vitest
- `npm run sim` : simulateur sans affichage (minute de chaque palier)
- `npm run build` : build de production
- `npm run lint` : vérification du code
- `npm run format` : Prettier sur tout le projet

## Arborescence

- `src/core/` logique pure (state, tick, route, economy, prestige, offline, save, numbers)
- `src/data/` contenu et équilibrage, aucune logique
- `src/sim/` simulateur
- `src/render/` Three.js · `src/ui/` interface DOM · `src/audio/` · `src/input/` · `src/physics/` · `src/platform/`
- `tests/` tests de `core/`

## Règles d'or

1. `core/` n'importe JAMAIS `render/`, `ui/`, `audio/`, `physics/`. La logique tourne sans écran.
2. Aucune valeur d'équilibrage en dur dans la logique : tout vient de `src/data/`.
3. Argent et valeur des billes = Decimal (break_eternity), jamais `number`.
4. Les billes suivent des trajets calculés (pas de physique). Le revenu vient des formules de `core/economy.ts`, utilisées aussi par le simulateur et le hors ligne.
5. Logique à pas fixe 20 ticks/s ; le rendu interpole.
6. Toute nouvelle règle de `core/` a un test Vitest.
7. Performances : limite d'images, 10 i/s fenêtre inactive, aucun rendu fenêtre cachée. Billes affichées plafonnées par un budget.
8. Texte d'interface lisible à 1280×800 (≥ 12 px) ; toute commande passe par une action (souris, clavier, manette).
9. Sauvegarde versionnée avec migrations ; écriture sûre (fichier temporaire puis remplacement).
10. Aucun asset (image, son, texte de jeu) généré par IA.
11. Tout import relatif finit par `.ts` (`'./numbers.ts'`) : Node exécute le simulateur sans résolution d'extension. Vérifié par `tests/imports.test.ts`.

## Règle absolue : aucune supposition technique

- Ne jamais présenter une supposition comme un fait sur le code, une bibliothèque, une API, un outil, une version, une commande ou le comportement du jeu.
- Avant d'affirmer : vérifier (lire le fichier, lancer la commande ou le test, consulter la documentation officielle).
- Si la vérification est impossible : écrire explicitement « Je ne sais pas » ou « Non vérifié : … », puis dire comment vérifier.
- Interdit sans vérification : « sans doute », « probablement », « normalement », « ça devrait marcher ».
- Ne jamais dire qu'une tâche marche ou qu'un test passe sans l'avoir lancé.
- Ce qui a déjà été vérifié est dans `docs/environnement.md` : ne pas redemander ni revérifier sans raison. Tout nouveau fait vérifié (version, installation, réglage, erreur résolue) y est ajouté immédiatement, avec la date et la façon dont il a été vérifié.

## Façon de travailler

- Une seule étape de `docs/plan.md` à la fois. Ne pas anticiper les étapes suivantes.
- Pour une tâche de plus de quelques fichiers : proposer d'abord un plan court, attendre validation.
- Après une étape : lancer `npm test` et `npm run lint`, résumer en 3 lignes ce qui a changé, mettre à jour `docs/progress.md`.
- Si `docs/architecture.md` n'est plus exact, le mettre à jour.
- Ne pas réécrire un fichier entier pour un petit changement. Ne pas ajouter de dépendance sans le dire.
- En cas de doute sur le design : demander plutôt que deviner.
- Commandes à lancer par l'utilisateur dans PowerShell : toujours dans un seul bloc de code ```powershell, prêtes à copier-coller telles quelles (une commande par ligne, aucun texte ni commentaire mélangé, pas de commande dans une phrase).

## Compactage

Lors d'un /compact, garder : l'étape en cours, les fichiers modifiés, les tests qui échouent, les décisions prises. Oublier l'exploration.
