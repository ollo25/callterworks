# Test joueurs (étape 25, fin de la phase 2)

But : savoir si la machine de Rube Goldberg se comprend et plaît avant de continuer. Deux questions :

1. **Reconnaît-on chaque objet sans légende ?**
2. **Est-ce satisfaisant de regarder la machine se déclencher ?**

3 personnes, 15 minutes chacune, sans explication.

## Lancer le jeu

Sur le PC de test (Node déjà installé, dossier du projet à jour) :

```powershell
cd C:\Users\User\Documents\clatterworks
npm run build
npx vite preview --port 5173
```

Adresses à ouvrir dans Chrome, plein écran (F11) :

- partie normale (test libre) : `http://localhost:5173/`
- machine de démonstration (test de reconnaissance, 6 mécanismes et la lampe) : `http://localhost:5173/?machine=2`

La partie n'est pas encore sauvegardée : chaque rechargement (F5) repart d'une partie neuve. Pas de `?debug`.

## Déroulé pour un testeur (15 minutes)

| Durée | Étape                                                    |
| ----- | -------------------------------------------------------- |
| 3 min | A. Test de reconnaissance (adresse `?machine=2`)         |
| 2 min | B. « Est-ce satisfaisant à regarder ? » (même écran)     |
| 8 min | C. Partie libre (adresse normale), observation sans aide |
| 2 min | D. Questions de fin                                      |

Consigne lue au testeur pour la partie C (mot pour mot) :

« C'est un prototype de jeu. Joue 8 minutes comme tu veux. Je ne peux pas t'aider ni répondre aux questions pendant ce temps. Dis à voix haute ce que tu penses, ce que tu essaies et ce qui te surprend. »

Ensuite : ne rien expliquer, ne rien montrer, noter.

## A. Test de reconnaissance

Montrer la machine de démonstration (`?machine=2`), la laisser tourner. Le testeur peut tourner la caméra (glisser) et zoomer (molette). Consigne : « Dis-moi ce que tu vois, objet par objet. Je ne répondrai pas. » Noter exactement le mot employé, puis cocher si le nom est correct (nom exact ou équivalent évident).

Testeur : ……… Date : ……… Joue à des jeux idle/incrémentaux : oui / non

| Objet (nom attendu)     | Mot employé par le testeur | Reconnu sans aide (oui / non) |
| ----------------------- | -------------------------- | ----------------------------- |
| Dominos                 |                            |                               |
| Bille sur rampe         |                            |                               |
| Levier                  |                            |                               |
| Seau qui se remplit     |                            |                               |
| Ballon qui monte        |                            |                               |
| Cloche (et son marteau) |                            |                               |
| Lampe (la tâche finale) |                            |                               |

Total reconnus : … / 7. Objet confondu avec un autre (lequel, avec quoi) : ………

Questions après la reconnaissance :

