// Graduation de la sensation : plus l'enjeu est grand, plus le retour est fort. Fonctions pures (sans Three.js),
// partagées par le rendu, l'interface et le détecteur d'événements. Les réglages sont dans data/feel.ts.
import { coinBounds, type Content } from '../core/doll.ts';
import { MAX_LAYER } from '../data/balance.ts';
import {
  COIN_FLIGHT,
  COINS_IMPACT,
  DOLL_IMPACT,
  EMPTY_IMPACT,
  GRADE,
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

/** Taille (px) du texte « +N » d'un gain : suit la valeur (pièces graduées, trésor au sommet). */
export function amountFontPx(content: Content): number {
  return Math.round(UI_SIZES.floatFont * impactFor(content).numberScale);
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
