// Détecteur d'événements de sensation : lit la partie (jamais ne la modifie) et annonce les instants forts d'une
// action au moment exact où l'image les montre. Aucune dépendance à Three.js ni au DOM : le son s'y abonne sans
// toucher au rendu (voir `Juice.subscribe`). Un événement est annoncé une seule fois par phase.
//
// Catalogue (champs communs : `layer` = couche de la poupée qui s'ouvre) :
//   sell         vente commencée                         { gain }
//   openStart    ouverture commencée (début du tremblement) { stake: 0..1, selon la couche seulement }
//   impact       fin du tremblement, séparation          { content, intensity: 0..1 }
//   reveal       contenu montré (poupée, pièces, trésor, vide) { content, intensity }
//   emptyLand    le vide : la moitié haute retombe de travers { painted, grande }
//   trap         le piège jaillit (au moment de la révélation)  { amount }
//   coinHit      une pièce arrive au compteur            { content, index, count, last, intensity }
//   coinsArrived la dernière pièce est arrivée           { content, intensity }
//   orderDelivered une commande est remplie (au début de la vente) { layer, gain, mult, golden }
//   orderLeft    le client est parti (délai écoulé, sans pénalité) { }
//   paint        la chaîne vient d'être peinte                { layer }
//   trapDisc     un disque quitte le compteur (piège)        { layer, index, count, last }
//   peek         la loupe vient de regarder dedans            { layer, content }
//   purchase     un article vient d'être acheté               { id, price }
//   orderStamp   la poupée livrée arrive sur la carte (fin de la vente) { layer, gain, mult, golden }
//   grandeBought une Grande vient d'être achetée (son d'achat, la-grande.md) { }
//   grandeLand   la Grande arrive sur le socle de jeu (fin de son glissement) { }
//   grandeTrophy la chaîne de la Grande est finie : ses moitiés partent en trophée { index }
//   shelve       une Superbe est rangée en vitrine : le glissé commence { layer, copeaux, completed, held }
//   shelveLand   elle arrive dans sa case (impact, « +1 copeau »)       { layer, copeaux, completed }
//   cede         une Superbe est cédée : la miniature éclate en pièces   { layer, gain, copeaux, grade, count }
//   cedeHit      une pièce de la cession arrive au compteur              { layer, index, count, last, grade, gain }
// openStart, impact et reveal portent `grande` : vrai si la poupée qui s'ouvre est (une couche de) une Grande ;
// reveal, coinHit et coinsArrived portent `k` : l'échelle de la chaîne (1 pour une poupée normale, 96 pour la première Grande).
// Pour une chaîne peinte, `content` est le contenu obtenu (pièces et trésor déjà × 3).
import type { Content } from '../core/doll.ts';
import {
  isGrande,
  openedContent,
  openingTimeline,
  phaseTime,
  readableSlot,
  type Game,
  type Phase,
} from '../core/game.ts';
import { num, type Num } from '../core/numbers.ts';
import { EMPTY_FX, SHELF_FX, TRAP_FX } from '../data/feel.ts';
import { nodeById } from '../data/tree.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { cedeCoins, cedeGrade, intensityOf, stake, visibleCoins } from './grade.ts';
import { cedeCoinTimes, coinTimes, trapDiscTimes } from './openingFx.ts';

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
  | { readonly type: 'paint'; readonly layer: number; readonly grande: boolean }
  | {
      readonly type: 'trapDisc';
      readonly layer: number;
      readonly index: number;
      readonly count: number;
      readonly last: boolean;
    }
  | {
      readonly type: 'peek';
      readonly layer: number;
      readonly grande: boolean;
      readonly content: Content;
    }
  | { readonly type: 'purchase'; readonly id: string; readonly price: Num }
  | {
      readonly type: 'orderStamp';
      readonly layer: number;
      readonly gain: Num;
      readonly mult: number;
      readonly golden: boolean;
    }
  | { readonly type: 'grandeBought' }
  | { readonly type: 'grandeLand' }
  | { readonly type: 'grandeTrophy'; readonly index: number }
  | {
      readonly type: 'openStart';
      readonly layer: number;
      readonly stake: number;
      readonly grande: boolean;
    }
  | {
      readonly type: 'impact';
      readonly layer: number;
      readonly grande: boolean;
      readonly content: Content;
      readonly intensity: number;
    }
  | {
      readonly type: 'reveal';
      readonly layer: number;
      readonly grande: boolean;
      readonly k: number;
      readonly content: Content;
      readonly intensity: number;
    }
  | {
      readonly type: 'emptyLand';
      readonly layer: number;
      readonly grande: boolean;
      readonly painted: boolean;
    }
  | {
      readonly type: 'trap';
      readonly layer: number;
      readonly grande: boolean;
      readonly amount: Num;
    }
  | {
      readonly type: 'coinHit';
      readonly layer: number;
      readonly k: number;
      readonly content: Content;
      readonly index: number;
      readonly count: number;
      readonly last: boolean;
      readonly intensity: number;
    }
  | {
      readonly type: 'coinsArrived';
      readonly layer: number;
      readonly k: number;
      readonly content: Content;
      readonly intensity: number;
    }
  | {
      readonly type: 'shelve';
      readonly layer: number;
      readonly copeaux: number;
      readonly completed: boolean;
      readonly held: boolean;
    }
  | {
      readonly type: 'shelveLand';
      readonly layer: number;
      readonly copeaux: number;
      readonly completed: boolean;
    }
  | {
      readonly type: 'cede';
      readonly layer: number;
      readonly gain: Num;
      readonly copeaux: number;
      readonly grade: number;
      readonly count: number;
    }
  | {
      readonly type: 'cedeHit';
      readonly layer: number;
      readonly index: number;
      readonly count: number;
      readonly last: boolean;
      readonly grade: number;
      readonly gain: Num;
    };

