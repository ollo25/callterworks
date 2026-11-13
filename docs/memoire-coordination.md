# Mémoire de coordination (conversation claude.ai ↔ projet)

Fichier de passation : ce que la conversation de coordination sait et que les autres docs ne disent pas.
À lire au début d'une nouvelle conversation de coordination. Mis à jour le 2026-11-08.

## 1. Profil et préférences de Léo
- Dev solo français, à temps plein. Objectif premier : **gagner de l'argent**. 2 000 € net = déjà un succès, mais toujours viser la meilleure qualité.
- Abonnement Claude Pro : tokens limités, mais il accepte d'utiliser tout le quota de la semaine. Réponses courtes, concrètes, en français.
- **Aucune** compétence en 3D, dessin, design ou son : il choisit et juge, les agents fabriquent.
- Veut intervenir le moins possible : agent principal autonome + sous-agents experts (pas des agents « vides »). Avis humain à la fin de chaque phase (porte plaisir) et pour les choix de goût.
- Veut la vérité, pas l'approbation, sans contradiction systématique. Dit souvent « contredis-moi si j'ai tort ».
- Goûts exprimés : jeux courts « brainrot » à une action satisfaisante (liste : Moon Sweepers, Bills Must Be Paid, Scritchy Scratchy, Keep on Mining, Leaf it Alone, Project P.I.T.T., Slot Grind…) ; attiré par le suspense du hasard (« le côté casino attire les yeux ») ; peur du jeu « vide » et « plat » ; a trouvé Clatterworks « rectiligne ».
- Sons : trouve les sons synthétisés en code mauvais ; préfère de vrais sons (packs gratuits). Sensible aux sons stridents. Ne veut pas entendre les tests des agents (navigateur muet).
- DA : la fera plus tard avec des références Gemini ; en attendant, style provisoire et rareté par des points.
- Ne veut pas chercher lui-même des ressources ; ne veut pas tester à la place de l'agent ce qui se mesure.

