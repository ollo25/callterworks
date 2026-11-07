# Clatterworks (nom provisoire)

Jeu incrémental 3D pour Steam : une machine de Rube Goldberg (concept v2, docs/concept.md). Des mécanismes posés sur une grille par plateau, dans une tour 3D à caméra libre, se déclenchent en chaîne jusqu'à une tâche absurde ; plus la machine est complexe, plus elle rapporte. Prestige = la Grande Démonstration. Le prototype v1 (billes) reste sur la branche main ; la v2 se développe sur la branche `rube-goldberg`.

Dev solo en vibe coding sur abonnement Pro : sois économe en tokens (lis seulement les fichiers utiles, réponses courtes).

## Documents de référence (à lire seulement si la tâche le demande)

- `docs/concept.md` : design complet (pièces, économie, ères)
- `docs/architecture.md` : découpage du code et règles techniques
- `docs/plan.md` : étapes en cours, chacune avec son critère de vérification
- `docs/progress.md` : ce qui est fait, ce qui reste
- `docs/decisions.md` : décisions prises
- `docs/environnement.md` : faits **vérifiés** sur le PC (outils, versions, réglages, pièges). À lire avant toute commande ou vérification d'environnement.

## Stack

TypeScript strict, Vite, Three.js (InstancedMesh), Rapier (seulement entonnoir à clous et Effondrement), break_eternity.js, UI en HTML/CSS par-dessus le canvas, Vitest. Plus tard : Electron + steamworks.js.

## Commandes

- `npm run dev` : lancer le jeu dans le navigateur
- `npm test` : tests Vitest
- `npm run sim` : simulateur sans affichage (minute de chaque palier)
- `npm run build` : build de production
- `npm run lint` : vérification du code
- `npm run format` : Prettier sur tout le projet

## Arborescence

- `src/core/` logique pure (state, tick, route, economy, prestige, offline, save, numbers)
- `src/data/` contenu et équilibrage, aucune logique
- `src/sim/` simulateur
- `src/render/` Three.js · `src/ui/` interface DOM · `src/audio/` · `src/input/` · `src/physics/` · `src/platform/`
- `tests/` tests de `core/`

## Règles d'or

1. `core/` n'importe JAMAIS `render/`, `ui/`, `audio/`, `physics/`. La logique tourne sans écran.
2. Aucune valeur d'équilibrage en dur dans la logique : tout vient de `src/data/`.
3. Argent et valeur des billes = Decimal (break_eternity), jamais `number`.
4. Les billes suivent des trajets calculés (pas de physique). Le revenu vient des formules de `core/economy.ts`, utilisées aussi par le simulateur et le hors ligne.
5. Logique à pas fixe 20 ticks/s ; le rendu interpole.
6. Toute nouvelle règle de `core/` a un test Vitest.
7. Performances : limite d'images, 10 i/s fenêtre inactive, aucun rendu fenêtre cachée. Billes affichées plafonnées par un budget.
8. Texte d'interface lisible à 1280×800 (≥ 12 px) ; toute commande passe par une action (souris, clavier, manette).
9. Sauvegarde versionnée avec migrations ; écriture sûre (fichier temporaire puis remplacement).
10. Visuels du jeu (DA, textures, objets, modèles) : l'IA est autorisée. Tout contenu IA visible par les joueurs est noté dans docs/ia-a-declarer.md (déclaration Steam obligatoire). Page Steam et marketing : décision reportée.
11. Tout import relatif finit par `.ts` (`'./numbers.ts'`) : Node exécute le simulateur sans résolution d'extension. Vérifié par `tests/imports.test.ts`.

## Règle absolue : aucune supposition technique

- Ne jamais présenter une supposition comme un fait sur le code, une bibliothèque, une API, un outil, une version, une commande ou le comportement du jeu.
- Avant d'affirmer : vérifier (lire le fichier, lancer la commande ou le test, consulter la documentation officielle).
- Si la vérification est impossible : écrire explicitement « Je ne sais pas » ou « Non vérifié : … », puis dire comment vérifier.
- Interdit sans vérification : « sans doute », « probablement », « normalement », « ça devrait marcher ».
- Ne jamais dire qu'une tâche marche ou qu'un test passe sans l'avoir lancé.
- Ce qui a déjà été vérifié est dans `docs/environnement.md` : ne pas redemander ni revérifier sans raison. Tout nouveau fait vérifié (version, installation, réglage, erreur résolue) y est ajouté immédiatement, avec la date et la façon dont il a été vérifié.

## Façon de travailler

- Une seule étape de `docs/plan.md` à la fois. Ne pas anticiper les étapes suivantes.
- Pour une tâche de plus de quelques fichiers : proposer d'abord un plan court, attendre validation.
- Après une étape : lancer `npm test` et `npm run lint`, résumer en 3 lignes ce qui a changé, mettre à jour `docs/progress.md`.
- Si `docs/architecture.md` n'est plus exact, le mettre à jour.
- Ne pas réécrire un fichier entier pour un petit changement. Ne pas ajouter de dépendance sans le dire.
- En cas de doute sur le design : demander plutôt que deviner.
- Commandes à lancer par l'utilisateur dans PowerShell : toujours dans un seul bloc de code ```powershell, prêtes à copier-coller telles quelles (une commande par ligne, aucun texte ni commentaire mélangé, pas de commande dans une phrase).

## Compactage

Lors d'un /compact, garder : l'étape en cours, les fichiers modifiés, les tests qui échouent, les décisions prises. Oublier l'exploration.

## Mode autonome (chef de projet + sous-agents)

L'utilisateur a déjà donné toute sa vision (docs/concept.md, docs/decisions.md). Quand il dit « continue » ou « étape N », tu prends son rôle de directeur : tu enchaînes les étapes de docs/plan.md sans attendre de validation.

