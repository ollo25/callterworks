# Étape 17 : montrer la valeur

- **Début** : 2026-10-28 16:53 (Paris). Quota : 5 h 28 %, 7 j 5 %.
- **Fin** : 2026-10-28 17:33 (Paris). Quota : 5 h 42 %, 7 j 7 %.

## Objectif

Retours n° 2, 4 et 5 : effet de chaque pièce visible sur la bille (anneau, diviseur), montant qui apparaît au collecteur, revenu de chaque étage, file d'attente de l'ascenseur visible quand il est saturé. ≥ 60 i/s avec 1 000 billes.

## Décisions

## Décisions de réalisation (développeur)

- Revenu par étage : `incomeByFloor` (economy.ts) = gain de chaque étage (débit × valeur de base × (s après − s avant), s = somme de traceValue) + `base` (débit × valeur de base, encaissé au collecteur). Écart avec la consigne : somme des étages + base = revenu total, car la valeur de départ n'appartient à aucun étage. Étiquette « Base X/s » au collecteur. Un étage sans effet ou cassé affiche +0/s (grisé).
- Teinte de bille : paliers de `BALL_VALUE_TIERS` (data/graphics.ts), couleur d'instance, recalculée seulement quand l'objet Decimal de la bille change. Valeur < 0,9 de départ = brun sombre (billes du diviseur), ≥ 1,3 / 2 / 4 = or / éclat.
- Diviseur : champ `SimBall.lane` (-1 origine, +1 copie ; présentation seulement, sans effet économique) ; le rendu écarte les billes latéralement de `SPLIT_LANE.offset` (0,1 case), progressivement. Pas d'écart pendant les chutes verticales (tubes).
- Chiffres : `SimEvents.cellHits` (passages par case) et `cashedValue` (cumul encaissé) ; `render/effects.ts` émet au plus un chiffre par case et par 0,5 s, un chiffre « +X » au collecteur par 0,5 s (somme). Texte tiré des données de la case (« ×1,5 », « 2 billes ×0,6 »), pas écrit en dur par pièce. Pool DOM de 24 éléments (`ui/floaters.ts`, animation Web).
- « Court éclat » à l'anneau : non fait en 3D ; remplacé par le halo lumineux du chiffre et le changement de teinte de la bille.
- Ascenseur saturé : badge DOM au sommet de l'ascenseur quand `throughput().limit === 'lift'` (règle d'economy.ts). File d'attente déjà dessinée par balls.ts (budget d'affichage) ; ses billes sont maintenant teintées par valeur.
- Étiquettes masquées en vue d'édition.

## Résultats mesurés

- `npm test` 181 passent (nouveau fichier tests/value-display.test.ts : somme des étages, cashedValue, cellHits, lane) ; lint, build, prettier OK.
- `?balls=1000` (Chrome via Playwright, 1280×800, limite d'images 60) : 60 i/s sur 6 relevés (un à 59), tick 0,06-0,07 ms, 1000 billes affichées. Limite 60 : la marge au-delà n'est pas mesurée.
- Console : aucune erreur (hors favicon 404 déjà connu).
- Captures : docs/journal/captures/etape-17-1-depart.png, -2-1000billes-sature.png, -3-anneau-diviseur.png.

## Fichiers modifiés

src/core/tick.ts, src/core/economy.ts, src/data/graphics.ts, src/render/balls.ts, src/render/scene.ts, src/render/effects.ts (nouveau), src/ui/floaters.ts (nouveau), src/ui/floorLabels.ts (nouveau), src/main.ts, index.html, tests/value-display.test.ts (nouveau), tests/drop.test.ts, docs/architecture.md.

## Corrections après relecture / test (aller-retour 1)

- Chiffre flottant par case : clé de source (`c<i>`, `cash`) ; un chiffre encore visible de la même clé est relancé, jamais doublé. Mesure : 4 chiffres visibles = 4 sources distinctes (diviseur, 2 anneaux, collecteur).
- Vue d'édition : `ValueEffects.update(..., visible)` vide le pool et avance les compteurs, rien n'est affiché.
- Contraste : pastille sombre (rgba 0,0,0,0,6) derrière chaque chiffre ; « +X » vert éclairci (#c8f58f). Ratio non remesuré.
- Badge « Ascenseur saturé » : bord droit limité à innerWidth − PANEL_RESERVE_PX (350, désormais exporté) − 12 px ; mesuré à 918,7 px (panneau à 930).
- economy.ts : s et afterFloor en Decimal (règle 3) ; test somme étages + base = total conservé.
- BALL_VALUE_TIERS : indicateur `plain: true`, repli sur le premier palier.
- Test de voie : une bille séparée (voie −1) retrouve la voie 0 en repartant du distributeur.
- Résultats : npm test 182, lint, build, prettier, sim OK. Capture : docs/journal/captures/etape-17-4-corrige.png.

## Problèmes rencontrés

- Relecteur 1 : test de voie sans diviseur (ne testait rien), économie par étage en number (règle 3), PLAIN_TIER fragile. Testeur 1 : chiffres doublés sur une case, chiffres visibles en édition, contraste du « +X » 3,0–3,6, badge collé au panneau. Corrigés (aller-retour 1).
- Relecteur 2 : allocations par image (slice, forEach, template string), offsetWidth à chaque image, test manquant (cellHits remis à zéro), architecture.md incomplet. Testeur 2 : chiffres de cases voisines qui se touchent (35×10 px). Corrigés (aller-retour 2) ; décalage alterné `POP_STAGGER` 0,4 case, chevauchement non remesuré.

## Résultats mesurés (final)

- Testeur 2 : contraste sur pastille 10,1 à 12,2 ; badge 5,1 ; polices 13 à 20 px ; 0 flotteur en édition ; somme étages + Base = HUD (4,76 + 2,8 = 7,56/s) ; 60 i/s avec 1 000 billes (limite 60), 129-150 i/s illimité ; 24 flotteurs DOM max. Sim : 8,13 K/s à 30:00, ascenseur saturé 6:23 (inchangés).
- Après aller-retour 2 (chef de projet) : test 183, lint, build, prettier OK. Développeur : 60 i/s avec 1 000 billes, badge à 893,7 px (panneau 930).
- Fichiers modifiés en plus : docs/decisions.md, docs/progress.md, src/render/editor.ts (export PANEL_RESERVE_PX).
- Commit : ba71ab0.