- Qu'est-ce qui se passe, selon toi, du début à la fin ? (il doit dire qu'une réaction se propage d'un objet au suivant jusqu'à la lampe)
- Le sens de la réaction est-il clair ? (flèches sur les planches, d'où ça part, où ça finit)

## B. Est-ce satisfaisant à regarder ?

Laisser tourner la machine 2 ou 3 boucles complètes, sans parler.

- Note de 1 à 5 (1 = ennuyeux, 5 = j'ai envie de regarder en boucle) : …
- Pourquoi ? (réponse notée telle quelle) : ………
- Un moment particulièrement plaisant ou raté (quel objet, quand) : ………
- Le son : agréable, gênant, trop fort, trop faible ? ………

## C. Partie libre : grille d'observation

| Minute | Ce qu'il fait / dit | Blocage, confusion ou ennui (heure) |
| ------ | ------------------- | ----------------------------------- |
| 0–2    |                     |                                     |
| 2–5    |                     |                                     |
| 5–8    |                     |                                     |

À cocher pendant la partie (avec la minute) :

- [ ] Comprend qu'une réaction se propage d'un mécanisme au suivant : … min
- [ ] Ouvre un étage en édition (clic sur l'étage) : … min
- [ ] Trouve comment poser un mécanisme et le relier (clic sur une case, orientation automatique) : … min ; essaie de tourner (clic droit / R) ou de basculer le miroir (T) : oui / non
- [ ] Remarque la case rouge quand la chaîne casse, et la phrase du panneau : oui / non ; la répare : oui / non
- [ ] Remarque les barres vertes de liaison et les flèches d'entrée / de sortie de l'étage : oui / non
- [ ] Remarque que les mécanismes changent de matière (bois, laiton, or) et comprend pourquoi : oui / non
- [ ] Lit le niveau d'un mécanisme en le survolant dans l'éditeur : oui / non
- [ ] Voit que des mécanismes sont verrouillés (grisés, avec un prix) : oui / non
- [ ] Achète un déblocage : … min ; pose ensuite le mécanisme débloqué : oui / non
- [ ] Achète un niveau de réarmement : … min ; remarque que la machine redémarre plus vite : oui / non
- [ ] Achète un nouvel étage ou agrandit une grille : … min ; comprend que la chaîne reste reliée : oui / non
- [ ] Lance la caméra qui suit (C) : … min
- [ ] Coupe le son (M) ou change les images/s (F)

Moments d'ennui ou de confusion (heure, ce qu'il disait, ce qu'il regardait) :

| Heure | Ce qu'il disait / faisait | Ce qui était à l'écran |
| ----- | ------------------------- | ---------------------- |
|       |                           |                        |
|       |                           |                        |
|       |                           |                        |

## D. Questions de fin (réponses notées telles quelles)

1. Qu'est-ce qu'il fallait faire, selon toi ?
2. Qu'est-ce qui t'a gêné ou agacé ?
3. Qu'est-ce qui t'a plu ?
4. Tu voudrais continuer à jouer ? (oui / non / pourquoi)
5. Tu as envie de construire une machine plus grande ? Qu'est-ce que tu y mettrais ?
6. Tu en parlerais à quelqu'un ? Comment la décrirais-tu en une phrase ?

## Ce qu'on cherche à savoir

- Combien d'objets sur 7 sont reconnus sans légende, et lesquels sont confondus (à redessiner en priorité).
- La note de plaisir (1 à 5) : moyenne et raisons.
- Comprennent-ils la grille, la pose et la liaison sans explication (pilier 2) ?
- La complexité donne-t-elle envie (allonger la chaîne, débloquer, varier) (pilier 1) ?
- Comprennent-ils les niveaux bois, laiton, or et les déblocages ?
- Veulent-ils continuer après 15 minutes ?
- Ce qui les gêne (liste brute, sans tri).

## Revue de fin de phase (par l'utilisateur, avant ou après le test)

À juger toi-même, en jouant 10 minutes :

- **Son** : écoute subjective (volumes mesurés égaux à 1,3 dB près, mais jamais écoutés).
- **Visuel** : style « jouets en bois peints », provisoire (captures dans `docs/journal/captures/etape-22-*.png` et `etape-23b-a*.png`).
- **Rythme** : les 15 premières minutes (déblocages, réarmement, étages) ; sortie de `npm run sim`.
- **Images/s** : 60 attendus ; sur un portable à puce intégrée, s'il y en a un : `http://localhost:5173/?debug&fill`.

## Captures animées prêtes à poster

Dans `docs/marketing/` :

- `clatterworks-six-mecanismes-camera-suit.gif` : la machine des six mécanismes se déclenche en entier, caméra qui suit la réaction.
- `clatterworks-tour-3-etages.gif` : une tour de 3 étages en vue large.

GIF de 960×540, environ 9 s, en boucle, sans interface (`?clean`).

## Après les tests

L'utilisateur décide : continuer (profondeur, clients, page Steam), ajuster, ou changer d'idée (docs/plan.md, étape 25).
