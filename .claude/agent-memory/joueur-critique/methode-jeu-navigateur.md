---
name: methode-jeu-navigateur
description: Methodes et erreurs de joueur-critique pour jouer Matriochka au navigateur automatise et mesurer
metadata:
  type: feedback
---
- Navigateur : script Node playwright-core (cache npx 9833c18b2d85bc59) chromium.launch channel chrome args --mute-audio ; lire chrome://version avant le jeu. Jamais les MCP des plugins.
- Marche (etape 5) : boucle Node toutes les 100 ms, page.evaluate lit game + import("/src/core/game.ts") (visibleShop, canAfford, canPeek, matchingOrder), touches par page.keyboard.press (vraies). Captures a chaque achat +1 s, chaque minute, premiers piege/commande/peinture, avec body.innerText.
- Marche : politique joueur qui decouvre (reaction 0,9-2,2 s, loupe, achat 3-8 s apres) + marteleur (Espace 150 ms) en parallele, 2 navigateurs. Comparer gains par minute et part du socle vide.
- Marche : mesurer .float (taille, opacite, duree) par getComputedStyle pour la graduation des nombres.
- Erreur : detecter TRESOR via innerText donne un faux instant. Correction : lire game.phase.slot.doll.content.
- Erreur : heredoc Bash long (script de 100 lignes) echoue (unexpected EOF). Correction : ecrire par morceaux de 25 lignes avec cat >>, puis node --check.
- Erreur : cues et events gardent 200 entrees seulement ; pour 15 min, deduire pieges des baisses d argent hors achat.
**Why:** quota et regle navigateur muet de l utilisateur (2026-11-07).
**How to apply:** reprendre ces scripts a chaque passe ; voir [[historique-critiques]].
- 2026-11-08 passe 2 : script %TEMP%/crit05b/play.mjs (lecteur posé, boucle Node 100 ms, DUR en variable d env) ; essai de 25 s avant les 15 min.
- Erreur : rm dans un dossier apres cd refuse (garde-fou). Correction : nouveau sous-dossier, jamais de rm. Port 5199 deja pris : port libre a soi (5231), taskkill de son PID seulement.
- Erreur : sleep long bloque ; attendre par Bash run_in_background + until grep DONE.
