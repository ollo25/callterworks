import { describe, expect, it } from 'vitest';
import { openingTimeline } from '../src/core/game.ts';
import { NOTES, MAX_LAYER } from '../src/data/balance.ts';
import {
  EMPTY_FX,
  EMPTY_HEART_FX,
  EMPTY_QUIP,
  NUMBER_HOLD,
  TREASURE_IMPACT,
} from '../src/data/feel.ts';
import { TEXTS } from '../src/data/texts.ts';
import { coinBounds, treasureBounds, type Content } from '../src/core/doll.ts';
import { num } from '../src/core/numbers.ts';
import { amountFontPx } from '../src/render/grade.ts';
import { openingPose } from '../src/render/openingFx.ts';
import { createQuipPicker, quipFamily } from '../src/ui/quips.ts';

const coins = (amount: number): Content => ({ kind: 'coins', amount: num(amount) });

describe('phrases du vide', () => {
  it('une douzaine de phrases, toutes différentes, courtes', () => {
    const all = Object.values(TEXTS.emptyQuips).flat();
    expect(all.length).toBe(12);
    expect(new Set(all).size).toBe(all.length);
    for (const line of all) expect(line.length).toBeLessThanOrEqual(40);
  });

  it('la famille suit la note ; le cœur a la sienne ; aucune phrase ne nomme une autre note', () => {
    for (let note = 1; note <= NOTES.length; note++) {
      for (let layer = 1; layer < MAX_LAYER; layer++) {
        const family = quipFamily(note, layer);
        expect(family).toBe(
          note <= EMPTY_QUIP.modestUpTo ? 'modest' : note <= EMPTY_QUIP.niceUpTo ? 'nice' : 'luxe',
        );
      }
      expect(quipFamily(note, MAX_LAYER)).toBe('heart');
    }
    // Les mots de qualité n'apparaissent que dans la famille qui leur correspond.
    expect(TEXTS.emptyQuips.modest.join(' ')).not.toMatch(/luxe|belle|superbe/i);
    expect(TEXTS.emptyQuips.heart.join(' ')).not.toMatch(/luxe|belle|superbe/i);
    expect(TEXTS.emptyQuips.nice.join(' ')).not.toMatch(/luxe|abîmée|ordinaire/i);
  });

  it('la phrase ne vient que sur un vide sur deux ou trois, et jamais plus de deux vides muets de suite', () => {
    const picker = createQuipPicker();
    const shown: boolean[] = [];
    for (let i = 0; i < 100; i++) shown.push(picker.next(3, 1) !== null);
    const rate = shown.filter(Boolean).length / shown.length;
    expect(rate).toBeGreaterThanOrEqual(1 / 3);
    expect(rate).toBeLessThanOrEqual(1 / 2);
    let silent = 0;
    for (const s of shown) {
      silent = s ? 0 : silent + 1;
      expect(silent).toBeLessThanOrEqual(2);
    }
    expect(shown[0]).toBe(true);
  });

  it('la phrase choisie appartient à la famille de la note, et deux phrases de suite diffèrent', () => {
    const picker = createQuipPicker();
    let previous = '';
    for (let i = 0; i < 60; i++) {
      const line = picker.next(5, 2);
      if (line === null) continue;
      expect(TEXTS.emptyQuips.luxe).toContain(line);
      expect(line).not.toBe(previous);
      previous = line;
    }
  });

  it('déterministe : deux générateurs neufs donnent la même suite', () => {
    const a = createQuipPicker();
    const b = createQuipPicker();
    for (let i = 0; i < 40; i++) {
      const note = (i % NOTES.length) + 1;
      const layer = 1 + (i % MAX_LAYER);
      expect(a.next(note, layer)).toBe(b.next(note, layer));
    }
  });
});

describe('durée du vide', () => {
  it("le vide est plus court que l'ouverture qui donne des pièces", () => {
    expect(openingTimeline('empty').total).toBeLessThan(openingTimeline('coins').total);
    expect(openingTimeline('empty').total).toBeGreaterThan(openingTimeline('doll').total);
  });

  it("le vide au cœur oscille et s'affaisse plus que le vide ordinaire", () => {
    const tl = openingTimeline('empty');
    const empty: Content = { kind: 'empty' };
    const start = tl.shake + tl.split + Math.ceil(EMPTY_FX.dropSeconds * 20) + 1;
    let ordinary = 0;
    let heart = 0;
    let ordinarySag = 0;
    let heartSag = 0;
    for (let t = start; t <= start + 12; t++) {
      const a = openingPose(empty, 3, t, tl);
      const b = openingPose(empty, MAX_LAYER, t, tl);
      ordinary = Math.max(ordinary, Math.abs(a.lidRoll));
      heart = Math.max(heart, Math.abs(b.lidRoll));
      ordinarySag = Math.max(ordinarySag, 1 - a.lowerScaleY);
      heartSag = Math.max(heartSag, 1 - b.lowerScaleY);
    }
    expect(heart).toBeCloseTo(ordinary * EMPTY_HEART_FX.wobble, 6);
    expect(heartSag).toBeGreaterThan(ordinarySag);
    // Toujours doux : l'affaissement de la moitié basse reste sous 30 % de sa hauteur.
    expect(heartSag).toBeLessThan(0.3);
  });
});

describe('taille du « +N »', () => {
  it('suit la valeur : petites pièces < grosses pièces < trésor, trésor entre 48 et 56 px', () => {
    const small = amountFontPx(coins(coinBounds(1).min.toNumber()));
    const middle = amountFontPx(coins(20));
    const big = amountFontPx(coins(coinBounds(MAX_LAYER).max.toNumber()));
    const rich = amountFontPx({ kind: 'treasure', amount: treasureBounds().min });
    expect(small).toBeGreaterThanOrEqual(24);
    expect(middle).toBeGreaterThan(small);
    expect(big).toBeGreaterThan(middle);
    expect(rich).toBeGreaterThan(big);
    expect(rich).toBeGreaterThanOrEqual(48);
    expect(rich).toBeLessThanOrEqual(56);
    expect(TREASURE_IMPACT.numberScale).toBeGreaterThan(1);
  });

  it('le « +N » du trésor apparaît avant la fin du vol et laisse du temps pour être lu', () => {
    const tl = openingTimeline('treasure');
    const stays = (tl.reveal + tl.tail) / 20 - NUMBER_HOLD.treasureDelay;
    expect(stays).toBeGreaterThanOrEqual(1);
  });
});
