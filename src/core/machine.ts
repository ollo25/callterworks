// Graphe de déclenchements de la machine et propagation d'un passage (pur, en ticks entiers).
// Une sortie déclenche le mécanisme de la case voisine s'il a une entrée de ce côté. Un mécanisme démarre
// quand toutes ses entrées sont arrivées (porte ET : la plus tardive) et déclenche ses sorties à
// début + durée. Il ne démarre qu'une fois par passage. Entre étages : sortie (mid, 0) côté N → entrée
// (mid, size−1) côté S de l'étage suivant, après un temps de chute fixe ; sortie du dernier étage → tâche.
// Le passage s'arrête quand la tâche est déclenchée : seuls les mécanismes démarrés jusque-là comptent.
import { MECHANISMS, type Dir, type MechanismId } from '../data/mechanisms.ts';
import { DELTA, entryCell, exitCell, inGrid, OPPOSITE, orientDir } from './grid.ts';
import type { Floor } from './state.ts';
import { floorFallTicks, mechanismTicks, taskFallTicks, triggerTicks } from './timing.ts';

/** Endroit où la réaction n'a pas pu entrer : case (x, y) (parfois hors grille), côté `side`. */
export interface BreakPoint {
  floor: number;
  x: number;
  y: number;
  side: Dir;
}

export type Target =
  | { kind: 'node'; node: number; input: number }
  | { kind: 'task' }
  | { kind: 'dead'; at: BreakPoint };

/** Un déclenchement : `delay` ticks après la sortie (0 entre cases voisines). */
export interface Link {
  target: Target;
  delay: number;
}

export interface OutputEdge extends Link {
  /** Côté de sortie (orientation réelle). */
  side: Dir;
}

export interface MachineNode {
  floor: number;
  x: number;
  y: number;
  id: MechanismId;
  duration: number;
  /** Côtés d'entrée (orientation réelle) : l'indice est celui de Target.input. */
  inputSides: Dir[];
  outputs: OutputEdge[];
}

export interface Machine {
  nodes: MachineNode[];
  /** Le déclencheur fixe, en haut. */
  trigger: Link;
}

const key = (x: number, y: number): string => `${x},${y}`;

export function compileMachine(floors: readonly Floor[]): Machine {
  const nodes: MachineNode[] = [];
  const byCell: Map<string, number>[] = floors.map(() => new Map());
  floors.forEach((floor, f) => {
    for (const m of floor.mechanisms) {
      const type = MECHANISMS[m.id];
      byCell[f]?.set(key(m.x, m.y), nodes.length);
      nodes.push({
        floor: f,
        x: m.x,
        y: m.y,
        id: m.id,
        duration: mechanismTicks(m.id),
        inputSides: type.inputs.map((d) => orientDir(d, m.rotation, m.mirror)),
        outputs: type.outputs.map((d) => ({
          side: orientDir(d, m.rotation, m.mirror),
          delay: 0,
          target: { kind: 'task' },
        })),
      });
    }
  });

  /** Mécanisme de la case (x, y) de l'étage f s'il accepte une entrée par le côté `side`. */
  const enter = (f: number, x: number, y: number, side: Dir): Target => {
    const floor = floors[f];
    const index =
      floor !== undefined && inGrid(floor, x, y) ? byCell[f]?.get(key(x, y)) : undefined;
    const input = index === undefined ? -1 : (nodes[index]?.inputSides.indexOf(side) ?? -1);
    if (index === undefined || input < 0) return { kind: 'dead', at: { floor: f, x, y, side } };
    return { kind: 'node', node: index, input };
  };

  /** Entrée d'un étage : la réaction entre par le côté S de la case d'entrée et, si cette case est vide,
   * tombe le long de la colonne centrale jusqu'au premier mécanisme (agrandir la grille ajoute une rangée
   * vide côté entrée sans casser la machine). */
  const floorEntry = (f: number): Target => {
    const entry = entryCell((floors[f] as Floor).size);
    for (let y = entry.y; y >= 0; y--) {
      if (byCell[f]?.has(key(entry.x, y)) === true) return enter(f, entry.x, y, 'S');
    }
    return { kind: 'dead', at: { floor: f, x: entry.x, y: entry.y, side: 'S' } };
  };

  /** Où mène la sortie de l'étage `after` (−1 = le déclencheur) : l'entrée du prochain étage qui a des
   * mécanismes, ou la tâche. Un étage vide est traversé directement par le tube, sans temps de plus. */
  const route = (after: number): Link => {
    let g = after + 1;
    while (g < floors.length && (floors[g] as Floor).mechanisms.length === 0) g++;
    if (g < floors.length) {
      return { target: floorEntry(g), delay: after < 0 ? triggerTicks() : floorFallTicks() };
    }
    return { target: { kind: 'task' }, delay: (after < 0 ? triggerTicks() : 0) + taskFallTicks() };
  };

  for (const node of nodes) {
    const floor = floors[node.floor] as Floor;
    const exit = exitCell(floor.size);
    for (const edge of node.outputs) {
      if (node.x === exit.x && node.y === exit.y && edge.side === 'N') {
        const next = route(node.floor);
        edge.target = next.target;
        edge.delay = next.delay;
      } else {
        const d = DELTA[edge.side];
        edge.target = enter(node.floor, node.x + d.dx, node.y + d.dy, OPPOSITE[edge.side]);
      }
    }
  }

  return { nodes, trigger: route(-1) };
}

