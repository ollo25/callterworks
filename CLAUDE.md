# Matriochka (nom provisoire)

Jeu incrémental court et actif en 3D pour Steam : on reçoit des poupées russes, on choisit de **vendre** ou d'**ouvrir** ; dedans, mieux ou rien. Concept : docs/concept.md. Projet précédent (en pause) : Clatterworks, dans le même dépôt sur la branche `rube-goldberg` (v1 sur `main`). Ne pas lire ces branches sans raison.

Dev solo, aucune compétence en art : l'humain choisit et juge, les agents fabriquent. Tous les tokens de la semaine peuvent servir, dans la limite des règles de quota ci-dessous.

## Documents de référence (à lire seulement si la tâche le demande)

- `docs/concept.md` : design, fondations, références, cibles de rythme
- `docs/plan.md` : étapes, chacune avec son critère de vérification
- `docs/progress.md` · `docs/decisions.md` · `docs/architecture.md`
- `docs/style.md` : fiche de style (source de vérité visuelle)
- `docs/mecaniques/` : une fiche par mécanique (écrite par le concepteur)
- `docs/retours/` : retours humains bruts, datés
- `docs/environnement.md` : faits **vérifiés** sur le PC. À lire avant toute commande.
- `docs/ia-a-declarer.md` · `docs/licences.md`

## Langue

Toujours écrire à l'utilisateur en français (messages, résumés, questions), sous-agents compris. Ne pas faire de pause pour annoncer ce qu'on est en train de faire : continuer le travail.

## Stack

TypeScript strict, Vite, Three.js (InstancedMesh), break_eternity.js, UI HTML/CSS par-dessus le canvas, Vitest. Plus tard : Electron + steamworks.js, démo web (itch.io / CrazyGames).

## Commandes

- `npm run dev` · `npm test` · `npm run sim` (simulateur sans affichage) · `npm run build` · `npm run lint` · `npm run format`

## Arborescence

- `src/core/` logique pure · `src/data/` contenu et réglages (balance, palette, feel, sons), aucune logique · `src/sim/` simulateur
- `src/render/` Three.js · `src/ui/` · `src/audio/` · `src/input/` · `src/platform/` · `tests/`

## Règles d'or

1. `core/` n'importe JAMAIS `render/`, `ui/`, `audio/`, `platform/`. La logique tourne sans écran.
2. Aucune valeur d'équilibrage, couleur ou paramètre de sensation en dur : tout vient de `src/data/`.
3. Argent et valeurs = Decimal (break_eternity), jamais `number`.
4. Hasard déterministe et testable (générateur à graine), utilisé aussi par le simulateur.
5. Logique à pas fixe 20 ticks/s ; le rendu interpole.
6. Toute nouvelle règle de `core/` a un test Vitest.
7. Performances : limite d'images, 10 i/s fenêtre inactive, aucun rendu fenêtre cachée.
8. Texte lisible à 1280×800 (≥ 12 px) ; toute commande passe par une action (souris, clavier, manette) ; info jamais portée par la couleur seule.
9. Sauvegarde versionnée avec migrations ; écriture sûre.
10. Visuels et sons par IA autorisés ; chacun est noté dans docs/ia-a-declarer.md. Assets externes : licence vérifiée, notée dans docs/licences.md.
11. Tout import relatif finit par `.ts`.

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
- Hors mode autonome, en cas de doute sur le design : demander plutôt que deviner.
- Commandes à lancer par l'utilisateur dans PowerShell : toujours dans un seul bloc de code ```powershell, prêtes à copier-coller telles quelles (une commande par ligne, aucun texte ni commentaire mélangé, pas de commande dans une phrase).

## Compactage

Lors d'un /compact, garder : l'étape en cours, les fichiers modifiés, les tests qui échouent, les décisions prises. Oublier l'exploration.

## Équipe d'agents (.claude/agents/) et circuit d'une étape

| Agent | Rôle |
|---|---|
| `concepteur` | game designer : fiches de mécanique avant tout code |
| `developpeur` | code TypeScript / Three.js et tests |
| `artiste` | direction artistique, assets, lumière, cohérence visuelle |
| `ingenieur-son` | sons, mixage, sonie mesurée |
| `sensation` | game feel : anticipation, impact, particules, graduation |
| `equilibreur` | rythme et économie au simulateur |
| `testeur` | mesures et GIF de preuve |
| `joueur-critique` | critique exigeante avec preuves |
| `relecteur` | règles d'or sur le diff |

Circuit d'une étape (sauter ce qui ne s'applique pas) :
1. `concepteur` écrit ou met à jour les fiches de mécanique.
2. `developpeur` implémente → `relecteur` → `testeur`.
3. Si l'étape est visible : `sensation`, `artiste`, `ingenieur-son` (en parallèle si leurs fichiers ne se recoupent pas), puis `testeur` (GIF).
4. Si l'économie change : `equilibreur`.
5. `joueur-critique` sur le résultat. Ses 3 problèmes sont traités ou notés « reporté » avec raison.
6. En cas d'échec : renvoi à l'agent concerné avec le rapport, 3 allers-retours au maximum.

## Mode autonome (chef de projet)

Quand l'utilisateur dit « continue » ou « étape N », tu es le chef de projet : tu enchaînes les étapes de docs/plan.md sans attendre de validation, en suivant le circuit ci-dessus. Ton contexte reste léger : tu ne lis que les résumés des agents.

Décisions de design et de goût : tranche toi-même d'après docs/concept.md, les mesures et les critiques, en préférant une option **mesurée**. Note chaque décision en haut de docs/decisions.md, préfixée « [agent] », avec sa raison.

Arrête-toi et préviens l'utilisateur (10 lignes maximum, GIF joints par leur chemin) seulement :
- **porte plaisir** : fin d'une phase de docs/plan.md, avec le critère oui/non écrit dans le plan et la question du `joueur-critique` ;
- un **choix de goût réservé à l'humain** marqué [HUMAIN] dans le plan (ex. choix du style) ;
- une tâche que seul un humain peut faire (compte Steam, paiement, statut légal, réseaux) ;
- une action irréversible (push, suppression, achat, dépendance payante) ;
- un blocage après 3 essais ;
- un changement des fondations (docs/concept.md, section Fondations).

**Règle anti-boucle** : on ne change pas de concept sans un test humain raté contre son critère écrit à l'avance. Un doute en cours de route ne suffit pas.

**Amélioration de la méthode** : à la fin de chaque phase, écris dans docs/retro.md ce qui a coûté le plus de tokens ou d'allers-retours et une amélioration concrète (agent, skill ou circuit). Applique-la toi-même si elle ne touche pas aux fondations ; sinon, propose-la.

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

- Tout ce qui se mesure, mesure-le (sous-agent `testeur`) : volume (normaliser les sons), vitesses, performances, lisibilité.
- Ne lui demande jamais d'aller chercher des ressources (sons, modèles, textures) : synthétise-les en code, génère-les par IA (noté dans docs/ia-a-declarer.md) ou utilise une source libre précise (licence vérifiée, notée dans docs/licences.md).
