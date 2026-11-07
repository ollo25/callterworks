// Détecteur d'événements de sensation : lit la partie (jamais ne la modifie) et annonce les instants forts d'une
// action au moment exact où l'image les montre. Aucune dépendance à Three.js ni au DOM : le son s'y abonne sans
// toucher au rendu (voir `Juice.subscribe`). Un événement est annoncé une seule fois par phase.
//
// Catalogue (champs communs : `layer` = couche de la poupée qui s'ouvre) :
//   sell         vente commencée                         { gain }
//   openStart    ouverture commencée (début du tremblement) { stake: 0..1, selon la couche seulement }
//   impact       fin du tremblement, séparation          { content, intensity: 0..1 }
//   reveal       contenu montré (poupée, pièces, trésor, vide) { content, intensity }
//   emptyLand    le vide : la moitié haute retombe de travers { }
//   trap         le piège jaillit (au moment de la révélation)  { amount }
//   coinHit      une pièce arrive au compteur            { content, index, count, last, intensity }
//   coinsArrived la dernière pièce est arrivée           { content, intensity }
//   orderDelivered une commande est remplie (au début de la vente) { layer, gain, mult, golden }
//   orderLeft    le client est parti (délai écoulé, sans pénalité) { }
//   paint        la chaîne vient d'être peinte                { layer }
// Pour une chaîne peinte, `content` est le contenu obtenu (pièces et trésor déjà × 3).
import type { Content } from '../core/doll.ts';
import {
  openedContent,
  openingTimeline,
  phaseTime,
  readableSlot,
  type Game,
  type Phase,
} from '../core/game.ts';
import type { Num } from '../core/numbers.ts';
import { EMPTY_FX } from '../data/feel.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { intensityOf, stake, visibleCoins } from './grade.ts';
import { coinTimes } from './openingFx.ts';

export type FeelEvent =
  | { readonly type: 'sell'; readonly layer: number; readonly gain: Num }
  | {
      readonly type: 'orderDelivered';
      readonly layer: number;
      readonly gain: Num;
      readonly mult: number;
      readonly golden: boolean;
    }
  | { readonly type: 'orderLeft' }
  | { readonly type: 'paint'; readonly layer: number }
  | { readonly type: 'openStart'; readonly layer: number; readonly stake: number }
  | {
      readonly type: 'impact';
      readonly layer: number;
      readonly content: Content;
      readonly intensity: number;
    }
  | {
      readonly type: 'reveal';
      readonly layer: number;
      readonly content: Content;
      readonly intensity: number;
    }
  | { readonly type: 'emptyLand'; readonly layer: number }
  | { readonly type: 'trap'; readonly layer: number; readonly amount: Num }
  | {
      readonly type: 'coinHit';
      readonly layer: number;
      readonly content: Content;
      readonly index: number;
      readonly count: number;
      readonly last: boolean;
      readonly intensity: number;
    }
  | {
      readonly type: 'coinsArrived';
      readonly layer: number;
      readonly content: Content;
      readonly intensity: number;
    };

/** Pièces déjà arrivées au compteur pendant le vol (pour faire monter le compteur pièce par pièce). */
export interface CoinProgress {
  readonly arrived: number;
  readonly count: number;
  readonly amount: Num | null;
}

export interface FeelEvents {
  /**
   * À appeler une fois par image avec la fraction de tick `alpha`. Renvoie les événements nouveaux ; le tableau est
   * réutilisé à l'appel suivant (le copier pour le garder).
   */
  update(game: Game, alpha: number): readonly FeelEvent[];
  /** Avancement du vol des pièces de l'ouverture en cours (arrived = 0 hors vol). */
  progress(): CoinProgress;
}

interface Flags {
  start: boolean;
  impact: boolean;
  reveal: boolean;
  land: boolean;
  allArrived: boolean;
  hits: boolean[];
  arrived: number;
}

function freshFlags(): Flags {
  return {
    start: false,
    impact: false,
    reveal: false,
    land: false,
    allArrived: false,
    hits: [],
    arrived: 0,
  };
}

