import { describe, expect, it } from 'vitest';
import { incomePerSecond, passageOf } from '../src/core/economy.ts';
import { num } from '../src/core/numbers.ts';
import { createInitialState, type GameState } from '../src/core/state.ts';
import {
  actionsOf,
  apply,
  costOf,
  nextIncompleteFloor,
  orientationFor,
  pathOf,
} from '../src/sim/builder.ts';
import { CHECKPOINT_MINUTES, runRobot } from '../src/sim/run.ts';

function rich(): GameState {
  const s = createInitialState();
  s.coins = num(1e9);
  return s;
}

describe('chemins du constructeur', () => {
  it('colonne : une case par rangée, tout droit, de l’entrée à la sortie', () => {
    const path = pathOf(4, false);
    expect(path).toHaveLength(4);
    expect(path.every((c) => c.dirIn === 'N' && c.dirOut === 'N' && c.x === 2)).toBe(true);
    expect(path[0]?.y).toBe(3);
    expect(path.at(-1)?.y).toBe(0);
  });

  it.each([3, 4, 5, 6])(
    'serpentin %i×%i : cases voisines, entre au sud, sort au nord, virages aux angles',
    (n) => {
      const path = pathOf(n, true);
      expect(path.length).toBeGreaterThan(n);
      expect(path[0]).toMatchObject({ x: Math.floor(n / 2), y: n - 1, dirIn: 'N' });
      expect(path.at(-1)).toMatchObject({ x: Math.floor(n / 2), y: 0, dirOut: 'N' });
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!;
        const b = path[i]!;
        expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1);
        expect(a.dirOut).toBe(b.dirIn);
      }
      expect(new Set(path.map((c) => `${c.x},${c.y}`)).size).toBe(path.length);
      expect(path.some((c) => c.dirIn !== c.dirOut)).toBe(true);
    },
  );

  it('un levier existe pour chaque virage, droite ou gauche (miroir)', () => {
    const turns = pathOf(5, true).filter((c) => c.dirIn !== c.dirOut);
    const mirrors = new Set(turns.map((c) => orientationFor('levier', c).mirror));
    expect(mirrors).toEqual(new Set([false, true]));
  });
});

describe('constructeur du simulateur', () => {
  it('étage ajouté puis rempli : la chaîne reste complète', () => {
    const s = rich();
    expect(nextIncompleteFloor(s)).toBe(-1);
    expect(apply(s, { kind: 'floor' })).toBe(true);
    expect(passageOf(s).reached).toBe(true);
    expect(nextIncompleteFloor(s)).toBe(1);
    expect(apply(s, { kind: 'place', id: 'domino' })).toBe(true);
    expect(passageOf(s).reached).toBe(true);
    expect(passageOf(s).length).toBe(6);
  });

  it('débloquer le levier ouvre la grille : l’étage est reconstruit en serpentin, chaîne complète et plus longue', () => {
    const s = rich();
    const before = incomePerSecond(s).toNumber();
    expect(apply(s, { kind: 'unlock' })).toBe(true);
    const result = passageOf(s);
    expect(s.unlocks).toBe(1);
    expect(result.reached).toBe(true);
    expect(result.length).toBe(pathOf(3, true).length);
    expect(incomePerSecond(s).toNumber()).toBeGreaterThan(before);
  });

  it('agrandir la grille d’un serpentin le rallonge sans casser la chaîne', () => {
    const s = rich();
    apply(s, { kind: 'unlock' });
    const length = passageOf(s).length;
    expect(apply(s, { kind: 'grid' })).toBe(true);
    const after = passageOf(s);
    expect(after.reached).toBe(true);
    expect(after.length).toBeGreaterThan(length);
    expect(after.length).toBe(pathOf(4, true).length);
  });

  it('remplacer une case rembourse l’ancien mécanisme : coût net = nouveau − remboursement', () => {
    const s = createInitialState();
    s.coins = num(100);
    const action = { kind: 'replace', slot: { floor: 0, x: 1, y: 0 }, id: 'rampe' } as const;
    const net = costOf(s, action).toNumber();
    const coinsBefore = s.coins.toNumber();
    expect(apply(s, action)).toBe(true);
    expect(coinsBefore - s.coins.toNumber()).toBeCloseTo(net, 2);
    expect(s.floors[0]?.mechanisms.find((m) => m.y === 0)?.id).toBe('rampe');
    expect(s.floors[0]?.mechanisms.find((m) => m.y === 0)?.uses).toBe(0);
  });

  it('refuse ce qu’on ne peut pas payer', () => {
    const s = createInitialState();
    expect(apply(s, { kind: 'unlock' })).toBe(false);
    expect(s.unlocks).toBe(0);
  });

  it('les actions proposées ne contiennent ni mécanisme verrouillé ni fourche', () => {
    const s = createInitialState();
    const ids = actionsOf(s, true)
      .filter((a) => a.kind === 'place' || a.kind === 'replace')
      .map((a) => (a.kind === 'place' || a.kind === 'replace' ? a.id : ''));
    expect(ids.every((id) => id === 'domino' || id === 'rampe')).toBe(true);
  });
});

describe('robots', () => {
  it('déterministes, rapides, un rapport à chaque instant demandé', () => {
    const t0 = performance.now();
    const a = runRobot('strategie');
    const b = runRobot('strategie');
    const n = runRobot('naif');
    expect(performance.now() - t0).toBeLessThan(10_000);
    expect(a.snapshots.map((s) => s.minute)).toEqual([...CHECKPOINT_MINUTES]);
    expect(a.snapshots.map((s) => s.income.toString())).toEqual(
      b.snapshots.map((s) => s.income.toString()),
    );
    expect(n.snapshots).toHaveLength(CHECKPOINT_MINUTES.length);
  });

  it('le robot stratégie fait mieux que le naïf à 15 min et son revenu ne baisse jamais', () => {
    const strategy = runRobot('strategie');
    const naive = runRobot('naif');
    const incomes = strategy.snapshots.map((s) => s.income.toNumber());
    for (let i = 1; i < incomes.length; i++)
      expect(incomes[i]).toBeGreaterThanOrEqual(incomes[i - 1] as number);
    expect(incomes.at(-1)).toBeGreaterThan(naive.snapshots.at(-1)!.income.toNumber());
  });

  it('rapport de rythme : premier achat, plus longue attente, déblocages, laiton et or cohérents', () => {
    for (const id of ['naif', 'strategie'] as const) {
      const run = runRobot(id);
      expect(run.firstPurchase).toBe(run.purchaseTimes[0] ?? null);
      expect(run.longestGap.start).toBeGreaterThanOrEqual(0);
      expect(run.longestGap.end).toBeLessThanOrEqual(900);
      expect(run.longestGap.end - run.longestGap.start).toBeGreaterThanOrEqual(
        run.firstPurchase ?? 0,
      );
      expect(run.unlockTimes).toEqual([...run.unlockTimes].sort((a, b) => a - b));
      expect(run.unlockTimes).toHaveLength(run.finalState.unlocks);
      if (run.firstGold !== null) expect(run.firstGold).toBeGreaterThanOrEqual(run.firstBrass ?? 0);
    }
  });
});
