# Test joueurs (étape 19, fin de la phase 1b)

But : savoir si le cœur du jeu tient avant la tranche verticale. 3 personnes, 15 minutes chacune, sans explication.

## Lancer le jeu

Sur le PC de test (Node déjà installé, dossier du projet à jour) :

```powershell
cd C:\Users\User\Documents\clatterworks
npm run build
npx vite preview --port 5173
```

Puis ouvrir `http://localhost:5173` dans Chrome, plein écran (F11). Pas de `?debug`.

Avant chaque testeur, repartir d'une partie neuve : dans Chrome, F12 → Application → Stockage → « Effacer les données du site », puis recharger.

## Consigne lue au testeur (mot pour mot)

« C'est un prototype de jeu. Joue 15 minutes comme tu veux. Je ne peux pas t'aider ni répondre aux questions pendant ce temps. Dis à voix haute ce que tu penses, ce que tu essaies et ce qui te surprend. »

Ensuite : ne rien expliquer, ne rien montrer, noter.

## Grille d'observation (une par testeur)

Testeur : ……… Date : ……… Joue à des jeux idle/incrémentaux : oui / non

| Minute | Ce qu'il fait / dit | Blocage ou hésitation |
| ------ | ------------------- | --------------------- |
| 0–2    |                     |                       |
| 2–5    |                     |                       |
| 5–10   |                     |                       |
| 10–15  |                     |                       |

À cocher pendant la partie (avec la minute) :

- [ ] Lâche une bille au clic ou à Espace : … min
- [ ] Achète une bille : … min
- [ ] Ouvre un étage en édition (clic sur l'étage) : … min
- [ ] Pose une pièce sur la grille : … min ; comprend qu'il faut un circuit continu : oui / non
- [ ] Pose un anneau : … min
- [ ] Remarque « ascenseur saturé » : … min ; achète un niveau d'ascenseur ensuite : oui / non
- [ ] Achète un nouvel étage : … min ; construit le circuit dessus : oui / non
- [ ] Agrandit une grille : … min
- [ ] Remarque le chiffre « ×1,5 » ou la bille qui devient dorée après un anneau : oui / non
- [ ] Lit une étiquette « +X/s » d'étage ou le « +X » au collecteur : oui / non
- [ ] Remarque les flèches des pièces ou une case rouge (circuit cassé) : oui / non
- [ ] Survole « Agrandir l'étage N » et voit l'étage surligné : oui / non
- [ ] Atteint la limite des billes bonus (5/5) : … min ; réaction : ………
- [ ] Coupe le son (M) ou change les images/s (F)

Questions après les 15 minutes (réponses notées telles quelles) :

1. Qu'est-ce qu'il fallait faire, selon toi ?
2. Qu'est-ce qui t'a gêné ou agacé ?
3. Qu'est-ce qui t'a plu ?
4. Tu voudrais continuer à jouer ? (oui / non / pourquoi)
5. Les billes vont trop vite, trop lentement, ou c'est bien ?
6. Le son : agréable, gênant, trop fort, trop faible ?

## Ce qu'on cherche à savoir

- Comprennent-ils la grille et le circuit sans explication ?
- Améliorent-ils l'ascenseur quand il sature (pilier 1) ?
- Veulent-ils continuer après 15 minutes ?
- Ce qui les gêne (liste brute, sans tri).
- Phase 1b : les problèmes de docs/retours-phase-1.md reviennent-ils ? (passage entre étages, rôle de l'anneau et du diviseur, sens des pièces, achats incompris, étage d'« Agrandir », limite des billes bonus, son répétitif)

## Revue de fin de phase (par l'utilisateur, avant ou après le test)

À juger toi-même, en jouant 10 minutes :

- **Son** : écoute subjective (volumes mesurés égaux à 0,4 dB près, mais jamais écoutés).
- **Vitesse** des billes (3 cases/s).
- **Visuel** : ambiance provisoire bois et laiton (captures dans `docs/journal/captures/`).
- Facultatif : images/s sur un portable à puce intégrée, s'il y en a un (`?debug&balls=1000`).

### Ce qui a changé depuis ta revue (phase 1b, étapes 15 à 18)

- 15 : orientation automatique des pièces le long du chemin, flèche de sens sur chaque pièce, case de cassure en rouge (bug de la pièce pré-posée à l'envers corrigé).
- 16 : tube de laiton sur chaque passage entre étages (et distributeur, collecteur, ascenseur).
- 17 : bille teintée selon sa valeur, chiffres « ×1,5 », « 2 billes ×0,6 », « +X » ; « +X/s » par étage ; badge « Ascenseur saturé ».
- 18 : une phrase sous chaque achat, « Agrandir l'étage N » avec étage surligné, compteur des billes bonus, sons à hauteur variable.

### Décisions « [agent] » à relire (détail et raisons dans `docs/decisions.md`)

1. Étape 11 : sons normalisés par mesure, volume général 0,35, limiteur en sortie.
2. Étape 11 : une bille qui tombe sur une pièce à effet joue « hit », pas « landing ».
3. Étape 12 : onglet caché = rien ne tourne, rattrapage à 100 % du revenu au retour ; limite d'images 60 par défaut (touche F), gardée dans le navigateur, pas dans la sauvegarde.
4. Étape 13b : vitesse des billes 0,6 → 3 cases/s (15 cm/s à l'échelle 5 cm/case).
5. Étape 13b : anneau saturé = débordement (le surplus passe sans bonus) au lieu de bloquer.
6. Étape 13b : chiffres du concept changés pour le rythme : bronze 1 → 0,4 (argent 4,8, or 57,6), bille r 1,15, nouvel étage 150, ascenseur niveau 1 = 14 billes/s, anneau 14, diviseur 1 500, argent de départ 0.
7. Étape 13c : style provisoire (bois, laiton, une ombre, fond en dégradé), dalle translucide sur les étages cassés, montée de l'ascenseur non animée.
8. Étape 15 : orientation automatique (une rotation manuelle peut être corrigée à la pose suivante) ; le diviseur garde une seule sortie (deux billes du même côté).
9. Étape 16 : tube translucide plutôt que trou dans la dalle.
10. Étape 17 : « Base X/s » au collecteur (valeur de départ des billes, hors étages) ; pas d'éclat 3D à l'anneau.
11. Étape 18 : limite des billes bonus gardée à 5, rendue visible ; « Agrandir » vise l'étage en édition, sinon le dernier (peu intuitif, à juger au test).

## Décision attendue de l'utilisateur

Passer à la tranche verticale, ou corriger d'abord le cœur du jeu.