export function createFeelEvents(): FeelEvents {
  const out: FeelEvent[] = [];
  let current: Phase | null = null;
  let flags = freshFlags();
  let currentCount = 0;
  let currentAmount: Num | null = null;
  /** Compteurs de la partie déjà annoncés (null avant la première image : on n'annonce pas le passé). */
  let seenLeft: number | null = null;
  let seenPaints = 0;

  /** Annonce tout ce qui est échu à `t` ticks de la phase ; `done` = la phase est finie, on annonce le reste. */
  function scan(phase: Phase, t: number, done: boolean): void {
    if (phase.kind === 'selling') {
      if (!flags.start) {
        flags.start = true;
        out.push({ type: 'sell', layer: phase.slot.doll.layer, gain: phase.gain });
        if (phase.delivery !== null) {
          out.push({
            type: 'orderDelivered',
            layer: phase.slot.doll.layer,
            gain: phase.gain,
            mult: phase.delivery.mult,
            golden: phase.delivery.painted,
          });
        }
      }
      return;
    }
    if (phase.kind !== 'opening') return;
    const { layer } = phase.slot.doll;
    const content = openedContent(phase);
    const tl = openingTimeline(content.kind);
    const intensity = intensityOf(content);
    const revealAt = tl.shake + tl.split;

    if (!flags.start) {
      flags.start = true;
      out.push({ type: 'openStart', layer, stake: stake(layer) });
    }
    if (!flags.impact && (done || t >= tl.shake)) {
      flags.impact = true;
      out.push({ type: 'impact', layer, content, intensity });
    }
    if (!flags.reveal && (done || t >= revealAt)) {
      flags.reveal = true;
      out.push({ type: 'reveal', layer, content, intensity });
    }
    if (content.kind === 'empty') {
      if (!flags.land && (done || t - revealAt >= EMPTY_FX.dropSeconds * TICKS_PER_SECOND)) {
        flags.land = true;
        out.push({ type: 'emptyLand', layer });
      }
      return;
    }
    if (content.kind === 'trap') {
      if (!flags.land && (done || t >= revealAt)) {
        flags.land = true;
        out.push({ type: 'trap', layer, amount: content.amount });
      }
      return;
    }
    if (content.kind !== 'coins' && content.kind !== 'treasure') return;

    const count = visibleCoins(content);
    if (flags.hits.length !== count) flags.hits = new Array<boolean>(count).fill(false);
    currentCount = count;
    currentAmount = content.amount;
    for (let i = 0; i < count; i++) {
      if (flags.hits[i] === true) continue;
      if (!done && t - revealAt < coinTimes(content, i, count, tl).arrive) continue;
      flags.hits[i] = true;
      flags.arrived++;
      out.push({
        type: 'coinHit',
        layer,
        content,
        index: i,
        count,
        last: flags.arrived === count,
        intensity,
      });
    }
    if (!flags.allArrived && flags.arrived === count) {
      flags.allArrived = true;
      out.push({ type: 'coinsArrived', layer, content, intensity });
    }
  }

  return {
    update(game, alpha) {
      out.length = 0;
      if (seenLeft === null) {
        seenLeft = game.orders.left;
        seenPaints = game.paint.uses;
      }
      if (game.paint.uses > seenPaints) {
        seenPaints = game.paint.uses;
        const slot = readableSlot(game);
        out.push({ type: 'paint', layer: slot === null ? 0 : slot.doll.layer });
      }
      if (game.orders.left > seenLeft) {
        seenLeft = game.orders.left;
        out.push({ type: 'orderLeft' });
      }
      const phase = game.phase;
      if (phase !== current) {
        // La phase précédente est finie : on annonce ce qui n'a pas été vu entre deux images, puis on repart à zéro.
        if (current !== null) scan(current, Infinity, true);
        current = phase;
        flags = freshFlags();
        currentCount = 0;
        currentAmount = null;
      }
      if (phase.kind === 'selling' || phase.kind === 'opening') {
        scan(phase, phaseTime(phase, alpha), false);
      }
      return out;
    },
    progress(): CoinProgress {
      return { arrived: flags.arrived, count: currentCount, amount: currentAmount };
    },
  };
}
