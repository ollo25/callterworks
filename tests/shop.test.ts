import { describe, expect, it } from 'vitest';
import { GRID_MAX_SIZE, GRID_START_SIZE } from '../src/data/balance.ts';
import { incomePerSecond, passageOf } from '../src/core/economy.ts';
import { buy, canBuy, previewPurchase, purchaseCost } from '../src/core/shop.ts';
import { createInitialState } from '../src/core/state.ts';

describe('boutique', () => {
  it('nouvel étage : refuse si trop pauvre, sinon paie et ajoute un étage vide', () => {
    const s = createInitialState();
    expect(buy(s, { kind: 'floor' })).toBe('tooPoor');
    s.coins = purchaseCost(s, { kind: 'floor' });
    expect(buy(s, { kind: 'floor' })).toBe('ok');
    expect(s.floors).toHaveLength(2);
    expect(s.floors[1]).toEqual({ size: GRID_START_SIZE, mechanisms: [] });
    expect(s.coins.toNumber()).toBe(0);
  });

  it('agrandir la grille : décale les mécanismes sur la colonne centrale, jusqu’à la taille maximale', () => {
    const s = createInitialState();
    s.coins = purchaseCost(s, { kind: 'grid', floor: 0 }).mul(1e6);
    expect(buy(s, { kind: 'grid', floor: 0 })).toBe('ok');
    const floor = s.floors[0]!;
    expect(floor.size).toBe(GRID_START_SIZE + 1);
    // Côté 3 → 4 : la colonne centrale passe de 1 à 2, les mécanismes avec elle.
    expect(floor.mechanisms.map((m) => m.x)).toEqual([2, 2, 2]);
    while (floor.size < GRID_MAX_SIZE) buy(s, { kind: 'grid', floor: 0 });
    expect(canBuy(s, { kind: 'grid', floor: 0 })).toBe('maxed');
    expect(canBuy(s, { kind: 'grid', floor: 5 })).toBe('noFloor');
  });

  it('aperçu : revenu avant / après sur une copie, sans rien modifier', () => {
    const s = createInitialState();
    const before = incomePerSecond(s);
    const pv = previewPurchase(s, { kind: 'floor' });
    expect(pv.incomeBefore.eq(before)).toBe(true);
    // Un étage vide est traversé par le tube : ni cassure ni pénalité.
    expect(pv.incomeAfter.eq(before)).toBe(true);
    expect(s.floors).toHaveLength(1);
    expect(s.coins.toNumber()).toBe(0);
  });

  it('agrandir la grille garde la chaîne : même passage avant et après, à chaque agrandissement', () => {
    const s = createInitialState();
    s.coins = purchaseCost(s, { kind: 'grid', floor: 0 }).mul(1e9);
    const before = passageOf(s);
    expect(before.reached).toBe(true);
    while (canBuy(s, { kind: 'grid', floor: 0 }) === 'ok') {
      buy(s, { kind: 'grid', floor: 0 });
      const after = passageOf(s);
      expect(after.reached).toBe(true);
      expect(after.taskTick).toBe(before.taskTick);
      expect(after.length).toBe(before.length);
    }
    expect(s.floors[0]?.size).toBe(GRID_MAX_SIZE);
  });
});
