// Poupée : modèle, prix et tirage déterministe (fiche docs/mecaniques/boucle-de-base.md §3).
import {
  COINS_RANGE,
  CONTENT_ODDS,
  DOLL_VALUE,
  MAX_LAYER,
  NOTES,
  TRAP,
  TREASURE_RANGE,
} from '../data/balance.ts';
import { DOLL_HEIGHT } from '../data/feel.ts';
import { num, roundHalfUp, type Num } from './numbers.ts';
import { createRng, deriveSeed, type Rng } from './rng.ts';

export type Content =
  | { readonly kind: 'doll'; readonly doll: Doll }
  | { readonly kind: 'coins'; readonly amount: Num }
  | { readonly kind: 'treasure'; readonly amount: Num }
  /** Piège : `amount` = amende nominale (ce qui est vraiment retiré ne dépasse jamais l'argent possédé). */
  | { readonly kind: 'trap'; readonly amount: Num }
  | { readonly kind: 'empty' };

export interface Doll {
  /** Couche, de 1 (livrée) à MAX_LAYER (le cœur). */
  readonly layer: number;
  /** Note visible, de 1 (la pire) à NOTES.length. Fixe le prix, pas le contenu. */
  readonly note: number;
  readonly content: Content;
}

export interface ContentOdds {
  readonly doll: number;
  readonly coins: number;
  readonly treasure: number;
  readonly trap: number;
  readonly empty: number;
}

/** Valeur de base de la couche : base × croissance^(couche − 1) (produits successifs, exacts). */
export function baseValue(layer: number): Num {
  let value = num(DOLL_VALUE.base);
  for (let l = 1; l < layer; l++) value = value.mul(DOLL_VALUE.growth);
  return value;
}

/** Prix de vente d'une poupée de cette couche et de cette note (1 à NOTES.length). */
export function salePrice(layer: number, note: number): Num {
  const noteSpec = NOTES[note - 1];
  if (noteSpec === undefined) throw new Error(`Note inconnue : ${note}`);
  return roundHalfUp(baseValue(layer).mul(noteSpec.factor));
}

/** Plage des pièces trouvées dans une poupée de cette couche (bornes incluses). */
export function coinBounds(layer: number): { min: Num; max: Num } {
  const base = baseValue(layer);
  return {
    min: roundHalfUp(base.mul(COINS_RANGE.min)),
    max: roundHalfUp(base.mul(COINS_RANGE.max)),
  };
}

/** Plage du trésor du cœur (bornes incluses). */
export function treasureBounds(): { min: Num; max: Num } {
  const base = baseValue(MAX_LAYER);
  return {
    min: roundHalfUp(base.mul(TREASURE_RANGE.min)),
    max: roundHalfUp(base.mul(TREASURE_RANGE.max)),
  };
}

/** Amende du piège dans une poupée de cette couche et de cette note : arrondi(TRAP.priceFactor × son prix de vente). */
export function trapFine(layer: number, note: number): Num {
  return roundHalfUp(salePrice(layer, note).mul(TRAP.priceFactor));
}

/** Hauteur affichée d'une poupée de cette couche (unités de la scène ; data/feel.ts). */
export function dollHeight(layer: number): number {
  return DOLL_HEIGHT.first * DOLL_HEIGHT.shrink ** (layer - 1);
}

/** Entier uniforme dans [min, max] en Decimal : min + plancher(tirage × (max − min + 1)). */
function drawAmount(rng: Rng, min: Num, max: Num): Num {
  return min.add(num(rng.next()).mul(max.sub(min).add(1)).floor());
}

/** Probabilités du contenu de cette couche (celles affichées ET celles du tirage). */
export function contentOdds(layer: number): ContentOdds {
  const odds = CONTENT_ODDS[layer - 1];
  if (odds === undefined) throw new Error(`Couche inconnue : ${layer}`);
  return odds;
}

/** Note tirée selon les poids de data/balance.ts (seuils cumulés, indices 1 à NOTES.length). */
export function drawNote(rng: Rng): number {
  const r = rng.next();
  let cumulative = 0;
  for (let i = 0; i < NOTES.length; i++) {
    cumulative += NOTES[i]!.weight;
    if (r < cumulative) return i + 1;
  }
  return NOTES.length;
}

/**
 * Contenu d'une poupée de cette couche et de cette note : type (seuils cumulés : poupée, pièces, trésor, piège, vide),
 * puis montant ou chaîne intérieure. La note ne sert qu'au montant du piège : elle ne coûte aucun tirage.
 */
export function drawContent(rng: Rng, layer: number, note: number): Content {
  const odds = contentOdds(layer);
  const r = rng.next();
  if (r < odds.doll) {
    const innerNote = drawNote(rng);
    return { kind: 'doll', doll: drawLayer(rng, layer + 1, innerNote) };
  }
  if (r < odds.doll + odds.coins) {
    const { min, max } = coinBounds(layer);
    return { kind: 'coins', amount: drawAmount(rng, min, max) };
  }
  if (r < odds.doll + odds.coins + odds.treasure) {
    const { min, max } = treasureBounds();
    return { kind: 'treasure', amount: drawAmount(rng, min, max) };
  }
  if (r < odds.doll + odds.coins + odds.treasure + odds.trap) {
    return { kind: 'trap', amount: trapFine(layer, note) };
  }
  return { kind: 'empty' };
}

function drawLayer(rng: Rng, layer: number, note: number): Doll {
  return { layer, note, content: drawContent(rng, layer, note) };
}

/** Chaîne complète de la poupée livrée n° `index` de la partie `seed` : note, puis contenu couche par couche. */
export function drawDoll(seed: number, index: number): Doll {
  const rng = createRng(deriveSeed(seed, index));
  const note = drawNote(rng);
  return drawLayer(rng, 1, note);
}
