# Avancement

## Phase en cours

Phase 1 – Prototype (voir `docs/plan.md`).

## Fait

- Étape 0 (2026-10-26) : Vite + TS strict + Vitest + ESLint/Prettier, scripts dev/build/test/lint/sim, arborescence vide avec .gitkeep.
- `npm test`, `npm run lint`, `npm run build`, `npm run sim` passent ; `npm run dev` sert la page « Clatterworks » sur http://localhost:5173/.
- `sim` lancé par Node natif (pas de tsx) ; dépôt Git propre au jeu, premier commit.

## En cours

- Étape 1 : nombres

## Problèmes connus

- (aucun)

## Notes pour la prochaine session

- 2026-10-26, fin d'étape 0 : projet initialisé et vérifié (test, lint, build, sim, dev) ; versions dans docs/architecture.md.
- Prochaine étape : 1 (nombres, `core/numbers.ts`).
- Étape 7 : vérifier dans la doc Node les limites du TypeScript natif (enum, etc.) avant d'écrire simulate.ts.
- (à remplir par l'agent à la fin de chaque étape, en 3 lignes maximum)
