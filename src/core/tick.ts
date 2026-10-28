// Simulation à pas fixe (1 / TICKS_PER_SECOND). Mêmes règles que economy.ts, bille par bille.
// SimState n'est pas sauvegardé : au chargement, toutes les billes repartent du distributeur.
import { BONUS_BALLS_MAX, TICKS_PER_SECOND } from '../data/balance.ts';
import { MATERIALS } from '../data/materials.ts';
import { liftCapacity, pieceCapacity } from './economy.ts';
import { DEFAULT_KINEMATICS, segmentDuration, tripSegments, type Kinematics } from './motion.ts';
import { num, type Num } from './numbers.ts';
import { compileFloor, type Route } from './route.ts';
import type { GameState } from './state.ts';

const DT = 1 / TICKS_PER_SECOND;
/** Tolérance d'arrondi flottant : 10 × 0,1 donne 0,999…9, qui doit compter comme 1 crédit. */
const CREDIT_EPSILON = 1e-9;

function hasCredit(credit: number): boolean {
  return credit >= 1 - CREDIT_EPSILON;
}

export interface SimBall {
  /** Position sur le trajet de motion.ts : partie entière = segment (case ou chute), décimale = fraction faite. */
  distance: number;
  /** Indice du prochain segment dont les effets n'ont pas encore été appliqués. */
  nextCell: number;
  value: Num;
  /** false = copie créée par un diviseur (supprimée en haut de l'ascenseur). */
  owned: boolean;
  /** Bille lâchée au clic (ou copie d'une telle bille) : encaissée puis retirée au collecteur, sans
   * passer par l'ascenseur. */
  bonus: boolean;
  /** Présentation seulement (aucun effet sur l'économie) : -1 = bille d'origine d'un diviseur, +1 = sa
   * copie, 0 = jamais séparée. Le rendu écarte les deux billes de part et d'autre du trajet. */
  lane: -1 | 0 | 1;
}

/** Compteurs cumulés depuis createSim, lus par le son et le rendu (différence d'une image à l'autre). */
export interface SimEvents {
  /** Billes arrivées au collecteur (encaissées). */
  cashed: number;
  /** Passages dans une pièce à effet (anneau, diviseur…). */
  hits: number;
  /** Atterrissages après une chute (entrée d'étage, goulotte). */
  landings: number;
  /** Valeur cumulée encaissée au collecteur (le rendu en affiche la variation). */
  cashedValue: Num;
  /** Passages avec effet par segment du trajet courant (mêmes indices que Trip.cells) ; repart de zéro
   * quand le trajet est recompilé. */
  cellHits: number[];
}

export interface Cell {
  valueFactor: number;
  /** Billes en sortie pour une bille entrée (entier). */
  ballFactor: number;
  /** Billes/s qui reçoivent les effets de la case (le surplus passe sans effet) ; null = aucune limite. */
  capacity: number | null;
  /** Événement compté quand une bille entre dans la case (pour le son). */
  event: 'hit' | 'landing' | null;
}

export interface Trip {
  /** Une entrée par segment de tripSegments (chute = case sans effet), de floors[0] vers le bas. */
  cells: Cell[];
  /** Durée de chaque segment, en secondes. */
  durations: number[];
  /** Durée d'un trajet complet, en secondes. Réserve de passages d'une case à capacité = capacité × durée :
   * les billes arrivent en groupes (une par tour de tour), la réserve se remplit entre deux groupes et le
   * débit moyen à bonus reste min(débit, capacité), quelle que soit la dispersion. */
  duration: number;
  /** Crédit de passage par case (utilisé seulement si capacity ≠ null). */
  credit: number[];
}

export interface SimState {
  /** Billes en train de rouler. */
  balls: SimBall[];
  /** Billes arrivées en bas, dans l'ordre d'arrivée. */
  liftQueue: SimBall[];
  liftCredit: number;
  /** Trajet compilé ; null = à recompiler (après invalidateRoutes). */
  trip: Trip | null;
  /** Vitesse de roulement et gravité (DEFAULT_KINEMATICS hors mode debug). */
  kinematics: Kinematics;
  events: SimEvents;
}

const EMPTY_CELL: Cell = { valueFactor: 1, ballFactor: 1, capacity: null, event: null };

