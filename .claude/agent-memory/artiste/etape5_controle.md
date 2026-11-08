---
name: etape5-controle
description: Méthode de contrôle sur captures (étape 5, 2026-11-08) et zones d'écran occupées par l'UI
metadata:
  type: project
---

Méthode qui a marché : script `.cjs` dans le scratchpad, `playwright-core` du cache npx (`.../_npx/9833c18b2d85bc59/node_modules`), `chromium.launch({channel:'chrome',args:['--mute-audio'],headless:false})`, `npx vite --port 5199 --strictPort` en arrière-plan, `?debug&seed=N&style=5`. État posé par `window.__matriochka.game` (`money = new g.money.constructor(5000)`, `dollsPlaced`, `grande.bought`) ; touches par `KeyboardEvent` sur `window` (G, V, Space). Projection monde -> écran : `camera.position.clone().set(x,y,z).project(camera)` puis x*640+640, (1-y)*400.

Zones d'écran occupées à 1280×800 (UI au-dessus du canvas) : carte d'étiquette x 495-785 y 15-77 ; panneau Dedans x 885-1255 y 208-332 (jusqu'à 358 avec 4 lignes) ; boutique x 995-1265 y 395-772 ; boutons x 428-852 y 710+. Libres : haut-gauche, bas-centre.

Leçon : placer un objet 3D en testant sa boîte projetée contre ces zones avant de regarder la capture. Bug UI signalé (hors périmètre artiste) : la bulle « Dedans : … » (hud.css `.bubble`, left 50%+130px, top 46 %) recouvre la carte Objectif pendant `saleReveal`.
