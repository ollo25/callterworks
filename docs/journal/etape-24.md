# Étape 24 – Première couche incrémentale

- **Début** : 2026-10-31 18:54 UTC. Quota au début : 5 h 12 %, 7 j 42 %.

## Objectif

Achats (déblocage des mécanismes, réarmement plus rapide), montée en niveau des mécanismes à l'usage (bois → laiton → or), simulateur avec robot stratégie et robot naïf (le naïf perd nettement), rythme des 15 premières minutes réglé (equilibreur).

## Décisions

- Déblocages : domino et rampe au départ ; levier → ballon → seau → cloche (40, 250, 1 600, 4 500). Réarmement à niveaux (ticks entiers, aperçu exact).
- Niveaux à l'usage : seuils 8 et 20 déclenchements, multiplicateurs 1 / 1,5 / 3 (bois, laiton, or) ; retirer un mécanisme perd son niveau.
- Structure : avec score ∝ longueur, allonger ne rapportait rien par seconde (rapport stratégie/naïf 1,07, pilier 1 contredit). Score = (Σ niveaux)^`lengthExponent` × variété × combos × cloches ; exposant 1,4.
- `economy.advance` par morceaux jusqu'au prochain seuil (hors ligne, sim) ; usages bornés à `SAVE_LIMITS.maxUses`.
- Sim : constructeur serpentin (leviers aux virages après déblocage), robots naïf (moins cher) et stratégie (gain/coût, valeur des déblocages), tableau de rythme.
- Réglage (equilibreur) : COSTS.gridExpand 2000×4 → 1500×3 ; newFloor 150×6 → 150×1,6 ; lengthExponent 1,5 → 1,4 ; BELL_BONUS 0,2 → 0,08 ; seuils [20,100] → [8,20] ; multiplicateurs [1;1,5;2,5] → [1;1,5;3].
- Sauvegarde v5 + migration v4 → v5.

## Problèmes rencontrés

- Equilibreur bloqué au 1er essai : croyait COSTS interdit (consigne mal lue) ; rapport 3,70. Autorisé ensuite → cibles tenues.
- Relecteur : coûts en `number` dans le sim (règle 3), plafond 60 en dur, usages hors ligne non bornés → corrigés (sortie du sim identique). Test d'égalité economy/tick ramené de 200 à 7 cycles (niveaux qui montent tôt), compensé par un test sur 1 h (advance = tick à 0,1 %, usages exacts).
- Relecteur, règle 10 : les phrases d'interface (src/data/texts.ts) sont rédigées par l'agent depuis l'étape 18 → question posée à l'utilisateur en fin de phase.
- Sauvegarde pas encore branchée dans main.ts (la partie repart de zéro).

## Résultats mesurés

- npm test 210 (22 fichiers) ; lint, build, prettier OK.
- Sim stratégie 1/5/10/15 min : 3,81 / 24,59 / 55,3 / 83,1 /s ; naïf à 15 min 29,76 ; rapport 2,79 (cible 1,5-3). Premier achat 0:00 ; plus longue attente 2:37 (cible 2:30, toléré ≤ 3:00) ; déblocages 0:30, 2:18, 5:25, 8:02 ; laiton 0:21, or 4:56 ; revenu de départ 1,55/s.
- Navigateur (93 s réelles, sans `?coins`) : levier débloquable à 27,4 s ; domino laiton à 29 s, or à 93 s, teinte visible ; survol « Niveau : Laiton (9/20) » ; verrouillés grisés avec prix ; 60 i/s ; police min 12 px. Captures : etape-24-hud.png, etape-24-laiton.png, etape-24-edit.png.

## Fichiers modifiés

- core/economy, shop, edit, save, tick, timing, offline, state, machine ; data/balance, texts, graphics ; sim/builder.ts, run.ts (créés), simulate.ts ; ui/hud, editPanel ; render/instances, models ; main.ts ; tests (progression, robots…) ; docs/architecture.md.
- **Fin** : 2026-10-31 19:24 UTC. Quota à la fin : 5 h 51 %, 7 j 49 %.
- **Commit** : d008682.