function stepCell(state: GameState, route: Route, index: number): Cell {
  const step = route.complete ? route.steps[index] : undefined;
  if (step === undefined) return EMPTY_CELL;
  const cell: Cell = { valueFactor: 1, ballFactor: 1, capacity: null, event: null };
  for (const effect of step.effects) {
    switch (effect.kind) {
      case 'multiplyValue':
        cell.valueFactor *= effect.factor;
        break;
      case 'multiplyBalls':
        if (!Number.isInteger(effect.factor)) {
          throw new Error(`multiplyBalls non entier : ${effect.factor}`);
        }
        cell.ballFactor *= effect.factor;
        break;
      // Ignoré : la charge de l'ascenseur est le nombre réel de billes (copies comprises),
      // ce qui donne le même diviseur que la formule de economy.ts.
      case 'multiplyLiftLoad':
        break;
      case 'capacity':
        cell.capacity = Math.min(
          cell.capacity ?? Infinity,
          pieceCapacity(state, step.pieceId, effect.ballsPerSecond),
        );
        break;
      case 'collect':
        break;
    }
  }
  if (cell.valueFactor !== 1 || cell.ballFactor !== 1) cell.event = 'hit';
  return cell;
}

function compileTrip(state: GameState, k: Kinematics): Trip {
  const routes = state.floors.map((floor) => compileFloor(floor));
  const cells: Cell[] = [];
  const durations: number[] = [];
  let afterDrop = false;
  for (const segment of tripSegments(state.floors)) {
    const route = segment.kind === 'roll' ? routes[segment.floor] : undefined;
    let cell =
      segment.kind === 'roll' && route !== undefined
        ? stepCell(state, route, segment.index)
        : EMPTY_CELL;
    if (afterDrop && cell.event === null) cell = { ...cell, event: 'landing' };
    afterDrop = segment.kind === 'drop';
    cells.push(cell);
    durations.push(segmentDuration(segment, k));
  }
  return {
    cells,
    durations,
    duration: durations.reduce((a, b) => a + b, 0),
    credit: cells.map(() => 0),
  };
}

function newBall(): SimBall {
  return {
    distance: 0,
    nextCell: 0,
    value: num(MATERIALS.bronze.value),
    owned: true,
    bonus: false,
    lane: 0,
  };
}

/** Plafond du crédit non utilisé : max(1, débit × dt). Appliqué en fin de tick, après les passages,
 * sinon le crédit tronqué est perdu (ex. 6/s : 0,9 + 0,3 plafonné à 1 → 5 billes/s au lieu de 6). */
function creditCap(perSecond: number): number {
  return Math.max(1, perSecond * DT);
}

export function createSim(state: GameState, kinematics: Kinematics = DEFAULT_KINEMATICS): SimState {
  const sim: SimState = {
    balls: [],
    liftQueue: [],
    liftCredit: 0,
    trip: null,
    kinematics,
    events: { cashed: 0, hits: 0, landings: 0, cashedValue: num(0), cellHits: [] },
  };
  for (let i = 0; i < state.balls; i++) sim.balls.push(newBall());
  return sim;
}

/** Billes bonus en jeu (copies comprises). */
export function bonusInPlay(sim: SimState): number {
  let n = 0;
  for (const b of sim.balls) if (b.bonus) n++;
  return n;
}

/** Clic du joueur : lâche une bille bonus au distributeur (un seul trajet, puis retirée au collecteur).
 * Refusé (false) si BONUS_BALLS_MAX billes bonus sont déjà en jeu. */
export function dropBall(sim: SimState): boolean {
  if (bonusInPlay(sim) >= BONUS_BALLS_MAX) return false;
  sim.balls.push({ ...newBall(), owned: false, bonus: true });
  return true;
}

/** À appeler après toute modification d'étage. */
export function invalidateRoutes(sim: SimState): void {
  sim.trip = null;
}

function ensureTrip(state: GameState, sim: SimState): Trip {
  if (sim.trip !== null) return sim.trip;
  const trip = compileTrip(state, sim.kinematics);
  sim.trip = trip;
  sim.events.cellHits = trip.cells.map(() => 0);
  // Les billes gardent leur distance ; celles au-delà du nouveau trajet passent dans la file.
  const kept: SimBall[] = [];
  for (const ball of sim.balls) {
    if (ball.distance < trip.cells.length) kept.push(ball);
    else if (!ball.bonus) sim.liftQueue.push(ball);
  }
  sim.balls = kept;
  return trip;
}

/** Ajoute ou retire des billes owned pour coller à state.balls. */
function syncOwned(state: GameState, sim: SimState): void {
  let owned = 0;
  for (const b of sim.balls) if (b.owned) owned++;
  for (const b of sim.liftQueue) if (b.owned) owned++;
  for (; owned < state.balls; owned++) sim.balls.push(newBall());
  if (owned > state.balls) {
    // Retrait (pas encore utilisé par le jeu) : d'abord dans la file, puis sur le trajet.
    for (const list of [sim.liftQueue, sim.balls]) {
      for (let i = list.length - 1; i >= 0 && owned > state.balls; i--) {
        if (list[i]?.owned) {
          list.splice(i, 1);
          owned--;
        }
      }
    }
  }
}

