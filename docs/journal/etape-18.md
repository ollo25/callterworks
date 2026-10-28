# Étape 18 : comprendre les achats

- **Début** : 2026-10-28 17:35 (Paris). Quota : 5 h 42 %, 7 j 7 %.
- **Fin** : 2026-10-28 18:05 (Paris). Quota : 5 h 50 %, 7 j 9 %.

## Objectif

Retours n° 5, 6, 7 (et 8 si le temps le permet) : chaque achat explique en une phrase ce qu'il fait ; étage visé par « Agrandir » surligné avant l'achat ; limite des billes bonus (Espace) rendue visible ; variations de hauteur des sons.

## Décisions

- [agent] Limite des billes bonus gardée (5 en jeu) mais rendue visible : sans limite, marteler Espace remplacerait la construction (pilier « construire simple, regarder spectaculaire » et jeu incrémental, pas un jeu de clic).

- [agent] Une phrase par achat dans data/texts.ts (≤ 71 caractères), sous le nom du bouton ; « Agrandir » devient « Agrandir l’étage N ». Étage visé = règle inchangée de gridFloor() (étage en édition, sinon le dernier) : règle compréhensible une fois l'étage nommé et surligné.
- Surlignage (render/floorPreview.ts) : boîte bleue translucide + contour, visible à travers la tour ; actif au survol de la ligne ou au focus du bouton. Survol écouté sur une enveloppe, car un bouton grisé ne reçoit pas ces événements (CSS pointer-events:none sur les boutons grisés).
- Compteur « Billes bonus : n/5 » + règle dans la barre du haut ; clignote orange 600 ms (BONUS_FLASH_MS) si Espace est refusé.
- Son : hauteur ± 2 à 3 demi-tons par son (semitones ; 0 pour l'encaissement, déjà en gamme), gain seulement abaissé de 0 à 25 % (GAIN_DIP) : jamais au-dessus du gain normalisé, donc la crête mesurée reste la borne.

## Problèmes rencontrés

- Le « · » séparateur de la barre s'affichait avant la règle bonus : supprimé par une règle CSS.

## Résultats mesurés

- npm test 183 passent, lint, build, prettier, sim OK. Chrome 1280×800 (Playwright, Vite dev) : police min 12 px, aucun débordement, lignes d'achats sans chevauchement ; colonne d'achats 8 → 525 px (panneau d'édition commence à 566 px), barre du haut jusqu'à x = 577 px : la tour reste visible. Seule erreur console : favicon 404.
- Espace ×6 : compteur 5/5 et classe flash présente. Captures : docs/journal/captures/etape-18-hud.png, -agrandir.png, -bonus-limite.png.

## Fichiers modifiés

index.html, src/ui/hud.ts, src/main.ts, src/data/{texts,graphics,audio}.ts, src/audio/sfx.ts, src/render/floorPreview.ts (nouveau).

## Retours relecteur et testeur (aller-retour 1)

- Bouton grisé : `aria-disabled="true"` au lieu de `disabled` (focus clavier conservé, `pointer-events:none` retiré) ; le clic est ignoré dans le HUD et `buy()` refuse déjà (`canBuy` : tooPoor/maxed).
- `gridPreview` est maintenant calculé en direct (survol relu par `:hover` à chaque rafraîchissement, focus = `document.activeElement`) : ne reste plus bloqué.
- Textes du HUD écrits seulement s'ils changent (`setText`). `.hud-bonus` : 13 px explicite.
- Vérifié : Tab jusqu'à « Agrandir l’étage 4 » (grisé) → étage surligné (docs/journal/captures/etape-18-agrandir-clavier.png). npm test 183, lint, build, prettier OK.

## Bilan (chef de projet)

- Testeur : polices ≥ 12 px, 0 débordement, HUD 18,6 % de l'écran ; surlignage souris et clavier = étage nommé ; compteur 1/5 → 5/5 puis clignotement au 6e appui ; son : variations jamais plus fortes que sans variation (pire cas drop −0,66 dBFS, sans variation −0,38, méthode différente de l'étape 11) ; 60 i/s avec 1 000 billes. Sim inchangée.
- Après aller-retour 1 : test 183, lint, build, prettier OK (relancés par le chef de projet). Focus clavier sur bouton grisé vérifié par le développeur (capture etape-18-agrandir-clavier.png).
- Notés dans progress (problèmes connus) : 2 `clear` par image, pas de code manette, sonie non comparable à l'étape 11.
- Commit : a8396ba.
