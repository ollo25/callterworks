---
name: projet-styles
description: Architecture et leçons de la proposition de 4 styles (étape 2, 2026-11-07)
metadata:
  type: project
---

Styles d'essai = `src/data/styles/*.ts` (StyleSpec), choisis par `?style=N`; matériaux dans `src/render/styleKit.ts`, textures peintes en code dans `src/render/paint.ts`. Le gris reste le défaut.

Leçons (une ligne chacune) :
- UV du lathe : garder u natif (couture sur la face avant, motifs dessinés en triple décalage), remplacer v par la hauteur ; atan2 casse au dos.
- Contour coque inversée : décalage par shader sur la poupée, boîte agrandie pour le décor ; garder le dessus au ras sinon arc sombre autour de la base.
- Matières physiques + environnement lavent le sol en gris : sol en `standard` mat, environnement ≤ 0.45.
- Texte accentué : jamais via une sortie Node redirigée (cp1252) ; écrire les noms dans le script Pillow ; Python = `py`.
- Capture reproductible : `?debug&seed=8` (couche 1, note 3), attendre phase `choice` + 5 s ; Playwright `page.screenshot({path:'docs/gifs/..'})`.
- Étape 2 close (2026-11-07) : défaut = `provisoire.ts` (BOIS + sol uni, `?style=5`) ; gris reste `?style=0`. Mesure repos choice/seed 8 : gris 23 appels, bois 23, papier 33, laque 23, argile 31. La note ne pilote que la géométrie des pastilles. Erreur : `python3` introuvable sous Bash, utiliser `node -e` pour éditer.
