# Journal des décisions

La plus récente en haut.

| Date | Décision | Raison |
| ---- | -------- | ------ |
| 2026-11-07 | [agent] Étape 1, révision 1 : equilibreur non lancé, les 7 critères de la fiche passent au simulateur avec les valeurs du concepteur | Les marges les plus faibles (belles 0,88 pour 0,90 ; 3 cas serrés pour 3) restent à surveiller à l'étape 4, qui rééquilibre de toute façon |
| 2026-11-07 | [agent] concepteur, fiche boucle-de-base, Révision 1 : couches 6 → 5 ; croissance 1,5 → 1,6 ; notes 0,5–1,5 uniformes → 0,4/0,7/1/1,3/2 pondérées 20/20/25/25/10 % ; nouveau trésor du cœur (10 %, 5–9 × base(5)) ; tapis 4,5 s gardé ; critère profondeur 5 % → c4 ≥ 15 %, cœur ≥ 5 %, ≥ 25 trésors ; ouvrir ≥ 0,7 → ≥ 1,2 × vendre ; nouveaux critères 6 (belles ≤ 0,90) et 7 (attente ≤ 5 %) | 3 problèmes du joueur-critique (attente morte, choix réflexe, profondeur punie) ; avec 6 couches, cœur et trésor quasi invisibles (calcul à la main) ; tapis à 3 s rendrait la vente rapide plus rentable par minute |
| 2026-11-07 | [agent] Étape 1 : pas de sensation / artiste / son (formes grises) ; equilibreur non lancé car les 5 conditions passent | Plan : style à l'étape 2, sensation à l'étape 3 ; critère vérifié au simulateur |
| 2026-11-07 | [agent] Étape 1 : `toNumber()` permis pour les statistiques du simulateur et le nombre d'objets 3D affichés ; interdit pour l'argent dans core/ | Règle 3 : l'argent du jeu reste en Decimal ; les mesures et les comptes d'objets ne sont pas de l'argent |
| 2026-11-07 | [agent] Étape 1 : import de fichiers .css hors règle 11 | La règle vise les modules TS que Node exécute |
| 2026-11-07 | [agent] Étape 0 : `.prettierignore` = `**/*.md` (Prettier sur le code seulement) | Les docs en prose et CLAUDE.md n'ont jamais été formatés ; les reformater n'apporte rien |
| 2026-11-07 | [agent] Étape 0 : exceptions du critère `git grep "bille\|rube\|clatter"` étendues à CLAUDE.md, decisions.md, plan.md, journal/etape-00.md | Ces fichiers citent l'ancien projet à titre historique |
| 2026-11-07 | [agent] Étape 0 : `src/platform/pacing.ts` gardé | Il applique la règle d'or 7 dès la page vide |
| 2026-11-07 | [agent] Étape 0 : docs propres à Clatterworks (journaux, captures, GIF marketing, concept v1, retours, test joueurs) retirés par `git rm` | Ils restent dans la branche `rube-goldberg` |
| 2026-11-07 | [agent] Kit `.claude/` vérifié contre la doc officielle avant l'étape 0 ; aucun champ à changer | Voir docs/environnement.md, « Kit d'agents et de skills » |
| 2026-11-07 | [agent] `Math.random` de `src/audio/synth.ts` (décalage de lecture du souffle) laissé ; à encadrer à l'étape 3 | Pas une règle de jeu ; les sons arrivent à l'étape 3 |
| 2026-11-07 | Nouveau projet Matriochka (poupées russes, vendre ou ouvrir) ; Clatterworks en pause | Clatterworks jugé « rectiligne » ; formule des incrémentaux courts à succès ; test des 10 améliorations réussi ; aucun concurrent connu trouvé |
| 2026-11-07 | Équipe de 9 agents spécialisés avec skills préchargés et mémoire de projet ; porte plaisir à chaque fin de phase ; règle anti-boucle | Leçon de Clatterworks : les vérifications techniques passaient sans détecter le manque de plaisir |
| 2026-11-06 | Visuels et sons par IA autorisés, notés dans docs/ia-a-declarer.md | Décision de l'utilisateur ; déclaration Steam obligatoire |
