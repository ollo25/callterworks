---
name: mesure-et-preuve
description: Protocole de vérification mesurée du jeu (commandes, navigateur automatisé, images par seconde, mémoire, lisibilité, sonie, rythme, GIF de preuve). À charger pour tester une étape avant commit.
user-invocable: false
---

# Mesurer au lieu de juger

Lire docs/environnement.md avant toute commande : il contient les faits vérifiés et les pièges du PC.

## Vérifications de base (toujours)
`npm test` · `npm run lint` · `npm run build` · `npx prettier --check .` · `npm run sim` si l'économie a changé.

## Navigateur toujours muet (règle de l'utilisateur, 2026-11-07)
- Tout navigateur lancé par un agent (Playwright, Chrome en CDP ou autre) l'est avec l'option `--mute-audio`. Aucun son ne doit sortir des haut-parleurs.
- Navigateur MCP : utiliser **seulement** le serveur `playwright-muet` (outils `mcp__playwright-muet__*`, réglé par `.mcp.json` et `.claude/playwright-muet.json`). Ne pas utiliser les navigateurs Playwright des plugins (lancés sans `--mute-audio`). Si `playwright-muet` n'est pas disponible : ne pas ouvrir de page qui joue du son, et le signaler.
- Script Playwright : `chromium.launch({ args: ['--mute-audio'] })`.
- Mesures de son : uniquement par rendu hors ligne (`OfflineAudioContext`), jamais en jouant le son à voix haute.
- Seule exception : la page d'écoute `tests/audio/ecoute.html`, que l'utilisateur ouvre lui-même. Un agent ne l'ouvre jamais.

## Dans le navigateur (si l'étape touche l'écran)
Lancer `npx vite --port N --strictPort`, piloter avec Playwright en 1280×800 :
- Erreurs console (toutes listées).
- Images par seconde en ?debug, sur 10 s ; appels de rendu ; `renderer.info.memory` avant/après un cycle.
- Tailles de police calculées ≥ 12 px.
- Le comportement décrit dans la consigne, rejoué pas à pas.

## Rythme (si l'étape touche la progression)
Avec le simulateur ou un joueur automatique : temps jusqu'à la 1re récompense, au 1er achat, à chaque nouveauté « façon de jouer », plus longue attente sans choix possible. Comparer aux cibles de docs/concept.md.

## GIF de preuve (si l'étape est visible)
- 3 à 5 s, le moment clé de l'étape, 960×540, sans interface de débogage.
- Méthode vérifiée : voir docs/environnement.md (captures en boucle + assemblage Pillow).
- Rangé dans docs/gifs/etape-NN.gif ; c'est ce que l'utilisateur regarde sur son téléphone.

## Rapport
Une ligne par vérification : OK / ÉCHEC + chiffre mesuré. Pour un échec, l'extrait d'erreur utile seulement. Ce qui n'a pas pu être mesuré : « Non vérifié : … » et comment le vérifier.
Commande refusée : ne jamais la contourner ; la signaler.
