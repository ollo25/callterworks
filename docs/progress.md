# Avancement

## Phase en cours

Phase 1 – Prototype (voir `docs/plan.md`).

## Fait

- Étape 0 : Vite + TS strict + Vitest + ESLint/Prettier, scripts, dépôt Git propre au jeu.
- Étape 1 : `core/numbers.ts` (break_eternity, `num`, `formatNum`).
- Étape 2 : `src/data/` (matériaux, pièces, balance).
- Étape 3 : `core/state.ts` et `core/save.ts` (JSON versionné, migrations).
- Étape 4 : `core/route.ts` (`compileFloor`, pièces réversibles).
- Étape 5 : `core/economy.ts` (cycle, débit et limite active, revenu, coûts) ; bonus de chaîne et fusion non implémentés.
- Étape 6 : `core/tick.ts` (SimState non sauvegardé, crédits plafonnés, concorde avec economy à < 0,1 %).
- Étape 7 (2026-10-26) : imports relatifs en `.ts` (+ `tests/imports.test.ts`) ; `sim/run.ts`, `sim/layouts.ts`, `sim/simulate.ts`, `tests/sim.test.ts` ; balance réglée, cibles à ± 11 %.
- economy.test : entrées et valeurs attendues recalculées ; test (67), lint, build, prettier, sim (16 ms) passent sous Windows (2026-10-26).
- Étape 8 (2026-10-26) : `render/` (path, scene, tower, balls), `data/graphics.ts`, `tests/path.test.ts` ; boucle 20 ticks/s + interpolation dans `main.ts` ; debug `?debug`, `?balls=N`, `?layout=N`. Vérifié : test (72), lint, build sous Windows ; 1 000 billes à 60 i/s dans Chrome.
- Sur 1 étage 3×3, le revenu plafonne à ~35/s à 30 min : 100/s et 1 K/s attendent la grille et les étages.

## En cours

- (rien)

## Problèmes connus

- (aucun)

## Notes pour la prochaine session

- 2026-10-26, fin d'étape 0 : projet initialisé et vérifié (test, lint, build, sim, dev) ; versions dans docs/architecture.md.
- Node natif : non vérifié dans la doc quelles syntaxes TS il refuse (enum…) ; vérifier avant d'en utiliser une nouvelle.
- `tick` n'a pas de dt : le hors ligne / fenêtre cachée passe par economy.ts.
- Coûts : la troncature peut afficher un prix égal à l'argent sans pouvoir acheter → arrondi supérieur ou indicateur achetable à décider à l'étape 10
- multiplyLiftLoad est ignoré par tick (la charge vient du vrai nombre de billes). Si une future pièce alourdit les billes sans les multiplier, adapter tick et economy ensemble.
- Étape 11 : animer la montée de l'ascenseur côté rendu si possible sans changer core/ (aujourd'hui `tick` la rend instantanée, les billes attendent empilées en bas de la colonne).
- Vitesse 0,6 case/s (étape 7) : ne pas la changer ; si les billes paraissent trop lentes en jouant, régler le rythme avec d'autres leviers.
- Rendu : les étages impairs sont affichés tournés de 180° (sortie au-dessus de l'entrée suivante) ; l'éditeur (étape 9) devra en tenir compte. `main.ts` abandonne le retard au-delà de 0,25 s par image (onglet caché) : à traiter à l'étape 12.
- (à remplir par l'agent à la fin de chaque étape, en 3 lignes maximum)
