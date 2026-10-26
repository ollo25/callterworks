# Avancement

## Phase en cours

Phase 1 – Prototype (voir `docs/plan.md`).

## Fait

- Étape 0 (2026-10-26) : Vite + TS strict + Vitest + ESLint/Prettier, scripts dev/build/test/lint/sim, arborescence vide avec .gitkeep.
- `npm test`, `npm run lint`, `npm run build`, `npm run sim` passent ; `npm run dev` sert la page « Clatterworks » sur http://localhost:5173/.
- `sim` lancé par Node natif (pas de tsx) ; dépôt Git propre au jeu, premier commit.
- Étape 1 (2026-10-26) : `src/core/numbers.ts` (seul import de break_eternity), `num()` et `formatNum()` (troncature, suffixes K→No, scientifique ≥ 1e33, option `notation`).
- Correction log10 (mantisse ramenée dans [1, 10)) ; `tests/numbers.test.ts` couvre 10^k pour k = 3 à 300.
- test, lint, build passent.
- Étape 2 (2026-10-26) : `src/data/` materials (bronze/argent/or, FUSION_BONUS), pieces (rail, virage, anneau, diviseur, collecteur ; effets en union discriminée), balance (coûts, grille 3→6, 20 ticks/s, valeurs PROVISOIRES).
- `tests/data.test.ts` : entrée ≠ sortie pour chaque pièce, valeur fusion = 10 × source × 1,2.
- test (31), lint, build, prettier --check passent (sous Windows).
- Étape 3 (2026-10-26) : `core/state.ts` (GameState, Floor, PlacedPiece, createInitialState depuis `START` et `GRID_START_SIZE`), `core/save.ts` (JSON `{ version, state }`, coins en chaîne, migrations en table, localStorage isolé), `numToString`/`numFromString` dans numbers.ts.
- `tests/save.test.ts` : aller-retour (1e50, 2 pièces tournées), migration factice v1 → v2, JSON invalide / version inconnue → null.
- test (34), lint, build, prettier --check passent sous Windows.
- Étape 4 (2026-10-26) : `core/route.ts` (`compileFloor` → `{ complete, steps }`, entrée (mid, size−1) côté S, sortie (mid, 0) côté N, rotation horaire), `reversible` ajouté aux pièces (rail, virage).
- `tests/route.test.ts` : ligne droite, circuit anneau + virages à l'envers, trou, anneau inversé, boucle, sortie latérale, pièce non posable.
- test (41), lint, build, prettier --check passent sous Windows (2026-10-26).
- Étape 5 (2026-10-26) : `core/economy.ts` (cycleTime, liftCapacity, valuePerTrip, throughput + limite active, incomePerSecond, costAt, ballCost, liftCost, pieceCost), ordre des étages commenté dans state.ts.
- `tests/economy.test.ts` : 8 cas calculés à la main ; test (49), lint, build, prettier --check passent sous Windows.
- Bonus de chaîne (+5 %) et fusion : non implémentés, à prévoir dans la tranche verticale.

## En cours

- (rien)

## Problèmes connus

- (aucun)

## Notes pour la prochaine session

- 2026-10-26, fin d'étape 0 : projet initialisé et vérifié (test, lint, build, sim, dev) ; versions dans docs/architecture.md.
- Prochaine étape : 6 (voir docs/plan.md). tick doit appliquer exactement les mêmes règles que economy.ts, sinon le test ±5 % échoue.
- Coûts : la troncature peut afficher un prix égal à l'argent sans pouvoir acheter → arrondi supérieur ou indicateur achetable à décider à l'étape 10
- Étape 7 : vérifier dans la doc Node les limites du TypeScript natif (enum, etc.) avant d'écrire simulate.ts.
- Étape 7 : régler `START` (coins 20, balls 1, liftLevel 1, PROVISOIRE).
- (à remplir par l'agent à la fin de chaque étape, en 3 lignes maximum)
