# Fiche de style

**Provisoire : DA définitive d'après les références de l'utilisateur** (images Gemini à fournir ; décision du 2026-11-07, voir docs/decisions.md). Cette fiche décrit le style par défaut actuel et sera remplacée, pas prolongée.

## Style provisoire : « bois peint, sol uni »

- Code : `src/data/styles/provisoire.ts` (dérivé de `bois.ts`). Défaut sans paramètre ; les essais restent accessibles par `?style=0` (gris), `1` (bois, sol en planches), `2` (papier), `3` (laque), `4` (argile), `5` (provisoire).
- Capture de référence : docs/gifs/etape-02-provisoire.png (`?debug&seed=8`, 1280 × 800).
- Choisi parce que c'est le moins coûteux des styles colorés : 23 appels de rendu au repos (autant que le gris), aucune texture de sol à peindre, aucun contour, matières mates. Plancher calme : un aplat uni, le plateau (socle clair, tapis vert) porte tout l'intérêt.

## Palette (valeurs dans `provisoire.ts` / `bois.ts`)

| Rôle | Valeur |
| --- | --- |
| Fond | `0xd9bd8e` |
| Sol (uni) | `0xcfa974` |
| Poupée (rouge) · foulard (bleu) · tablier, ourlet (crème) | `0xc92d2a` · `0x2f6fc2` · `0xf6e7c8` |
| Socle | `0xf1dfb8` |
| Tapis | `0x2f5d46` |
| Interface : texte · panneau · bord | `0x2e1d12` · `0xf7ecd2` · `0x5a3a22` |

Couleurs RÉSERVÉES (jamais pour un décor, une poupée ou l'interface courante) :

- Récompense : `0xffb800` (or ; les pièces)
- Rare : `0x14c8b4` (turquoise ; encore inutilisé, réservé au traitement du rare à l'étape 3)
- Danger : `0x7b2fbf` (violet ; inutilisé, réservé au piège)

## Règle de rareté

La note d'une poupée se lit UNIQUEMENT aux pastilles ●○ (sur le ventre de la poupée, et dans l'étiquette de l'interface). Aucune couleur, matière, taille, lumière ni effet ne varie selon la note. Vérifié dans le code : `note` n'est lu côté rendu que pour choisir la géométrie des pastilles (`geometries.dots[note − 1]`, `src/render/board.ts`).

## Formes

- Arrondies : poupée en révolution (profil `DOLL_PROFILE`), socle en disque à bord arrondi (0,05), tapis en bloc droit.
- Pas de contour dessiné, pas de relief : le volume vient de la lumière et de l'ombre douce.
- Détail maximum : visage, foulard à pois, tablier, une fleur peinte en code (`paint.ts`). Une poupée = une peinture, la même pour toutes les notes.

## Lumière

Soleil chaud en haut à droite (intensité 2,6, ombre douce, flou 6) + hémisphère chaud (0,8). Pas d'environnement ni de mappage de tons. Ambiance : atelier, après-midi.

## Interdits

- Textures photo, dégradés réalistes, brillances vernies ou métalliques (hors pièces à peine métalliques).
- Toute variation visuelle selon la note.
- Les couleurs réservées sur un décor.
- Toute couleur en dur hors `src/data/`.

## Lisibilité

- Texte de l'interface en brun foncé sur panneau crème (contraste élevé), ≥ 12 px à 1280 × 800.
- L'information n'est jamais portée par la couleur seule : la note est en pastilles pleines/vides et en mots (« Belle »).
- Non vérifié : contraste chiffré (ratio WCAG) du texte et de la poupée sur le sol ; à mesurer quand la DA sera définitive.

## La Grande dans la scène (étape 5, contrôlé sur captures 1280 × 800, 2026-11-08)

- Même modèle, même peinture et même socle que les poupées : seule l'échelle change (× 1,6, `GRANDE_VISUAL.scale`). Socle de la Grande à 0,9 du socle de jeu, derrière-droite (`pedestal` dans `src/data/graphics.ts`) : tête et corps dégagés du panneau « Dedans » et de la carte d'étiquette ; seul le bord droit du socle touche le panneau quand il a 4 lignes.
- Tant qu'une Grande est en route (file, socle de jeu), son socle reste vide ; la suivante revient fermée en même temps que le trophée.
- Trophée : une paire de moitiés (0,65 × une poupée) posée derrière le socle de jeu, rangée vers la gauche (`trophy`), au-dessus des pastilles de la file.
- Captures : docs/gifs/etape-05-grande-*.png.
