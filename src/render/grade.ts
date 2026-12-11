// Graduation de la sensation : plus l'enjeu est grand, plus le retour est fort. Fonctions pures (sans Three.js),
// partagées par le rendu, l'interface et le détecteur d'événements. Les réglages sont dans data/feel.ts.
import { collectorGain } from '../core/collection.ts';
import { coinBounds, type Content } from '../core/doll.ts';
import { MAX_LAYER, NOTES } from '../data/balance.ts';
import {
  COIN_FLIGHT,
  COINS_IMPACT,
  DOLL_IMPACT,
  EMPTY_IMPACT,
  GRADE,
  GRANDE_FEEL,
  SHELF_FX,
  TRAP_IMPACT,
  TREASURE_IMPACT,
  AMPLITUDES,
  type ImpactPreset,
} from '../data/feel.ts';
import { UI_SIZES } from '../data/ui.ts';

export function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

export function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

/** Enjeu connu du joueur : de `GRADE.stakeMin` (couche 1) à 1 (le cœur). Ne dépend jamais du contenu. */
export function stake(layer: number): number {
  const depth = clamp01((layer - 1) / Math.max(1, MAX_LAYER - 1));
  return lerp(GRADE.stakeMin, 1, depth);
}

/** Intensité 0..1 d'un gain en pièces : échelle logarithmique entre le plus petit et le plus gros gain du jeu. */
export function coinIntensity(amount: number): number {
  const low = coinBounds(1).min.toNumber();
  const high = coinBounds(MAX_LAYER).max.toNumber();
  if (!(amount > low) || !(high > low)) return 0;
  return clamp01(Math.log(amount / low) / Math.log(high / low));
}

/** Intensité 0..1 du contenu : pièces graduées, trésor = 1 (et son réglage à part), poupée et vide = 0. */
export function intensityOf(content: Content): number {
  if (content.kind === 'coins') return coinIntensity(content.amount.toNumber());
  if (content.kind === 'treasure') return 1;
  return 0;
}

function mix(low: ImpactPreset, high: ImpactPreset, u: number): ImpactPreset {
  return {
    shake: lerp(low.shake, high.shake, u),
    punch: lerp(low.punch, high.punch, u),
    flash: lerp(low.flash, high.flash, u),
    hitstop: lerp(low.hitstop, high.hitstop, u),
    particles: lerp(low.particles, high.particles, u),
    particleSize: lerp(low.particleSize, high.particleSize, u),
    counterKick: lerp(low.counterKick, high.counterKick, u),
    numberScale: lerp(low.numberScale, high.numberScale, u),
  };
}

/** Réglage de l'impact pour ce contenu (graduation continue pour les pièces). */
export function impactFor(content: Content): ImpactPreset {
  switch (content.kind) {
    case 'coins':
      return mix(COINS_IMPACT.low, COINS_IMPACT.high, coinIntensity(content.amount.toNumber()));
    case 'treasure':
      return TREASURE_IMPACT;
    case 'doll':
      return DOLL_IMPACT;
    case 'trap':
      return TRAP_IMPACT;
    case 'empty':
      return EMPTY_IMPACT;
  }
}

/**
 * Graduation 0..1 d'un contenu révélé dans la Grande d'échelle `k` : les pièces se comparent à la même échelle que
 * celles d'une poupée normale (montant / k), une poupée selon sa note, le trésor au sommet ; piège et vide à 0.
 */
export function grandeGrade(content: Content, k: number): number {
  switch (content.kind) {
    case 'coins':
      return coinIntensity(content.amount.toNumber() / Math.max(1, k));
    case 'treasure':
      return 1;
    case 'doll':
      return lerp(
        GRANDE_FEEL.dollGrade.min,
        GRANDE_FEEL.dollGrade.max,
        (content.doll.note - 1) / Math.max(1, NOTES.length - 1),
      );
    default:
      return 0;
  }
}

/**
 * Réglage de la révélation d'un contenu de la Grande (`k` > 1) : au-dessus de celui d'une poupée normale, graduée par la
 * valeur, jamais au-dessus du trésor ordinaire (sauf le trésor de la Grande). Piège et vide gardent leur réglage habituel.
 */
export function grandeRevealPreset(content: Content, k: number): ImpactPreset {
  if (content.kind === 'treasure') return GRANDE_FEEL.treasure;
  if (content.kind !== 'coins' && content.kind !== 'doll') return impactFor(content);
  return mix(GRANDE_FEEL.reveal.low, GRANDE_FEEL.reveal.high, grandeGrade(content, k));
}

/** Taille (px) du texte « +N » d'un gain : suit la valeur (pièces graduées, trésor au sommet) ; `k` > 1 : dans la Grande. */
export function amountFontPx(content: Content, k = 1): number {
  const preset = k > 1 ? grandeRevealPreset(content, k) : impactFor(content);
  return Math.round(UI_SIZES.floatFont * preset.numberScale);
}

/**
 * Graduation 0..1 d'une cession au collectionneur : échelle logarithmique entre la cession la moins chère (couche 1) et la plus
 * chère (la dernière couche). Les cessions valent bien plus que les pièces d'une ouverture : elles ont leur propre échelle.
 */
export function cedeGrade(gain: number): number {
  const low = collectorGain(1).toNumber();
  const high = collectorGain(MAX_LAYER).toNumber();
  if (!(gain > low) || !(high > low)) return 0;
  return clamp01(Math.log(gain / low) / Math.log(high / low));
}

/** Réglage de l'impact d'une cession de graduation `grade` (0..1) : entre `SHELF_FX.cede.impact.low` et `.high`. */
export function cedeImpact(grade: number): ImpactPreset {
  return mix(SHELF_FX.cede.impact.low, SHELF_FX.cede.impact.high, clamp01(grade));
}

/** Nombre de pièces qui jaillissent d'une cession de graduation `grade` (0..1). */
export function cedeCoins(grade: number): number {
  return Math.round(lerp(SHELF_FX.cede.coinsMin, SHELF_FX.cede.coinsMax, clamp01(grade)));
}

/** Taille (px) du « +N » d'une cession de graduation `grade` : au-dessus de celui des pièces, jamais au-dessus du trésor. */
export function cedeFontPx(grade: number): number {
  return Math.round(UI_SIZES.floatFont * cedeImpact(grade).numberScale);
}

/** Nombre de disques dessinés pour ce contenu (0 si le contenu n'a pas de pièces). */
export function visibleCoins(content: Content): number {
  if (content.kind === 'treasure') return AMPLITUDES.maxTreasureCoins;
  if (content.kind !== 'coins') return 0;
  const wanted = Math.round(
    lerp(COIN_FLIGHT.visibleMin, COIN_FLIGHT.visibleMax, coinIntensity(content.amount.toNumber())),
  );
  return Math.max(1, Math.min(wanted, Math.floor(content.amount.toNumber())));
}
