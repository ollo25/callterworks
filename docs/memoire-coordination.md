# Mémoire de coordination (conversation claude.ai ↔ projet)

Fichier de passation : ce que la conversation de coordination sait et que les autres docs ne disent pas.
À lire au début d'une nouvelle conversation de coordination. Mis à jour le 2026-11-04.

## 1. Profil et préférences de Léo
- Dev solo français, à temps plein. Objectif premier : **gagner de l'argent**. 2 000 € net = déjà un succès, mais toujours viser la meilleure qualité.
- Abonnement Claude Pro : tokens limités. Réponses courtes, concrètes, en français.
- Compétences : code et pilotage d'agents (vibe coding). **Aucune** compétence en 3D, design ou son.
- Veut intervenir le moins possible : un agent principal autonome dirige des sous-agents ; Léo donne son avis **à la fin de chaque phase** seulement.
- Veut un journal de chaque étape (docs/journal/) et des explications de A à Z quand il faut installer quelque chose.
- Veut une vraie machine de Rube Goldberg (pas un jeu de billes), des choix non linéaires (« choisir les bons trucs, les bonnes améliorations »), des objets reconnaissables, la caméra 3D libre (« l'idée de se déplacer en 3D comme ça c tlmt bien »). Tutoriel à la fin.
- Ne veut pas chercher lui-même des banques de sons ou des ressources ; ne veut pas tester à la place de l'agent ce qui se mesure.

## 2. Règles absolues
- **Jamais de supposition technique présentée comme un fait.** Vérifier (fichier, commande, doc officielle) ou écrire « Je ne sais pas » / « Non vérifié : … ». Interdit sans vérification : « sans doute », « probablement », « normalement », « ça devrait marcher ». Vaut aussi pour les quotas et l'interface de Claude (Léo a déjà corrigé : « N'INVENTE RIEN »).
- L'agent ne fait jamais `git push` (Léo pousse lui-même). Refusés aussi : `git reset --hard`, `git clean`, `rm -rf`.
- Ne jamais contourner une commande refusée (le développeur l'avait fait deux fois : serveur local, rm -rf).
- Ne jamais faire `git add .` depuis C:\Users\User : le dossier personnel est un dépôt git avec un remote et contient .ssh.
- 2026-11-06 : visuels du jeu par IA autorisés (décision de Léo) ; tout contenu IA visible noté dans docs/ia-a-declarer.md pour la déclaration Steam. Page Steam / marketing : décision reportée.
- Ne pas transmettre l'e-mail de Léo à un service.

## 3. Installation en place
- Dossier : C:\Users\User\Documents\clatterworks (connecté via l'appli bureau ; device_bash le monte en $HOME/mnt/clatterworks).
- GitHub : https://github.com/ollo25/callterworks.git (branches main et rube-goldberg poussées). Branche de travail : rube-goldberg.
- Projet claude.ai « Jeu incremental » : contient 02-marche.md. Instructions du projet à remplacer par la version v2 (section 9).
- Sous-agents : .claude/agents/ = developpeur, relecteur (haiku, lecture seule), testeur, equilibreur.
- .claude/settings.json : defaultMode acceptEdits ; autorisés npm test/run/ci, npx prettier/vitest/tsc, node, git status/diff/log/add/commit ; refusés git push, reset --hard, clean, rm -rf.
- Statusline : .claude/statusline.mjs → affiche « quota 5 h : x % · 7 j : y % » et écrit .claude/usage.json (ignoré par git, comme settings.local.json).
- Arrêt automatique de l'agent : 5 h ≥ 90 % ou 7 j ≥ 95 %, à la fin de l'étape (pas de projection, commit dcd1681).
- Consommation observée : quota hebdo passé de 60 % à 84 % pour les étapes 0–11 + la conversation de coordination.
- Réglages claude.ai : recherche dans les conversations activée (utilisée seulement sur demande) ; génération de mémoire désactivée ; crédits d'usage activés, plafond 30 €, solde 0 €. Claude est en français.
- Plugin parallax-threejs installé : coûte du contexte MCP ; peut être désactivé jusqu'à la phase 3. Obsidian possible comme simple lecteur des docs (non installé).
- Faits d'environnement vérifiés : docs/environnement.md (versions, ExecutionPolicy RemoteSigned, npm sous Windows et pas dans la VM Linux, imports en .ts obligatoires, `$env:` en PowerShell).

## 4. Leçon de fonctionnement
- Ne plus faire durer une conversation de coordination : poser les questions dans la session d'étape de Claude Code, ou ouvrir une conversation neuve qui lit ce fichier.

## 5. État du projet (2026-11-04)
- Concept v2 (Rube Goldberg) : docs/concept.md. v1 billes archivé : docs/concept-v1-billes.md.
- Phase 2 terminée côté agent (étapes 20–25, dont 23b DA provisoire « jouets en bois peints »). Dernier commit : 0c75f2d.
- **Non commité** (modifs du 31 oct) : CLAUDE.md, .claude/agents/developpeur.md, equilibreur.md, testeur.md, docs/decisions.md, docs/plan.md (règle anti-contournement, textes d'interface, DA). À commiter au début de la prochaine session.
- Simulateur v2 : robot stratège = 2,79× le robot naïf à 15 min.
- GIF prêts : docs/marketing/ (couleurs un peu délavées, limite des 256 couleurs du GIF).

## 5b. Nouveau projet (2026-11-07)
- Clatterworks en pause (jugé « rectiligne » par Léo). Nouveau concept : **Matriochka** (poupées russes, vendre ou ouvrir), choisi après recherche des incrémentaux à succès de 2026 et test des 10 améliorations.
- Décision : même dépôt, nouvelle branche `matriochka` (Clatterworks reste sur `rube-goldberg`), dossier renommé C:\Users\User\Documents\matriochka après l'installation (à reconnecter dans l'appli).
- Kit prêt dans clatterworks/kit-matriochka/ : CLAUDE.md, 9 agents (.claude/agents), 7 skills métier (.claude/skills), docs (concept, plan du prototype, décisions). Installation : kit-matriochka/LISEZMOI-INSTALLATION.md.
- Méthode : porte plaisir à chaque fin de phase (Léo joue 15 min, critère oui/non écrit d'avance), GIF de preuve, règle anti-boucle (pas de pivot sans test raté), rétro de méthode (docs/retro.md).
- Champs de sous-agents vérifiés dans la doc officielle (code.claude.com/docs/en/sub-agents) : skills, memory, effort, model, disallowedTools. Non vérifié : disponibilité d'Opus pour les sous-agents avec l'abonnement Pro (agents concepteur et joueur-critique ; sinon mettre sonnet).

## 6. Tâches humaines de Léo (en attente)
1. Jouer et donner son avis sur la phase 2 (écouter aussi les sons).
2. Test à 3 personnes selon docs/test-joueurs.md (reconnaissance des objets sans étiquette, note de plaisir).
3. Poster les GIF (r/incremental_games, TikTok, X) et noter les réactions.
4. Décider : continuer, ajuster ou changer.

## 7. Questions ouvertes (plus tard)
- La boucle centrale est-elle amusante ? (seuls des tests humains le diront)
- Phase 3 : DA définitive (références Gemini internes, vraies surfaces au lieu des carrés, recette low poly, packs Kenney / Quaternius / Poly Pizza avec licences vérifiées).
- Textes d'interface écrits par l'agent : réécrire à la main ou déclarer à Steam, avant la sortie.
- Zone grise Steam : modèles et sons faits en code par IA → vérifier la doc Steam avant la sortie.
- Capsule Steam : par un illustrateur.
- Compte Steamworks, statut légal, vérification du nom (un jeu « Clatter », Facepunch 2018, existe).

## 8. Marché et Steam (repères)
- Méthode Boxleiter : ventes ≈ avis × ~30. Net ≈ 55 % du brut, ~2,20 € par copie à 4,99 €. Conversion wishlists : ~22 % la 1re semaine, ~27 % le 1er mois. Médiane Steam : < 1 000 copies. Chinois simplifié = 1re langue de Steam.
- Steam Direct 100 $ (remboursés après 1 000 $ de revenus) ; ≥ 30 jours entre paiement et sortie ; page « bientôt disponible » publique ≥ 2 semaines ; revue 1–5 jours. Remboursement joueur : < 2 h de jeu et < 14 jours.
- Déclaration IA (janv. 2026) : pas pour l'aide au code ; obligatoire pour du contenu IA visible des joueurs.
- Next Fest février 2027 : 22 fév – 1er mars, inscription avant le 10 janv. 2027, sortie après le 1er mars. Next Fest juin 2027 : 14–21 juin, inscription avant le 25 avr. 2027. Viser ≥ 2 000 wishlists, démo publiée bien avant.
- 7 moteurs de satisfaction (recherche) : nombres qui explosent, synergies/combos, puissance visible, systèmes qui se déplient, automatisation, compagnon ambiant, collection.
- Artefacts (époque billes) : étude de marché https://claude.ai/artifact/AMNEsszXqFzJbaRPhPxwc3 · concept v1 https://claude.ai/artifact/NYq43VBJCYNEWzLGa4sWav
