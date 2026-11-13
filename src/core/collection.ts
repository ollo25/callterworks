// Règles pures de l'étape 9 (fiche docs/mecaniques/etape-09.md) : poupées maudites (tirage et prix), vitrine des Superbes,
// collectionneur, copeaux. Aucun état ici : l'état est dans `Game` (core/game.ts), qui appelle ces fonctions.
import {
  COLLECTOR,
  COPEAUX,
  CURSE,
  MAX_LAYER,
  NOTES,
  VITRINE,
  type CurseMalus,
} from '../data/balance.ts';
import { baseValue, salePrice } from './doll.ts';
import { roundHalfUp, type Num } from './numbers.ts';
import { createRng, deriveSeed } from './rng.ts';

/** Note d'une Superbe (la plus haute). */
export const SUPERBE_NOTE = NOTES.length;

/** Un malus de maudite en cours : sa nature et le nombre de poupées posées qu'il dure encore. */
export interface ActiveMalus {
  readonly kind: CurseMalus;
  remaining: number;
}

/**
 * La poupée n° `index` du tapis arrive-t-elle maudite ? Flux à part (`CURSE.seedSalt`) : contenu, note et poupées intérieures
 * d'une graine ne changent pas. Deux nombres sont toujours tirés : `u` (maudite si `u < CURSE.share`) puis `u2` (le malus,
 * `⌊u2 × nombre d'outils possédés⌋` dans l'ordre fixe de `CURSE.malusOrder`). Renvoie le malus, ou null si elle ne l'est pas
 * (ou si aucun outil n'est possédé : aucun malus à porter).
 */
export function drawCurse(
  seed: number,
  index: number,
  tools: readonly CurseMalus[],
): CurseMalus | null {
  const rng = createRng(deriveSeed((seed ^ CURSE.seedSalt) >>> 0, index));
  const u = rng.next();
  const u2 = rng.next();
  if (u >= CURSE.share || tools.length === 0) return null;
  return tools[Math.floor(u2 * tools.length)] ?? null;
}

/** Prix de vente d'une maudite fermée : `CURSE.sellFactor` × le prix de sa couche et de sa note (arrondi). */
export function cursedSellPrice(layer: number, note: number): Num {
  return roundHalfUp(unroundedPrice(layer, note).mul(CURSE.sellFactor));
}

/** Prix de vente d'une poupée sortie d'une chaîne maudite : `CURSE.priceFactor` × son prix normal (arrondi). */
export function cursedChainPrice(layer: number, note: number): Num {
  return roundHalfUp(unroundedPrice(layer, note).mul(CURSE.priceFactor));
}

/** Le prix de la couche et de la note avant arrondi : le facteur de la malédiction s'y applique avant l'arrondi (Belle de couche 2 : 20,8 × 4 = 83). */
function unroundedPrice(layer: number, note: number): Num {
  return baseValue(layer).mul(NOTES[note - 1]?.factor ?? 0);
}

/** Nombre de cases de la vitrine : une par couche (1 à MAX_LAYER). */
export const VITRINE_CASES = MAX_LAYER;

/** Une vitrine vide : cinq cases, aucune pleine. */
export function emptyVitrine(): boolean[] {
  return Array.from({ length: VITRINE_CASES }, () => false);
}

/** Nombre de cases pleines. */
export function fullCases(vitrine: readonly boolean[]): number {
  return vitrine.filter(Boolean).length;
}

/** Les couches (1 à MAX_LAYER) dont la case est pleine, dans l'ordre. */
export function fullLayers(vitrine: readonly boolean[]): number[] {
  const out: number[] = [];
  vitrine.forEach((full, k) => {
    if (full) out.push(k + 1);
  });
  return out;
}

/** Copeaux de la vitrine : `perCase` par case pleine, plus `fullBonus` si les cinq sont pleines. */
export function vitrineCopeaux(vitrine: readonly boolean[]): number {
  const cases = fullCases(vitrine);
  return cases * VITRINE.perCase + (cases === VITRINE_CASES ? VITRINE.fullBonus : 0);
}

/**
 * Copeaux au recul (fiche §2) : ⌊√(pièces gagnées dans le monde / `COPEAUX.coinDivisor`)⌋ + ceux de la vitrine. Comptés et
 * affichés seulement : le recul n'est pas encore construit.
 */
export function copeauxAuRecul(earnedThisWorld: Num, vitrine: readonly boolean[]): number {
  return copeauxFromCoins(earnedThisWorld) + vitrineCopeaux(vitrine);
}

/** La part des copeaux qui vient des pièces gagnées. */
export function copeauxFromCoins(earnedThisWorld: Num): number {
  return earnedThisWorld.div(COPEAUX.coinDivisor).sqrt().floor().toNumber();
}

/** Gain d'une Superbe cédée au collectionneur : `COLLECTOR.mult` × le prix d'une Superbe de cette couche (arrondi), sans peinture ni malédiction. */
export function collectorGain(layer: number): Num {
  return roundHalfUp(salePrice(layer, SUPERBE_NOTE).mul(COLLECTOR.mult));
}

/**
 * La couche que veut le collectionneur à l'offre n° `offer` : tirage uniforme parmi les cases pleines, dans un flux à part
 * (`COLLECTOR.seedSalt`). null si la vitrine est vide.
 */
export function collectorLayer(
  seed: number,
  offer: number,
  vitrine: readonly boolean[],
): number | null {
  const layers = fullLayers(vitrine);
  if (layers.length === 0) return null;
  const u = createRng(deriveSeed((seed ^ COLLECTOR.seedSalt) >>> 0, offer)).next();
  return layers[Math.floor(u * layers.length)] ?? null;
}
