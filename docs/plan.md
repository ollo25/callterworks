# Plan — phase « Prototype » (3 jours maximum)

Porte plaisir à la fin de la phase. Les étapes marquées [HUMAIN] s'arrêtent pour un choix de l'utilisateur.

## Étape 0 — Nettoyage et base technique
- Branche `matriochka` (créée depuis `rube-goldberg`). Retirer l'ancien jeu avec `git rm` (suppression approuvée par l'utilisateur le 2026-11-07 ; tout reste récupérable dans `rube-goldberg`).
- Garder seulement la base réutilisable, après avoir vérifié ses imports : configuration (package.json, tsconfig.json, eslint.config.js, .prettierrc.json, .gitattributes, index.html), `src/core/numbers.ts` et son test, `tests/imports.test.ts`, `src/audio/synth.ts` si indépendant, `tests/audio/loudness.*` si réutilisable, `.claude/statusline.mjs`, `docs/environnement.md`, `docs/memoire-coordination.md`, `docs/ia-a-declarer.md`.
- Retirer la dépendance Rapier si plus rien ne l'utilise (le signaler).
- Page 3D vide : fond, sol, lumière, caméra. Script `npm run sim` qui tourne (même vide).
- Critère : `npm test`, `npm run lint`, `npm run build` passent ; la page charge sans erreur console (testeur) ; `git grep -i "bille\|rube\|clatter"` ne trouve plus rien hors docs/memoire-coordination.md et docs/environnement.md.

## Étape 1 — Boucle de base, en formes grises
- core : poupée (couches, contenu), tirage au hasard à graine, vendre / ouvrir, argent en Decimal. data : probabilités et valeurs.
- render : une poupée qui arrive, s'ouvre en deux moitiés, révèle son contenu ; deux boutons Vendre / Ouvrir (et clavier).
- Simulateur : 10 000 ouvertures, valeur moyenne par stratégie (toujours vendre / toujours ouvrir / s'arrêter à la couche N).
- Critère : tests du tirage et des règles ; au simulateur, aucune stratégie unique ne domine (sinon il n'y a pas de choix) ; GIF de 5 s.

## Étape 2 — [HUMAIN] Choix du style
- `artiste` propose 3 ou 4 styles très différents sur la même scène (poupée, sol, lumière, compteur), une capture chacun.
- Arrêt : l'utilisateur choisit. Puis `artiste` écrit docs/style.md et src/data/palette.ts et applique le style.
- Décision de l'utilisateur (2026-11-07) : pas de DA définitive maintenant ; style provisoire simple (le moins coûteux, plancher calme), rareté montrée uniquement par des points. DA définitive plus tard, d'après des images de référence fournies par l'utilisateur.

## Étape 3 — Sensation et son de l'ouverture
- `sensation` : anticipation (la poupée tremble), impact, ouverture, pièces qui volent au compteur, « vide » (déception douce et drôle), rare (traitement unique).
- `ingenieur-son` : sons d'ouverture, pièces, vide, rare ; sources : packs Kenney CC0, puis Freesound CC0, puis IA (pas de synthèse comme base) ; sonie mesurée.
- Page d'écoute `tests/audio/ecoute.html` : un bouton par son du jeu, pour que l'utilisateur valide à l'oreille en 1 minute.
- Critère : liste des couches du skill sensation-de-jeu cochée pour chaque cas ; écart de sonie ≤ 3 dB ; GIF de chaque cas.

## Étape 4 — Premières nouveautés et 15 minutes de contenu
- `concepteur` choisit 3 améliorations « façon de jouer » parmi les 10 du concept (dont au moins une d'information et une de risque) et écrit leurs fiches.
- 4 types de contenu (pièces, poupée plus petite, rare, vide) + piège.
- `equilibreur` : 15 minutes de progression.
- Critère : au simulateur, premier achat < 60 s, une nouveauté au plus toutes les 5 min sur 15 min, aucune attente sans choix > 2 min.

## Étape 5 — Critique et porte plaisir
- `joueur-critique` joue les 15 minutes et rapporte ; les problèmes graves sont corrigés (3 allers-retours max).
- `testeur` : GIF « TikTok » de 5 s (le meilleur moment) et build web jouable (`npm run build` + aperçu local).
- **Porte plaisir (arrêt)** : l'utilisateur joue 15 minutes. Critère écrit d'avance :
  1. As-tu envie de continuer à jouer ? (oui / non)
  2. Note de 1 à 10.
  3. Le GIF : tu t'arrêterais en scrollant ? (oui / non)
  4. L'arrivée des poupées est-elle trop lente ou trop plate ?
  Oui à 1 et 3 → on s'engage (phase suivante à écrire). Non → idée n°2, une seule fois (règle anti-boucle).