interface Work {
  ball: SimBall;
  /** Temps de déplacement restant pendant ce tick, en secondes. */
  time: number;
}

/** Fait avancer une bille de job.time secondes ; renvoie true si elle reste sur le trajet. */
function advance(state: GameState, sim: SimState, trip: Trip, job: Work, work: Work[]): boolean {
  const { ball } = job;
  const length = trip.cells.length;
  let time = job.time;
  for (;;) {
    // Effets du segment où la bille entre.
    while (ball.nextCell < length && ball.nextCell <= ball.distance) {
      const i = ball.nextCell;
      const cell = trip.cells[i] ?? EMPTY_CELL;
      if (cell.capacity !== null) {
        const credit = trip.credit[i] ?? 0;
        if (!hasCredit(credit)) {
          // Débordement : capacité épuisée, la bille passe sans les effets de la case.
          ball.nextCell = i + 1;
          continue;
        }
        trip.credit[i] = credit - 1;
      }
      if (cell.event === 'hit') {
        sim.events.hits++;
        sim.events.cellHits[i] = (sim.events.cellHits[i] ?? 0) + 1;
      } else if (cell.event === 'landing') sim.events.landings++;
      if (cell.valueFactor !== 1) ball.value = ball.value.mul(cell.valueFactor);
      ball.nextCell = i + 1;
      if (cell.ballFactor > 1) ball.lane = -1;
      for (let k = 1; k < cell.ballFactor; k++) {
        const copy: SimBall = {
          distance: i,
          nextCell: i + 1,
          value: ball.value,
          owned: false,
          bonus: ball.bonus,
          lane: 1,
        };
        work.push({ ball: copy, time });
      }
    }
    if (ball.distance < length) {
      const s = Math.floor(ball.distance);
      const duration = trip.durations[s] ?? 0;
      const left = (s + 1 - ball.distance) * duration;
      if (time < left) {
        ball.distance += time / duration;
        return true;
      }
      time -= left;
      ball.distance = s + 1;
      continue;
    }
    // Arrivée en bas : encaissement, puis ascenseur (instantané s'il a du crédit et personne devant).
    // Une bille bonus est retirée ici.
    state.coins = state.coins.add(ball.value);
    sim.events.cashed++;
    sim.events.cashedValue = sim.events.cashedValue.add(ball.value);
    if (ball.bonus) return false;
    if (sim.liftQueue.length > 0 || !hasCredit(sim.liftCredit)) {
      sim.liftQueue.push(ball);
      return false;
    }
    sim.liftCredit -= 1;
    if (!ball.owned) return false;
    Object.assign(ball, newBall());
  }
}

/** Avance d'un pas (1 / TICKS_PER_SECOND) et ajoute l'argent encaissé à state.coins. */
export function tick(state: GameState, sim: SimState): void {
  const trip = ensureTrip(state, sim);
  syncOwned(state, sim);
  const work: Work[] = sim.balls.map((ball) => ({ ball, time: DT }));

  // Crédit += débit × dt ; un passage coûte 1.
  const liftRate = liftCapacity(state.liftLevel);
  sim.liftCredit += liftRate * DT;
  trip.cells.forEach((cell, i) => {
    if (cell.capacity !== null) trip.credit[i] = (trip.credit[i] ?? 0) + cell.capacity * DT;
  });

  // Haut de l'ascenseur : une bille owned repart aussitôt, une copie disparaît.
  while (sim.liftQueue.length > 0 && hasCredit(sim.liftCredit)) {
    const ball = sim.liftQueue.shift();
    sim.liftCredit -= 1;
    if (ball?.owned) {
      Object.assign(ball, newBall());
      work.push({ ball, time: DT });
    }
  }

  const rolling: SimBall[] = [];
  for (let i = 0; i < work.length; i++) {
    const job = work[i];
    if (job !== undefined && advance(state, sim, trip, job, work)) rolling.push(job.ball);
  }
  sim.balls = rolling;

  sim.liftCredit = Math.min(sim.liftCredit, creditCap(liftRate));
  trip.cells.forEach((cell, i) => {
    if (cell.capacity !== null) {
      trip.credit[i] = Math.min(
        trip.credit[i] ?? 0,
        Math.max(creditCap(cell.capacity), cell.capacity * trip.duration),
      );
    }
  });
}
