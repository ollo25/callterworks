# Concept v2 – Clatterworks : la machine de Rube Goldberg (nom provisoire)

Décidé par l'utilisateur le 2026-10-30, après les revues des phases 1 et 1b. Remplace le concept v1 « tour-machine à billes », archivé dans docs/concept-v1-billes.md.

## En bref

Construis la machine la plus inutilement compliquée du monde pour accomplir une tâche ridicule (servir un café, allumer une lampe). Ce qui circule n'est pas une bille : c'est une **réaction**. Un domino tombe, pousse une bille, qui fait basculer un levier, qui renverse un seau… jusqu'au geste final. Plus la machine est absurde, plus elle rapporte.

- Pitch : « Construis la machine la plus absurde du monde. Plus elle est compliquée, plus elle rapporte. »
- Format visé : 4 à 6 h, environ 5 €, une vraie fin. Objectif de l'utilisateur : gagner de l'argent (2 000 € de bénéfice = succès).
- Fantasme : être l'inventeur fou d'une machine unique, qu'on regarde se déclencher en boucle.

## Les 4 piliers (toute idée qui n'en sert aucun est coupée)

1. **La complexité est récompensée** : une chaîne longue, variée et pleine de combos rapporte plus. C'est l'inverse d'un jeu d'optimisation de trajet.
2. **Construire simple, regarder spectaculaire** : construction sur une grille par plateau ; spectacle en 3D, caméra libre (gardée du prototype) et caméra qui suit la réaction.
3. **Réactions en chaîne et synergies** : les mécanismes se déclenchent les uns les autres et se renforcent selon leur voisinage.
4. **La Grande Démonstration** : le prestige est un moment de spectacle (la machine s'exécute une dernière fois en mode cinéma).

## Structure (reprise du prototype)

- Tour de plateaux reliés par des tubes de laiton, caméra libre en 3D, éditeur sur grille par plateau, interface, sauvegarde, simulateur, tests : conservés.
- Le déclencheur est en haut ; la réaction traverse les plateaux ; la **tâche finale** absurde est en bas.
- Un **réarmement** remet la machine en place et la relance : c'est la partie idle (elle tourne en boucle).

## Les mécanismes

Chaque mécanisme a une entrée (ce qui le déclenche), une sortie (ce qu'il déclenche) et une **durée exacte**.

- Déclencheurs et transport : dominos, bille sur rampe, pendule, ressort.
- Transformateurs : levier, poulie et contrepoids, seau qui se remplit, bougie qui brûle une corde, ballon qui monte, ventilateur.
- Vivants (humour, personnalité) : hamster dans sa roue, poule, chat — modèles tirés de packs libres.
- Logique : fourche (une entrée, deux sorties en parallèle), porte ET (attend deux entrées), sablier (minuteur).
- Amplificateurs : cloche (bonus sur le passage), feu d'artifice (compte comme combo).
- La bille n'est plus qu'un mécanisme parmi d'autres.

## Économie d'un passage

- Score d'un passage = **longueur** (étapes) × **variété** (types différents) × **combos** (événements simultanés), multipliés par les niveaux et synergies.
- Revenu/s = score par passage ÷ (durée de la chaîne + réarmement). Une chaîne longue rapporte plus par passage mais tourne moins souvent ; les embranchements parallèles permettent d'allonger sans ralentir.
- Tout est déterministe et calculé exactement (simulateur, hors ligne, revenu affiché) : une seule source de vérité pour les durées (comme `core/motion.ts`).
- Grands nombres : break_eternity.js. Chaque achat affiche son effet exact avant confirmation.

## Profondeur : jamais rectiligne

1. **Rareté** : cases limitées par plateau, chaîne physiquement reliée, synergies de voisinage (bougie sous un ballon, cloche au bout d'une chute), temps.
2. **Plusieurs stratégies viables** : « grande cascade » (longue et lente), « mécanique de précision » (courte et rapide), « feu d'artifice » (embranchements et combos), « ménagerie » (animaux et grosses synergies). Les améliorations favorisent l'une ou l'autre.
3. **Choix qui excluent** : spécialisation au niveau 5 d'un mécanisme (une évolution parmi deux) ; offres à certains paliers (un mécanisme parmi trois) ; arbre de brevets redistribuable entre deux parties.
4. **Clients** : après chaque Grande Démonstration, choisir un client parmi trois ; chacun impose une tâche et une règle (« pas de feu », « au moins trois animaux », « deux plateaux maximum »).

**Exigences mesurables (simulateur, plusieurs robots dont un robot naïf qui achète toujours le moins cher)** :

- au moins deux stratégies différentes arrivent à ± 20 % l'une de l'autre (pas de stratégie dominante) ;
- le robot naïf perd nettement (réfléchir doit payer).

## Progression

- **Mécanismes qui montent en niveau à l'usage**, visiblement (bois → laiton → or) : la machine s'embellit avec le temps.
- Améliorations : nouveaux mécanismes, plateaux plus grands, mécanismes plus rapides, réarmement plus rapide.
- Prestige (Grande Démonstration) → **brevets** (permanents), client suivant, nouveau lieu.
- Lieux (remplacent les ères) : cuisine, atelier, jardin, usine, espace ; chacun avec ses mécanismes.
- Plus tard : la tâche finale d'une machine déclenche une autre machine ; la caméra recule (maison, quartier, ville).
- Automatisation progressive : déclenchement manuel, puis réarmement automatique, puis assistant qui reconstruit d'après des plans.

## Physique et animation

Animations **scénarisées** : chaque mécanisme a un mouvement physiquement crédible (accélération, rebond, inertie) et une durée exacte. Pas de simulation physique pour la chaîne : la machine ne rate jamais, le hors ligne reste exact. La vraie physique (Rapier) reste possible pour des effets décoratifs et la Grande Démonstration.

## Direction artistique et son

- Style unifié « jouets en bois et laiton », lumière chaude.
- **Chaque objet doit se reconnaître sans légende** (critère testé : 3 personnes nomment chaque objet).
- Objets mécaniques faits en code (silhouettes typiques) ; objets complexes et animaux depuis des packs 3D libres (Kenney, Quaternius ; licence de chaque pack vérifiée avant usage).
- Son : un son par mécanisme, la chaîne devient une petite musique ; packs de sons libres (licence vérifiée) ou synthèse en code.
- Aucun visuel ni son généré par un outil de génération d'images ou de sons. À vérifier dans la documentation Steam avant la sortie : si des modèles ou sons produits par du code écrit avec l'aide de Claude doivent être déclarés.
- Image de capsule Steam : faite par un illustrateur, en fin de projet.

## Qualité et performances (inchangé, non négociable)

Limite d'images, 10 i/s fenêtre inactive, aucun rendu fenêtre cachée ; préréglages graphiques ; Steam Deck « Vérifié » visé (texte ≥ 12 px en 800p, manette) ; sauvegarde sûre ; options d'accessibilité ; jamais de pop-up de demande d'avis.

## Tutoriel

À la fin du développement. D'ici là, dévoilement progressif : une seule nouveauté à la fois (chaîne, puis voisinage, puis spécialisations, puis clients).

## Validation par le marché

Le plus tôt possible : GIFs de la machine qui se déclenche (r/incremental_games, TikTok, X), puis page Steam ouverte tôt pour mesurer les wishlists. Ce sont ces signaux qui décident de continuer, pas l'intuition.

## Concurrence connue (vérifiée le 2026-10-30)

Over Engineered (Steam, à venir : objet guidé à travers des pièces, valeur selon figures, combos et temps), Cogworks: Idle Contraptions (itch.io : trajet plus long = plus de valeur), Crazy Machines / Crazy Engineer (Rube Goldberg, non incrémentaux). Différence : une chaîne de mécanismes variés avec une tâche absurde, pas un objet qui voyage.

## Ce qu'on ne fait pas

Multijoueur, microtransactions, publicités, histoire et dialogues longs (une ligne d'humour par client suffit), mobile, Workshop au lancement.
