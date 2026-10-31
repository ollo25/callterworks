// Simulation à pas fixe (1 / TICKS_PER_SECOND). Mêmes règles que economy.ts : la propagation de
// core/machine.ts est jouée tick par tick (déclenche, crédite le score quand la tâche est atteinte,
// réarme, relance). SimState n'est pas sauvegardé : au chargement, un nouveau passage démarre.
import type { MechanismId } from '../data/mechanisms.ts';
import { boundedUses, passageScore } from './economy.ts';
import {
  compileMachine,
  isFinished,
  startPassage,
  stepPassage,
  summarize,
  type Machine,
  type MachineNode,
  type PassageRun,
} from './machine.ts';
import { num, type Num } from './numbers.ts';
import type { GameState } from './state.ts';
import { rearmTicks } from './timing.ts';

/** Un mécanisme se déclenche (lu par le rendu : éclairage, son). */
export interface FireEvent {
  floor: number;
  x: number;
  y: number;
  id: MechanismId;
  /** Tick absolu de la simulation (SimState.now). */
  tick: number;
}

/** Compteurs et file d'événements depuis createSim, lus par le son et le rendu. */
export interface SimEvents {
  /** Mécanismes déclenchés depuis le dernier vidage ; le consommateur vide la liste (length = 0). */
  fired: FireEvent[];
  /** Ticks absolus où la tâche a été déclenchée depuis le dernier vidage ; le consommateur vide la liste. */
  reached: number[];
  /** Passages dont la tâche a été atteinte (et payée). */
  completed: number;
  /** Valeur cumulée encaissée. */
  cashedValue: Num;
}

export interface SimState {
  /** Machine compilée ; null = à recompiler (après invalidateMachine). */
  machine: Machine | null;
  /** Passage en cours ; null = à démarrer. */
  run: PassageRun | null;
  /** Ticks écoulés dans le cycle courant (le premier tick d'un passage vaut 0). */
  cycleTick: number;
  /** Durée du cycle (chaîne + réarmement) une fois la chaîne terminée ; null tant qu'elle court. */
  cycleLength: number | null;
  /** La tâche de ce passage a déjà été payée. */
  paid: boolean;
  /** Ticks simulés depuis createSim. */
  now: number;
  events: SimEvents;
}

export function createSim(): SimState {
  return {
    machine: null,
    run: null,
    cycleTick: 0,
    cycleLength: null,
    paid: false,
    now: 0,
    events: { fired: [], reached: [], completed: 0, cashedValue: num(0) },
  };
}

/** À appeler après toute modification des étages ou des mécanismes : la machine est recompilée et le
 * passage repart du déclencheur. */
export function invalidateMachine(sim: SimState): void {
  sim.machine = null;
  sim.run = null;
  sim.cycleTick = 0;
  sim.cycleLength = null;
  sim.paid = false;
}

export function tick(state: GameState, sim: SimState): void {
  sim.machine ??= compileMachine(state.floors);
  if (sim.run === null) {
    sim.run = startPassage(sim.machine);
    sim.cycleTick = 0;
    sim.cycleLength = null;
    sim.paid = false;
  }
  const run = sim.run;

  if (sim.cycleLength === null) {
    for (const fire of stepPassage(run)) {
      const node = sim.machine.nodes[fire.node] as MachineNode;
      sim.events.fired.push({
        floor: node.floor,
        x: node.x,
        y: node.y,
        id: node.id,
        tick: sim.now,
      });
    }
    if (run.taskTick !== null && !sim.paid) {
      const summary = summarize(run);
      const score = passageScore(state, summary);
      state.coins = state.coins.add(score);
      // Chaque mécanisme déclenché gagne un usage (niveau à l'usage), après le paiement de ce passage.
      for (const cell of summary.cells) {
        const m = state.floors[cell.floor]?.mechanisms.find(
          (p) => p.x === cell.x && p.y === cell.y,
        );
        if (m !== undefined) m.uses = boundedUses(m.uses + 1);
      }
      sim.events.cashedValue = sim.events.cashedValue.add(score);
      sim.events.completed += 1;
      sim.events.reached.push(sim.now);
      sim.paid = true;
    }
    if (isFinished(run))
      sim.cycleLength = (run.taskTick ?? run.tick) + rearmTicks(state.rearmLevel);
  }

  sim.cycleTick += 1;
  sim.now += 1;
  if (sim.cycleLength !== null && sim.cycleTick >= sim.cycleLength) sim.run = null;
}
