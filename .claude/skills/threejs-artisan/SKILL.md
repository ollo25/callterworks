---
name: threejs-artisan
description: Pratiques Three.js pour un jeu 3D simple, joli et léger (rendu stylisé, éclairage, effets, performances, nettoyage mémoire). À charger pour écrire ou relire du code de src/render/.
user-invocable: false
---

# Three.js pour un jeu stylisé et léger

**Avant d'utiliser une API : vérifier qu'elle existe dans la version installée** (`node_modules/three/package.json`, puis le fichier source ou la doc de cette version). Ne jamais écrire une API de mémoire.

## Rendu stylisé (simple et joli)
- Matériaux unis ou à dégradé (MeshToonMaterial avec gradientMap, ou MeshStandardMaterial peu brillant). Pas de textures détaillées par défaut.
- Contours : méthode « coque inversée » (mesh agrandi, face arrière, noir) ou passe de post-traitement, selon le budget mesuré.
- Lumière : 1 lumière principale avec ombre douce + 1 lumière d'ambiance ou hémisphérique. Ombres uniquement sur ce qui compte.
- Gestion des couleurs : sortie en sRGB, palette définie dans src/data/palette.ts (fiche de style), jamais de couleur en dur ailleurs.
- Post-traitement léger si le budget le permet : bloom discret sur les éléments rares, vignette.

## Performances (règles mesurées par le testeur)
- Objets répétés : InstancedMesh. Géométries fusionnées pour le décor statique.
- Budget d'appels de rendu fixé dans docs/architecture.md ; lu avec `renderer.info.render.calls` en mode ?debug.
- Limite d'images, 10 i/s fenêtre inactive, aucun rendu fenêtre cachée.
- Particules : un seul système instancié, pool d'objets réutilisés, aucune création dans la boucle de rendu.

## Mémoire
- Tout ce qui est créé est libéré : `geometry.dispose()`, `material.dispose()`, `texture.dispose()` au retrait.
- Vérifier avec `renderer.info.memory` avant/après un cycle (le testeur le mesure).

## Modèles importés (y compris générés par IA)
- Format glTF/GLB, échelle et origine normalisées à l'import, nombre de triangles noté.
- Nettoyage et compression vérifiés (outil choisi et vérifié dans sa doc avant usage).
- Chaque fichier IA est ajouté à docs/ia-a-declarer.md.

## Séparation
- src/render/ lit l'état, ne le modifie jamais. Le rendu interpole entre deux ticks logiques.
- Animations de sensation : paramètres dans src/data/feel.ts.