/** Une cession dont les pièces volent encore : montant versé, pièces déjà arrivées au compteur, nombre de pièces. */
export interface CedeProgress {
  readonly gain: Num;
  readonly arrived: number;
  readonly count: number;
}

/** Pièces déjà arrivées au compteur pendant le vol (pour faire monter le compteur pièce par pièce). */
export interface CoinProgress {
  readonly arrived: number;
  readonly count: number;
  readonly amount: Num | null;
  /** Piège : disques déjà partis du compteur et nombre de disques (0 hors piège). */
  readonly departed: number;
  readonly trapCount: number;
}

export interface FeelEvents {
  /**
   * À appeler une fois par image avec la fraction de tick `alpha`. Renvoie les événements nouveaux ; le tableau est
   * réutilisé à l'appel suivant (le copier pour le garder).
   */
  update(game: Game, alpha: number): readonly FeelEvent[];
  /** Avancement du vol des pièces de l'ouverture en cours (arrived = 0 hors vol). */
  progress(): CoinProgress;
  /** Cessions au collectionneur dont les pièces volent encore (le core a déjà versé le montant ; l'affichage le rattrape). */
  cedes(): readonly CedeProgress[];
}

interface Flags {
  start: boolean;
  impact: boolean;
  reveal: boolean;
  land: boolean;
  allArrived: boolean;
  hits: boolean[];
  arrived: number;
  stamped: boolean;
  discs: boolean[];
  departed: number;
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
    stamped: false,
    discs: [],
    departed: 0,
  };
}

/**
 * `hand` : 1 = la main de `game.phase` (défaut), 2 = la 2e main de « Deux mains » (`game.phase2`). Seule la main 1 annonce
 * les événements de la partie entière (loupe, achats, Grande, peinture, clients) : la main 2 n'annonce que sa propre phase.
 */
