# Étape 23 – Construction

- **Début** : 2026-10-30 16:25 UTC. Quota au début : 5 h 79 %, 7 j 26 %.

## Objectif

Poser les mécanismes sur la grille avec connexion automatique entrée → sortie, case où la chaîne casse surlignée, voisinage visible ; achats d'étage et d'agrandissement qui ne cassent plus la chaîne. Vérifier : construire une chaîne complète à la souris (Playwright) ; tests de l'éditeur.

## Décisions

- Connexion automatique à la pose : liaison amont ×10, aval ×4, sinon sortie qui rapproche de la sortie de l'étage ×1 (`AUTO_ORIENT`, data/balance.ts ; avant : entrée 2, sortie 2). À égalité, orientation demandée gardée. R et T restent possibles.
- Étage vide traversé directement par le tube, sans temps de plus ni pénalité ; étage où la chaîne commence puis s'arrête = cassure.
- La réaction d'un étage descend la colonne centrale jusqu'au premier mécanisme : l'agrandissement (rangée vide côté entrée) garde la chaîne.
- Case de cassure en rouge + phrase dans le panneau ; liaisons vertes, flèches d'entrée/sortie (render/links.ts).
- `selectPiece` → `selectMechanism` ; debug `?coins=N` ; marge éditeur/HUD 80 px.

## Problèmes rencontrés

- Relecteur : règle `towardExit` sans test direct → test paramétré ajouté (3 cas). progress/decisions mis à jour par le chef.
- Testeur : un 404 non identifié en plus du favicon lors d'une passe (absent à la seconde).
- Restant : une machine sans aucun mécanisme est « atteinte » (revenu 0 sans cassure) ; l'orientation automatique ne regarde que l'étage édité.

## Résultats mesurés

- npm test : 173 tests ; lint, build, prettier, sim (inchangé) : OK.
- Playwright 1280×800 : chaîne de 9 mécanismes de 6 types construite à la souris, revenu 1/s → 4,72/s ; 60 i/s, 33 appels de rendu ; police min 12 px ; aucun chevauchement en vue d'édition ; « Nouvel étage » et « Agrandir » : revenu inchangé (1/s).
- Captures : captures/etape-23-cassure.png, etape-23-chaine-complete.png.

## Fichiers modifiés

- Créé : render/links.ts. Modifiés : core/edit.ts, machine.ts ; data/balance.ts, texts.ts ; render/editor.ts, tower.ts ; ui/editPanel.ts, hud.ts ; input/actions.ts ; main.ts ; tests edit, machine ; docs/architecture.md.
- **Fin** : 2026-10-30 16:35 UTC. Quota à la fin : 5 h 90 %, 7 j 28 %.
- **Commit** : 490cba1.

## Reprendre ici

Arrêt quota (5 h à 90 %). Étape 23 terminée et commitée. Prochaine action : étape 24 (première couche incrémentale) de docs/plan.md.
