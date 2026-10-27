# Historique des étapes 0 à 11 (reconstitué)

Reconstitué le 2026-10-27 à partir de l'historique Git. Les détails de ces étapes sont dans docs/progress.md, docs/decisions.md et les messages de commit. À partir de l'étape 12, chaque étape a son propre fichier dans ce dossier.

| Commit  | Date             | Message                                                                                                               |
| ------- | ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| 3ea4fc6 | 2026-10-26 06:11 | chore: initialisation du projet (étape 0)                                                                             |
| 1cd6677 | 2026-10-26 06:13 | docs: corrections après l'étape 0                                                                                     |
| b284807 | 2026-10-26 06:14 | chore: script format et formatage Prettier                                                                            |
| 779f433 | 2026-10-26 06:15 | docs: commande format dans CLAUDE.md                                                                                  |
| f466f40 | 2026-10-26 06:29 | feat(core): module numbers et formatNum (étape 1)                                                                     |
| b8f82ff | 2026-10-26 06:31 | docs: note sur la réécriture de fichiers pendant l'étape 1                                                            |
| 56dea96 | 2026-10-26 06:42 | feat(data): matériaux, pièces de l'ère 1 et équilibrage (étape 2)                                                     |
| cea5fcc | 2026-10-26 14:42 | Étape 3 : état et sauvegarde                                                                                          |
| e9221e5 | 2026-10-26 14:55 | Etape 4 : compilation d'un etage (core/route.ts)                                                                      |
| cc6f281 | 2026-10-26 15:10 | Étape 5 : économie (débit, valeur par trajet, revenu/s, coûts)                                                        |
| a2116a7 | 2026-10-26 15:28 | Étape 6 : simulation (core/tick.ts)                                                                                   |
| a83d643 | 2026-10-26 15:49 | Étape 7 : simulateur, imports en .ts, balance réglée                                                                  |
| 3663b47 | 2026-10-26 16:09 | Étape 8 : rendu 3D (tour, billes instanciées, interpolation, debug)                                                   |
| 09ef64d | 2026-10-26 16:37 | Etape 8b : chutes en gravite (core/motion.ts), debug ?speed= et ?g= ; vitesse et reequilibrage reportes a l'etape 13b |
| 89fb59b | 2026-10-26 17:24 | Etapes 9 et 9b : edition d'etage, etage casse et goulotte                                                             |
| ccaf0ae | 2026-10-26 18:16 | Etape 10 : HUD, achats (bille, ascenseur, etage, grille, anneau), couts arrondis au superieur, sauvegarde v2          |