export function createFeelEvents(options: { hand?: 1 | 2 } = {}): FeelEvents {
  const second = options.hand === 2;
  const out: FeelEvent[] = [];
  let current: Phase | null = null;
  let flags = freshFlags();
  let currentCount = 0;
  let currentAmount: Num | null = null;
  let currentTrapCount = 0;
  /** Compteurs de la partie déjà annoncés (null avant la première image : on n'annonce pas le passé). */
  let seenLeft: number | null = null;
  let seenPaints = 0;
  let seenPurchases = 0;
  let seenGrande = 0;
  let seenPeek: string | null = null;
  /** Numéro de la dernière Grande vue posée sur l'établi (null avant la première image). */
  let seenLanded: number | null = null;
  /** Dernier événement de vitrine annoncé (`ShowcaseEvent.seq`), null avant la première image ; arrivées et cessions en cours. */
  let seenShowcase: number | null = null;
  const landings: { at: number; layer: number; copeaux: number; completed: boolean }[] = [];
  const flights: {
    start: number;
    layer: number;
    gain: Num;
    grade: number;
    count: number;
    hits: boolean[];
    arrived: number;
  }[] = [];
  const cedeProgress: CedeProgress[] = [];

  /**
   * Rangements et cessions de la vitrine (journal du core) : l'événement part au tick de l'action ; l'arrivée dans la case
   * (`shelveLand`) et chaque pièce de la cession (`cedeHit`) sont annoncées à l'instant où l'image les montre (même calendrier
   * que le rendu : `shelvePose`, `cedeCoinTimes`).
   */
  function scanShowcase(game: Game, alpha: number): void {
    const now = (game.tick + alpha) / TICKS_PER_SECOND;
    if (seenShowcase === null) seenShowcase = game.showcaseSeq; // on n'annonce pas le passé
    for (const entry of game.showcaseLog) {
      if (entry.seq <= seenShowcase) continue;
      seenShowcase = entry.seq;
      const start = entry.tick / TICKS_PER_SECOND;
      if (entry.kind === 'store') {
        out.push({
          type: 'shelve',
          layer: entry.layer,
          copeaux: entry.copeaux,
          completed: entry.completed,
          held: entry.held,
        });
        landings.push({
          at: start + SHELF_FX.glideSeconds,
          layer: entry.layer,
          copeaux: entry.copeaux,
          completed: entry.completed,
        });
      } else if (entry.gain !== null) {
        const grade = cedeGrade(entry.gain.toNumber());
        const count = cedeCoins(grade);
        out.push({
          type: 'cede',
          layer: entry.layer,
          gain: entry.gain,
          copeaux: entry.copeaux,
          grade,
          count,
        });
        flights.push({
          start,
          layer: entry.layer,
          gain: entry.gain,
          grade,
          count,
          hits: new Array<boolean>(count).fill(false),
          arrived: 0,
        });
      }
    }
    for (let i = landings.length - 1; i >= 0; i--) {
      const landing = landings[i]!;
      if (now < landing.at) continue;
      landings.splice(i, 1);
      out.push({
        type: 'shelveLand',
        layer: landing.layer,
        copeaux: landing.copeaux,
        completed: landing.completed,
      });
    }
    cedeProgress.length = 0;
    for (let f = flights.length - 1; f >= 0; f--) {
      const flight = flights[f]!;
      for (let i = 0; i < flight.count; i++) {
        if (flight.hits[i] === true) continue;
        if (now - flight.start < cedeCoinTimes(i, flight.count).arrive) continue;
        flight.hits[i] = true;
        flight.arrived++;
        out.push({
          type: 'cedeHit',
          layer: flight.layer,
          index: i,
          count: flight.count,
          last: flight.arrived === flight.count,
          grade: flight.grade,
          gain: flight.gain,
        });
      }
      if (flight.arrived >= flight.count) flights.splice(f, 1);
      else cedeProgress.push({ gain: flight.gain, arrived: flight.arrived, count: flight.count });
    }
  }

  /** Annonce tout ce qui est échu à `t` ticks de la phase ; `done` = la phase est finie, on annonce le reste. */
  function scan(phase: Phase, t: number, done: boolean): void {
    if (phase.kind === 'selling') {
      if (phase.delivery !== null && !flags.stamped && (done || t >= phase.duration)) {
        flags.stamped = true;
        out.push({
          type: 'orderStamp',
          layer: phase.slot.doll.layer,
          gain: phase.gain,
          mult: phase.delivery.mult,
          golden: phase.delivery.painted,
        });
      }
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
    const grande = isGrande(phase.slot);
    const k = phase.slot.scale === undefined ? 1 : phase.slot.scale.toNumber();
    const content = openedContent(phase);
    const tl = openingTimeline(content.kind);
    const intensity = intensityOf(content);
    const revealAt = tl.shake + tl.split;

    if (!flags.start) {
      flags.start = true;
      out.push({ type: 'openStart', layer, stake: stake(layer), grande });
    }
    if (!flags.impact && (done || t >= tl.shake)) {
      flags.impact = true;
      out.push({ type: 'impact', layer, grande, content, intensity });
    }
    if (!flags.reveal && (done || t >= revealAt)) {
      flags.reveal = true;
      out.push({ type: 'reveal', layer, grande, k, content, intensity });
    }
    if (content.kind === 'empty') {
      if (!flags.land && (done || t - revealAt >= EMPTY_FX.dropSeconds * TICKS_PER_SECOND)) {
        flags.land = true;
        out.push({ type: 'emptyLand', layer, grande, painted: phase.painted });
      }
      return;
    }
    if (content.kind === 'trap') {
      if (!flags.land && (done || t >= revealAt)) {
        flags.land = true;
        out.push({ type: 'trap', layer, grande, amount: content.amount });
      }
      // Chaque disque qui quitte le compteur est annoncé à son départ (le compteur « paie » disque par disque).
      const discs = TRAP_FX.discs;
      currentTrapCount = discs;
      if (flags.discs.length !== discs) flags.discs = new Array<boolean>(discs).fill(false);
      for (let i = 0; i < discs; i++) {
        if (flags.discs[i] === true) continue;
        if (!done && t - revealAt < trapDiscTimes(i, discs, tl).depart) continue;
        flags.discs[i] = true;
        flags.departed++;
        out.push({
          type: 'trapDisc',
          layer,
          index: i,
          count: discs,
          last: flags.departed === discs,
        });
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
        k,
        content,
        index: i,
        count,
        last: flags.arrived === count,
        intensity,
      });
    }
    if (!flags.allArrived && flags.arrived === count) {
      flags.allArrived = true;
      out.push({ type: 'coinsArrived', layer, k, content, intensity });
    }
  }

  /** Annonce ce qui est échu pour la phase de cette main (les événements de la partie sont traités avant, par la main 1). */
  function updatePhase(game: Game, alpha: number): readonly FeelEvent[] {
    const phase = second ? game.phase2 : game.phase;
    if (phase !== current) {
      // La phase précédente est finie : on annonce ce qui n'a pas été vu entre deux images, puis on repart à zéro.
      if (current !== null) scan(current, Infinity, true);
      // La chaîne de la Grande est finie quand sa dernière vente ou ouverture (sans poupée dedans) est finie.
      if (
        current !== null &&
        current.kind !== 'idle' &&
        isGrande(current.slot) &&
        (current.kind === 'selling' || current.slot.doll.content.kind !== 'doll')
      ) {
        out.push({ type: 'grandeTrophy', index: game.grande.bought - 1 });
      }
      current = phase;
      flags = freshFlags();
      currentCount = 0;
      currentAmount = null;
      currentTrapCount = 0;
    }
    if (phase.kind === 'selling' || phase.kind === 'opening') {
      scan(phase, phaseTime(phase, alpha), false);
    }
    return out;
  }

  return {
    update(game, alpha) {
      out.length = 0;
      if (second) return updatePhase(game, alpha);
      if (seenLeft === null) {
        seenLeft = game.orders.left;
        seenPaints = game.paint.uses;
        seenPurchases = game.purchased.length;
        seenGrande = game.grande.bought;
        seenPeek = game.peekedKey;
      }
      if (game.peekedKey !== seenPeek) {
        seenPeek = game.peekedKey;
        const slot = readableSlot(game);
        if (game.peekedKey !== null && slot !== null) {
          out.push({
            type: 'peek',
            layer: slot.doll.layer,
            grande: isGrande(slot),
            content: slot.doll.content,
          });
        }
      }
      // La Grande touche le socle de jeu à la fin de son glissement : elle apparaît alors parmi les poupées posées.
      const landed = game.table.find((p) => isGrande(p.slot) && p.slot.doll.layer === 1);
      const landedIndex = landed === undefined ? 0 : landed.slot.index;
      if (seenLanded === null) seenLanded = landedIndex;
      if (landedIndex !== 0 && landedIndex !== seenLanded) out.push({ type: 'grandeLand' });
      seenLanded = landedIndex;
      while (game.purchased.length > seenPurchases) {
        const id = game.purchased[seenPurchases++]!;
        const node = nodeById(id);
        out.push({ type: 'purchase', id, price: num(node === undefined ? 0 : node.price) });
      }
      if (game.grande.bought > seenGrande) {
        seenGrande = game.grande.bought;
        out.push({ type: 'grandeBought' });
      }
      if (game.paint.uses > seenPaints) {
        seenPaints = game.paint.uses;
        const slot = readableSlot(game);
        out.push({
          type: 'paint',
          layer: slot === null ? 0 : slot.doll.layer,
          grande: slot !== null && isGrande(slot),
        });
      }
      if (game.orders.left > seenLeft) {
        seenLeft = game.orders.left;
        out.push({ type: 'orderLeft' });
      }
      scanShowcase(game, alpha);
      return updatePhase(game, alpha);
    },
    cedes: () => (second ? [] : cedeProgress),
    progress(): CoinProgress {
      return {
        arrived: flags.arrived,
        count: currentCount,
        amount: currentAmount,
        departed: flags.departed,
        trapCount: currentTrapCount,
      };
    },
  };
}