/** Mécanisme démarré à ce tick du passage. */
export interface Fire {
  node: number;
  tick: number;
}

/** node = -1 : arrivée à la tâche finale. */
interface Arrival {
  node: number;
  input: number;
}

export interface PassageRun {
  readonly machine: Machine;
  /** Prochain tick à traiter (0 = le déclencheur part). */
  tick: number;
  readonly pending: Map<number, Arrival[]>;
  pendingCount: number;
  readonly arrived: boolean[][];
  readonly started: boolean[];
  readonly fires: Fire[];
  /** Tick où la tâche est déclenchée ; null tant qu'elle ne l'est pas. */
  taskTick: number | null;
}

function schedule(run: PassageRun, link: Link, from: number): void {
  const { target } = link;
  if (target.kind === 'dead') return;
  const at = from + link.delay;
  const arrival: Arrival =
    target.kind === 'task' ? { node: -1, input: 0 } : { node: target.node, input: target.input };
  const list = run.pending.get(at);
  if (list === undefined) run.pending.set(at, [arrival]);
  else list.push(arrival);
  run.pendingCount++;
}

export function startPassage(machine: Machine): PassageRun {
  const run: PassageRun = {
    machine,
    tick: 0,
    pending: new Map(),
    pendingCount: 0,
    arrived: machine.nodes.map((n) => n.inputSides.map(() => false)),
    started: machine.nodes.map(() => false),
    fires: [],
    taskTick: null,
  };
  schedule(run, machine.trigger, 0);
  return run;
}

/** Vrai quand la tâche est déclenchée et son tick traité, ou quand plus rien n'est en attente. */
export function isFinished(run: PassageRun): boolean {
  return run.pendingCount === 0 || (run.taskTick !== null && run.tick > run.taskTick);
}

/** Traite le tick courant et passe au suivant ; renvoie les mécanismes démarrés à ce tick. */
export function stepPassage(run: PassageRun): Fire[] {
  const t = run.tick;
  const fired: Fire[] = [];
  const list = run.pending.get(t);
  if (list !== undefined) {
    // La liste peut s'allonger pendant la boucle (sortie sans délai d'un mécanisme de durée nulle).
    for (let i = 0; i < list.length; i++) {
      const a = list[i] as Arrival;
      run.pendingCount--;
      if (a.node < 0) {
        run.taskTick ??= t;
        continue;
      }
      const node = run.machine.nodes[a.node] as MachineNode;
      const arrived = run.arrived[a.node] as boolean[];
      if (run.started[a.node] === true || arrived[a.input] === true) continue;
      arrived[a.input] = true;
      if (!arrived.every(Boolean)) continue;
      run.started[a.node] = true;
      const fire: Fire = { node: a.node, tick: t };
      run.fires.push(fire);
      fired.push(fire);
      for (const edge of node.outputs) schedule(run, edge, t + node.duration);
    }
    run.pending.delete(t);
  }
  run.tick = t + 1;
  return fired;
}

