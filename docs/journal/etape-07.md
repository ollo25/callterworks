# Étape 7 — L'établi : déplacer, ouvrir (double-clic), vendre ; nouvelle arrivée

## Dates et quota
- Début : 2026-11-12 (heure du PC à la création du journal). Quota au début : 5 h 10 %, 7 j 7 % (`.claude/usage.json`).

## Objectif (consigne au developpeur, résumée)
- Plan, étape 7 ; fiche : docs/mecaniques/arbre-de-competences.md §2.2 à §2.4 (correction du 2026-11-12).
- core : socle, feutre à placement libre, comptoir (cible), règle d'arrivée (≤ 1 poupée fermée devant soi, ≥ A entre deux départs, glissement g), une ouverture à la fois.
- input : choisir, ouvrir (double-clic / Espace / A), déplacer (maintenir le clic / Entrée + flèches / gâchette + stick), vendre au comptoir, annuler ; outils existants branchés.
- render : établi de trois quarts, poupée saisie qui suit le curseur.

## Décisions (developpeur, 2026-11-12)
- Modèle : `phase` ne garde que la main (`idle`, `selling`, `opening`, avec la place `x`, `z`) ; les poupées fermées sont dans `table` (socle et feutre) et sur `belt` (tapis). Raison : plusieurs poupées fermées à la fois ; le reste du code lit `readableSlot`, `game.painted`, `game.peekedKey` (accesseurs sur la poupée visée) et change peu.
- La poupée intérieure d'une chaîne sort dans `table` au début de la révélation (`emerging`) : l'appui y est retenu comme avant, joué à la fin de l'ouverture.
- Une vente ou une ouverture d'une AUTRE poupée pendant une animation est refusée (`busy`, « Une main à la fois »), vente comprise. La fiche ne cite que l'ouverture ; accepter les ventes en parallèle demanderait plusieurs animations à la fois (étape 8, Deux mains). Aucune poupée visée pendant une animation : l'appui écourte la phase comme avant (marteleur inchangé).
- Poupée visée = sélectionnée, sinon celle qui sort de la chaîne, sinon celle du socle, sinon (main libre) la plus ancienne du feutre. Raison : ne jamais laisser Espace sans effet quand une poupée est sur le feutre.
- « Devant soi » compte aussi la chaîne dont la poupée intérieure n'est pas encore sortie. Raison : sans cela, la poupée suivante partirait pendant le tremblement et l'on aurait 3 poupées fermées d'un coup.
- La 1re poupée de la partie arrive en `DURATIONS.startDeliver` (0,5 s), ne compte pas dans `dollsPlaced` (comme avant) et est comptée partie A avant son arrivée : la 2e part dès qu'elle est posée.
- Le déplacement à la souris saisit sur un plan à mi-hauteur de poupée (la poupée reste sous le curseur) ; le point visé garde sa valeur non aimantée, l'aimant n'attire que vers le comptoir (sinon les flèches restaient collées au comptoir).
- Double-clic = deux `pointerdown` sur la même poupée à moins de 400 ms (`GESTURES.doubleClickMs`), et non le réglage du système : testable, mais indépendant du réglage de l'utilisateur. Ouverture au 2e appui (pas au relâchement).
- `DOLL_HEIGHT.first` 1,6 → 1,8 : la poupée du socle mesurait 129 px, la fiche demande ≥ 140 px (mesuré maintenant 148 à 164 px).
- Felt et comptoir : dimensions provisoires (data/workbench.ts) choisies d'après des captures 1280×800 pour ne pas passer sous les cartes de la boutique ; panneau « Dedans » remonté (top 11 %) pour ne pas cacher le comptoir. Style visuel provisoire inchangé (le feutre réutilise la matière du tapis).
- Supprimés : file de 3, tapis gelé, « File pleine : tapis arrêté », panneau « File », boutons Vendre / Ouvrir, `instantWhenEmpty`, `approachingDoll`, critères P4a' / P4b et séries « instantané » du simulateur. Gardés : boutons Loupe et Peindre, boutique, carte de commande, bouton Grande.
- Pas de sauvegarde dans le jeu à cette étape (rien dans `src/`) : aucune version ni migration à écrire.

## Problèmes rencontrés
- `glideTotal` à 0 pour les poupées du tapis : une poupée arrivée devant un socle occupé ne se posait jamais (simulateur figé à 3 poupées). Trouvé par un script d'essai du marteleur ; corrigé (g = `DELIVERY.glideSeconds`), test « glisse en g ».
- 94 tests en échec après la refonte du core : les tests réglaient `game.phase = { kind: 'choice' }`, `game.queue`, `game.readTick`. Réécrits avec `tests/helpers.ts` (`putAtSocle`, `deliverNext`, `setReadAge`, `readyToAct`) ; `game.test.ts` refait, `workbench.test.ts` ajouté.
- Le comptoir passait sous les cartes de la boutique et sous le panneau « Dedans » (capture) : comptoir rapproché du socle, panneau remonté.
- `feelEvents` annonçait un trophée de la Grande à chaque ouverture d'une couche (la phase passe maintenant par `idle` entre deux couches) : la fin de chaîne se reconnaît à une vente ou une ouverture sans poupée dedans.
- `cat <<'EOF'` avec apostrophes (4 fois) et `\r\n` dans un heredoc : écrits avec l'outil Write.