## 2. Règles absolues
- **Jamais de supposition technique présentée comme un fait.** Vérifier (fichier, commande, doc officielle) ou écrire « Je ne sais pas » / « Non vérifié : … ». Interdit sans vérification : « sans doute », « probablement », « normalement », « ça devrait marcher ». Vaut aussi pour les quotas et l'interface de Claude (Léo a déjà corrigé : « N'INVENTE RIEN »).
- L'agent ne fait jamais `git push` (Léo pousse lui-même). Refusés aussi : `git reset --hard`, `git clean`, `rm -rf`.
- Ne jamais contourner une commande refusée (le développeur l'avait fait deux fois : serveur local, rm -rf).
- Ne jamais faire `git add .` depuis C:\Users\User : le dossier personnel est un dépôt git avec un remote et contient .ssh.
- 2026-11-06 : visuels du jeu par IA autorisés (décision de Léo) ; tout contenu IA visible noté dans docs/ia-a-declarer.md pour la déclaration Steam. Page Steam / marketing : décision reportée.
- Ne pas transmettre l'e-mail de Léo à un service.

## 3. Installation en place (2026-11-08)
- Dossier : C:\Users\User\Documents\**matriochka** (renommé depuis clatterworks le 2026-11-07 ; connecté dans l'appli ; device_bash : $HOME/mnt/matriochka).
- Même dépôt GitHub (https://github.com/ollo25/callterworks.git). Branches : `matriochka` (travail), `rube-goldberg` (Clatterworks en pause), `main` (v1 billes). Léo pousse lui-même.
- Équipe : 9 agents dans .claude/agents (concepteur et joueur-critique en opus, relecteur en haiku, autres en sonnet ; mémoire de projet, MEMORY.md < 40 lignes) et 7 skills métier dans .claude/skills. Circuit d'étape et règles : CLAUDE.md.
- Navigateur de test muet : .mcp.json (Playwright 0.0.84) + .claude/playwright-muet.json (--mute-audio) ; mesures de son uniquement hors ligne.
- Sons : packs Kenney CC0 (Casino Audio, Impact Sounds, Interface Sounds), licences dans docs/licences.md ; page d'écoute tests/audio/ecoute.html.
- Statusline : .claude/statusline.mjs écrit .claude/usage.json. Arrêt de l'agent : 5 h ≥ 90 % ou 7 j ≥ 95 %, sans projection.
- Pièges vus : les commandes de suppression et d'arrêt de processus de Claude Code sont refusées ; des dossiers (.sbx) et processus node créés par Claude Code peuvent refuser l'accès à Léo (« Accès refusé ») ; la VM de l'appli peut supprimer avec la permission de suppression ; un redémarrage du PC libère les ports.
- Faits vérifiés sur le PC : docs/environnement.md.

## 4. Leçons de fonctionnement
- Ne pas faire durer une conversation de coordination (celle du 2026-11-04 au 08 est devenue très longue) : ouvrir une conversation neuve qui lit ce fichier.
- Dans Claude Code : `/clear` à chaque arrêt (quota, choix humain, fin d'étape) ; tout l'état est dans docs/progress.md et le « Reprendre ici » du journal.
- Le circuit avec joueur-critique marche : il a trouvé de vrais problèmes (boutons bloqués, poupée du cœur trop petite, trésor mal réparti, marteler Espace rapportait plus que choisir).

## 5. État du projet (2026-11-08)
- Concept : **Matriochka**. Une poupée arrive, on choisit vendre (valeur connue) ou ouvrir (dedans mieux, ou rien) ; 5 couches, trésor au cœur, loupe, peinture dorée, commandes, piège, la Grande. docs/concept.md.
- Prototype (étapes 0 à 5) fait, commit e836146, 345 tests. Bien choisir rapporte 4,07× plus que marteler sur 15 min. Restent en échec au simulateur : P5 (lire la couche, 0,933 pour 1,05) et P6 (commandes dorées +0,3 % pour +2 %). Reportés : Tapis rapide inutile au lecteur, la Grande trop petite à l'écran, carte « arrive bientôt » sans condition, GIF vertical.
- **En cours : porte plaisir.** Léo joue 15 min et répond dans Claude Code aux 5 questions (envie de continuer, note /10, GIF etape-05-tiktok.gif, arrivée trop lente ou plate, la couche a-t-elle changé tes décisions + minute d'ouverture de la Grande). Le critique prédit 6/10 et « non » au GIF.
- Règle : oui aux questions 1 et 3 → on s'engage (phase suivante à écrire) ; non → idée n°2, une seule fois (règle anti-boucle).
- Idée de Léo à construire après la porte plaisir : une table agrandissable à côté de l'arrivée, avec une petite machine à optimiser (ouvreurs, trieurs, tapis), façon mini-Satisfactory, au service de l'ouverture. Risque noté : ressembler à Clatterworks.
- **Quota : 90 % sur 7 j au 2026-11-08 ; remise à zéro mercredi 11 novembre à 9 h.** Ne pas lancer de nouvelle phase avant.

## 6. Tâches humaines de Léo (en attente)
1. Porte plaisir (ci-dessus).
2. Plus tard : références Gemini pour la DA ; test par 3 personnes ; poster les GIF (r/incremental_games, TikTok, X).

## 7. Questions ouvertes
- L'ouverture de poupée attire-t-elle l'œil autant que le grattage de Scritchy Scratchy ? (réponse : porte plaisir et réactions aux GIF)
- Générateur d'images IA à brancher pour l'artiste (aucun relié aux agents pour l'instant).
- Nom définitif et vérification sur Steam ; compte Steamworks ; statut légal.
- Textes d'interface écrits par l'agent : à déclarer à Steam (docs/ia-a-declarer.md).
- Roblox envisagé puis écarté pour l'instant (médiane ~1 500 $/an chez les créateurs qui encaissent, jeu à faire vivre en continu, tout à refaire en Luau).

## 8. Marché et Steam (repères)
- Méthode Boxleiter : ventes ≈ avis × ~30. Net ≈ 55 % du brut, ~2,20 € par copie à 4,99 €. Conversion wishlists : ~22 % la 1re semaine, ~27 % le 1er mois. Médiane Steam : < 1 000 copies. Chinois simplifié = 1re langue de Steam.
- Steam Direct 100 $ (remboursés après 1 000 $ de revenus) ; ≥ 30 jours entre paiement et sortie ; page « bientôt disponible » publique ≥ 2 semaines ; revue 1–5 jours. Remboursement joueur : < 2 h de jeu et < 14 jours.
- Déclaration IA (janv. 2026) : pas pour l'aide au code ; obligatoire pour du contenu IA visible des joueurs.
- Next Fest février 2027 : 22 fév – 1er mars, inscription avant le 10 janv. 2027, sortie après le 1er mars. Next Fest juin 2027 : 14–21 juin, inscription avant le 25 avr. 2027. Viser ≥ 2 000 wishlists, démo publiée bien avant.
- 7 moteurs de satisfaction (recherche) : nombres qui explosent, synergies/combos, puissance visible, systèmes qui se déplient, automatisation, compagnon ambiant, collection.
- Artefacts (époque billes) : étude de marché https://claude.ai/artifact/AMNEsszXqFzJbaRPhPxwc3 · concept v1 https://claude.ai/artifact/NYq43VBJCYNEWzLGa4sWav