export interface PassageResult {
  /** La tâche finale est déclenchée. */
  reached: boolean;
  /** Durée de la chaîne en ticks (= tick où la tâche est déclenchée) ; null si non atteinte. */
  taskTick: number | null;
  /** taskTick si la tâche est atteinte, sinon le dernier tick traité + 1. */
  endTick: number;
  fires: Fire[];
  /** Nombre de mécanismes déclenchés. */
  length: number;
  /** Mécanismes déclenchés (dans l'ordre), pour leur niveau et leur compteur d'usage. */
  cells: { floor: number; x: number; y: number }[];
  /** Nombre de types de mécanismes différents. */
  kinds: number;
  /** Nombre de ticks où au moins 2 mécanismes se déclenchent ensemble. */
  comboTicks: number;
  /** Facteurs de score (≠ 1) des mécanismes déclenchés, un par exemplaire (cloches…). */
  scoreFactors: number[];
  /** Où la chaîne casse ; null si la tâche est atteinte. */
  broken: BreakPoint | null;
}

/** Résumé du passage en cours ou terminé. */
export function summarize(run: PassageRun): PassageResult {
  const { machine, fires, taskTick } = run;
  const types = new Set<MechanismId>();
  const perTick = new Map<number, number>();
  const scoreFactors: number[] = [];
  for (const f of fires) {
    const id = (machine.nodes[f.node] as MachineNode).id;
    types.add(id);
    if (MECHANISMS[id].scoreMultiplier !== 1) scoreFactors.push(MECHANISMS[id].scoreMultiplier);
    perTick.set(f.tick, (perTick.get(f.tick) ?? 0) + 1);
  }
  let comboTicks = 0;
  for (const n of perTick.values()) if (n >= 2) comboTicks++;
  const reached = taskTick !== null;
  return {
    reached,
    taskTick,
    endTick: taskTick ?? run.tick,
    fires: [...fires],
    length: fires.length,
    cells: fires.map((f) => {
      const n = machine.nodes[f.node] as MachineNode;
      return { floor: n.floor, x: n.x, y: n.y };
    }),
    kinds: types.size,
    comboTicks,
    scoreFactors,
    broken: reached ? null : findBreak(run),
  };
}

/** Première sortie qui ne mène nulle part (dans l'ordre des déclenchements), sinon la première porte
 * ET en attente d'une entrée, sinon le déclencheur lui-même. */
function findBreak(run: PassageRun): BreakPoint | null {
  const { machine, fires } = run;
  for (const f of fires) {
    for (const edge of (machine.nodes[f.node] as MachineNode).outputs) {
      if (edge.target.kind === 'dead') return edge.target.at;
    }
  }
  for (let i = 0; i < machine.nodes.length; i++) {
    const arrived = run.arrived[i] as boolean[];
    const missing = arrived.indexOf(false);
    if (run.started[i] !== true && missing >= 0 && arrived.some(Boolean)) {
      const node = machine.nodes[i] as MachineNode;
      return { floor: node.floor, x: node.x, y: node.y, side: node.inputSides[missing] as Dir };
    }
  }
  return machine.trigger.target.kind === 'dead' ? machine.trigger.target.at : null;
}

/** Joue un passage entier. */
export function runPassage(machine: Machine): PassageResult {
  const run = startPassage(machine);
  while (!isFinished(run)) stepPassage(run);
  return summarize(run);
}
