import { describe, expect, it } from 'vitest';
import { formatCost, formatNum, num, roundHalfUp, subFloorZero } from '../src/core/numbers.ts';

// U+00A0 (espace insécable)
const S = ' ';
const SUFFIXES = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No'];

describe('formatNum', () => {
  it.each<[number, string]>([
    [0, '0'],
    [2.5, '2,5'],
    [2.3, '2,3'],
    [0.999, '0,99'],
    [999, '999'],
    [999.5, '999,5'],
    [1000, `1${S}000`],
    [1234, `1${S}234`],
    [1234.9, `1${S}234`],
    [12345, `12${S}345`],
    [999999, `999${S}999`],
    [1e6, `1,00${S}M`],
    [1234567, `1,23${S}M`],
    [1e15, `1,00${S}Qa`],
    [1e30, `1,00${S}No`],
    [1e33, '1,00e33'],
    [1e300, '1,00e300'],
    [-1234, `-1${S}234`],
    [Infinity, '∞'],
    [-Infinity, '-∞'],
    [-0.001, '0'],
    [NaN, '?'],
  ])('%s → %s', (v, expected) => {
    expect(formatNum(v)).toBe(expected);
  });

  it('accepte un Decimal et une chaîne', () => {
    expect(formatNum(num(1234))).toBe(`1${S}234`);
    expect(formatNum('1e400')).toBe('1,00e400');
  });

  it('séparateur décimal configurable', () => {
    expect(formatNum(1234567, { decimalSeparator: '.' })).toBe(`1.23${S}M`);
  });

  it('notation scientifique dès 1000', () => {
    expect(formatNum(1234, { notation: 'scientific' })).toBe('1,23e3');
    expect(formatNum(999, { notation: 'scientific' })).toBe('999');
  });

  it('de 1 000 à 999 999 : entier groupé par 3, jamais de K ; dès 1 000 000 : suffixe M', () => {
    expect(formatNum(999999)).toBe(`999${S}999`);
    expect(formatNum(1000000)).toMatch(/^1.*M$/);
    for (const v of [1000, 1234, 12345, 99999, 123456, 999999]) {
      expect(formatNum(v)).not.toContain('K');
    }
    expect(formatNum(1e5)).toBe(`100${S}000`);
  });

  it('mantisse "1,00" pour 10^k, k = 6 à 300 (piège log10)', () => {
    for (let k = 6; k <= 300; k++) {
      const v = 10 ** k;
      const expected =
        k < 33
          ? `${['1', '10', '100'][k % 3]}${k % 3 === 0 ? ',00' : k % 3 === 1 ? ',0' : ''}${S}${SUFFIXES[Math.floor(k / 3) - 1]}`
          : `1,00e${k}`;
      expect(formatNum(v), `10^${k}`).toBe(expected);
    }
  });
});

describe('formatCost (arrondi au supérieur)', () => {
  it.each<[number, string]>([
    [0, '0'],
    [10, '10'],
    [12.1, '12,1'],
    [0.001, '0,01'],
    [2.301, '2,31'],
    [999.999, `1${S}000`],
    [1230, `1${S}230`],
    [1230.1, `1${S}231`],
    [12345, `12${S}345`],
    [999999, `999${S}999`],
    [999999.5, `1,00${S}M`],
    [1234567, `1,24${S}M`],
    [156.25, '156,25'],
    [1.0001e40, '1,01e40'],
  ])('%s → %s', (v, expected) => {
    expect(formatCost(v)).toBe(expected);
  });

  it('coût affiché = argent affiché ⇒ argent ≥ coût (valeurs aléatoires, graine fixe)', () => {
    let seed = 12345;
    const rand = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let equalShown = 0;
    for (let i = 0; i < 20000; i++) {
      const e = Math.floor(rand() * 40) - 2;
      const coins = num(10 ** e * (1 + rand() * 9));
      const cost = coins.mul(1 + (rand() - 0.5) * 0.004);
      if (formatCost(cost) === formatNum(coins)) {
        equalShown++;
        expect(coins.gte(cost), `${coins.toString()} / ${cost.toString()}`).toBe(true);
      }
    }
    expect(equalShown).toBeGreaterThan(100);
  });
});

describe('roundHalfUp', () => {
  it.each<[number, number]>([
    [7.5, 8],
    [7.49, 7],
    [7.51, 8],
    [0.5, 1],
    [0.49, 0],
    [8, 8],
    [16.875, 17],
    [0, 0],
  ])('%s -> %s', (input, expected) => {
    expect(roundHalfUp(num(input)).eq(expected)).toBe(true);
  });
});

describe('subFloorZero', () => {
  it('soustrait sans passer sous zéro et sans « −0 »', () => {
    expect(subFloorZero(num(100), num(40)).toNumber()).toBe(60);
    expect(subFloorZero(num(10), num(10)).toNumber()).toBe(0);
    expect(Object.is(subFloorZero(num(10), num(10)).toNumber(), 0)).toBe(true);
    expect(subFloorZero(num(4), num(10)).toNumber()).toBe(0);
    expect(formatNum(subFloorZero(num(0), num(0)))).toBe('0');
  });
});