## Résultats mesurés
- `npm test` : 365 tests (21 fichiers) ; `npm run lint`, `npx tsc --noEmit`, `npm run build` passent ; `npm run sim` 27 s.
- Simulateur : critères 1 à 6 OK ; 7' établi vide 0,0 % (trivial : il y a toujours une poupée en route) ; M1a 3,56, M1b OK, M1c OK ; M2 OK ; P1, P2, P3, P8, G1, R3, P7 OK ; A1 = 1,000 (242 / 242 poupées posées) ; A0 : au plus 1 poupée fermée avant un départ, 0 départ avant A, écart minimal 3,30 s (Tapis rapide), poupée derrière le socle pose 31,8 %, lent 51,6 %, presse 12,9 %, marteleur 2,9 %. ÉCHEC : P5 (posé 0,987, pressé 0,947), G2 (1re Grande : médiane 12:00, pire graine 14:19), P6 (commandes +6,9 % pour +8 %, dorées −9,0 %) : à régler par l'equilibreur (A passe de 3,6 s à 4,0 s).
- Navigateur (Chrome muet, 1280×800) : 59,9 i/s, 33 appels de rendu, police ≥ 13 px, 0 erreur console ; clic, double-clic, glisser sur le feutre, glisser sur le comptoir (vente), Entrée + flèches + Entrée, Tab, refus pendant une ouverture : tous réussis.

## Fichiers modifiés
- Commit : 845b050 (code, tests, docs, GIF).
- core : `src/core/game.ts` (refonte), `src/core/bench.ts` (nouveau).
- data : `src/data/workbench.ts` (nouveau), `balance.ts`, `board.ts`, `controls.ts`, `feel.ts`, `texts.ts`, `ui.ts`.
- input : `src/input/controls.ts`, `gestures.ts`, `gamepad.ts` (nouveaux sauf controls).
- render / ui : `src/render/board.ts`, `cameraDive.ts`, `feelEvents.ts`, `workbench.ts` (nouveau), `src/ui/hud.ts`, `hud.css`, `src/main.ts`.
- sim : `run.ts`, `progress.ts`, `progressCriteria.ts`, `criteria.ts`, `simulate.ts`.
- tests : `helpers.ts`, `workbench.test.ts` (nouveaux), `game`, `grande`, `shop`, `orders`, `paint`, `forgone`, `feel*`, `progress`, `sim`, `doll`.
- docs : `docs/architecture.md`, `docs/environnement.md`, ce journal.
- Hash du commit : aucun (le developpeur ne commite pas).

## Circuit (chef de projet)
- Relecteur : 8 points. Corrigés : frémissement du refus, 4 valeurs en dur déplacées dans src/data, tests directs (advanceGrab, push, socle), drop/cancel/grabSelected jamais rejetés. Tranché : le socle est une cible (fiche §2.2 amendée). Reportés à l'étape 8 : manette pour buy1-3, Tapis rapide, verrous de la Grande (boutique remplacée).
- Testeur : tous les gestes souris et clavier OK ; écart souris − touche ≤ +172 ms ; 20 ouvertures au socle sans déplacement en 29,0 s ; poupées 147,8 à 163,8 px ; texte min 13 px ; 59,8 à 60,0 i/s ; règle d'arrivée sur 3 min : 0 violation. Manette : Non vérifié (impossible dans Playwright ; table d'actions testée). GIF : docs/gifs/etape-07-etabli.gif (4,3 s), docs/gifs/etape-07-boucle.gif.
- Testeur, problèmes : HUD sur le coin du feutre (corrigé : feutre borné, caméra décalée de 0,8 ; 0/969 points sous le HUD en vue normale) ; grabToggle perdable (corrigé). Reste : pendant la plongée (couche ≥ 3), 38 à 100 points sur 969 passent sous les cartes de la boutique : reporté à l'étape 8 (boutique remplacée).
- Joueur-critique : (1) double-clic perdu sur la poupée intérieure qui sort (12/12) → corrigé à l'aller-retour 3 ; (2) rien n'apprend à ouvrir → étiquette « Double-clic ou Espace : ouvrir » (aller-retour 3) ; (3) micro-attentes sans choix 17,6 % du temps (cause : écart A entre départs) → **reporté** : c'est le plafond de cadence voulu par M1 (§2.2 ter) ; une poupée d'avance au départ ne retire qu'une seule attente ; à reprendre par l'equilibreur à l'étape 8 avec les nœuds (A plus court, ou choix à faire pendant l'attente : secouer, garder, arbre). À surveiller : la plongée déplace le comptoir de 137 px à l'écran.
- Question pour la porte plaisir : « Après une ouverture, as-tu rouvert la poupée intérieure au double-clic sans attendre ? Combien de fois le jeu n'a-t-il pas pris ton clic ? »
- Aller-retour 3 (critique) : double-clic sur la poupée qui sort = appui retenu comme Espace ; étiquette « Double-clic ou Espace : ouvrir » masquée après 3 ouvertures. Limite notée : un 2e clic dans les 0,25 s de la garde de lecture est ignoré, comme Espace.

## Fin
- Fin : 2026-11-12 11:20 (heure de Paris). Quota à la fin : 5 h 90 %, 7 j 20 %.
- `npm test` 373/373 OK, `npm run lint` OK (relancés par le chef de projet avant le commit).
- Arrêt pour quota (5 h ≥ 90 %) après le commit de l'étape 7 ; l'étape 8 n'est pas commencée.

## Reprendre ici
- Étape 7 finie et commitée. Prochaine action : étape 8 (l'arbre, monde 1 jusqu'à la Grande), quand 5 h < 90 % (remise à zéro 14:00, heure de Paris, le 2026-11-12).
- À traiter à l'étape 8 : manette pour les achats ; Tapis rapide et verrous de la Grande à supprimer ; plongée qui passe sous le HUD (couche ≥ 3) ; micro-attentes 17,6 % (equilibreur) ; G2 et P6 commandes en échec.