Pour chaque étape :

1. Lis l'étape dans docs/plan.md et docs/progress.md. Rédige une consigne précise (objectif, fichiers, critères de vérification).
2. Délègue au sous-agent `developpeur`, puis `relecteur`, puis `testeur` ; pour le rythme, `equilibreur`. En cas de problème, renvoie au `developpeur` avec le rapport (3 allers-retours au maximum).
3. Décisions de design et de goût (vitesse, son, couleurs, choix entre options) : tranche toi-même, d'après les 4 piliers du concept, les mesures du `testeur` et les plaintes listées dans docs/concept.md. Écris chaque décision en haut de docs/decisions.md, préfixée « [agent] » avec sa raison, pour que l'utilisateur puisse les relire et les annuler.
4. Quand tout est OK : mets à jour docs/progress.md, fais le commit Git, puis passe à l'étape suivante. Garde ton propre contexte léger : ne lis que les résumés des sous-agents.

Arrête-toi et préviens l'utilisateur (résumé de 10 lignes maximum) seulement dans ces cas :

- une tâche que seul un humain peut faire : test par de vrais joueurs (étape 14), compte Steam, paiement, statut légal, publication sur les réseaux ;
- la fin d'une phase de docs/feuille-de-route (ex. fin du prototype), pour qu'il juge le résultat ;
- une action irréversible : push, suppression de fichiers ou d'historique, achat, dépendance payante ;
- un blocage après 3 essais ;
- un changement des fondations du jeu (concept v2) : réaction qui se propage de mécanisme en mécanisme, construction par grille et par plateau, tour 3D à caméra libre, économie déterministe et calculée exactement, les 4 piliers, la Grande Démonstration comme prestige.

Tout le reste, tu le tranches seul, même si cela modifie un chiffre du concept (valeurs, coûts, cibles de rythme) ou une décision existante : choisis l'option qui sert le mieux les 4 piliers, en préférant une option **mesurée** (simulateur, testeur) à une estimation. Mets à jour docs/concept.md et note « [agent] » dans docs/decisions.md avec l'ancienne valeur, la nouvelle et la raison. Ne pose pas de question à l'utilisateur pour ces choix.

## Arrêt selon le quota (obligatoire en mode autonome)

La barre d'état écrit l'utilisation du quota dans `.claude/usage.json` (`fiveHourPercent`, `sevenDayPercent`, `updatedAt`).

- Lis ce fichier avant de commencer une étape, et après chaque retour d'un sous-agent.
- Arrêt pendant une étape (règle de l'utilisateur) : si `fiveHourPercent` ≥ 90 ou `sevenDayPercent` ≥ 95, termine seulement la tâche en cours sans en lancer d'autre, laisse le code dans un état qui compile, écris « Reprendre ici » dans le journal de l'étape et dans docs/progress.md, et ne commite que si les tests passent.
- Avant de **commencer** une nouvelle étape : commence-la si `fiveHourPercent` < 90 et `sevenDayPercent` < 95 (aucune projection de coût) ; la règle d'arrêt ci-dessus protège l'étape en cours.
- Ne fixe jamais de seuil inventé : seuls comptent les limites de l'utilisateur (90 % sur 5 h, 95 % sur 7 j).
- Dans ces cas, arrête-toi avec un message de 3 lignes : où tu t'es arrêté, le pourcentage lu, l'heure de remise à zéro (`fiveHourResetsAt`, en heure de Paris).
- Fichier absent ou `updatedAt` vieux de plus de 15 minutes : dis-le une fois à l'utilisateur, puis continue prudemment (une seule étape à la fois).

## Journal des étapes (obligatoire)

Pour chaque étape (ou sous-étape comme 8b), tiens un fichier `docs/journal/etape-NN.md` (ex. `etape-12.md`, `etape-09b.md`), écrit au fil de l'étape et complété avant le commit. Faits uniquement, phrases courtes :

- **Dates** de début et de fin, quota (5 h et 7 j) au début et à la fin, lu dans `.claude/usage.json`.
- **Objectif** : la consigne donnée au `developpeur`, résumée.
- **Décisions** : chaque choix fait, avec sa raison (les décisions [agent] sont aussi copiées dans docs/decisions.md).
- **Problèmes rencontrés** : erreur, cause trouvée, correction ; les rapports du `relecteur` et du `testeur` qui ont échoué.
- **Résultats mesurés** : nombre de tests, chiffres du testeur (images/s, tailles de texte, volume…), sortie du simulateur si utilisé.
- **Fichiers modifiés** et **hash du commit**.
- En cas d'arrêt (quota, blocage) : section « Reprendre ici » avec l'état exact et la prochaine action.
  Ne mets jamais dans le journal de suppositions présentées comme des faits.

## Commandes refusées : ne jamais contourner
Si une commande est refusée (permissions de `.claude/settings.json`, ou refus de la session), ne la contourne **jamais** par un autre moyen : autre commande, script Node ou Python, autre outil. Un refus est une limite voulue par l'utilisateur. Arrête cette action, note-la dans le journal de l'étape (« Refusé : … ; contournement non tenté »), et continue sans elle. Une suppression de fichier ou l'arrêt d'un processus que tu ne peux pas faire, signale-le à l'utilisateur à la fin de l'étape.

## Ne pas faire tester l'utilisateur à ta place

- Tout ce qui se mesure, mesure-le (sous-agent `testeur`) : volume (normaliser les sons), vitesses (échelle physique : une case ≈ 5 cm), performances, lisibilité.
- Ne lui demande jamais d'aller chercher des ressources (sons, modèles, textures) : synthétise-les en code ou utilise une source libre précise (licence CC0 vérifiée).
