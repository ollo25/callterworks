// Effets de valeur (étape 17) : chiffre flottant au passage d'une pièce à effet et au collecteur.
// Lit seulement sim.events (compteurs cumulés) ; un seul chiffre par case et par FLOATERS.minIntervalSeconds,
// un seul chiffre « encaissé » par intervalle (somme des billes arrivées), jamais un par bille.
import { FLOATERS } from '../data/graphics.ts';
import { formatNum, num, type Num } from '../core/numbers.ts';
import type { Cell, SimState, Trip } from '../core/tick.ts';
import type { Floaters, FloaterKind } from '../ui/floaters.ts';
import { samplePath, type TowerPath, type Vec3 } from './path.ts';

/** Hauteur (cases) au-dessus du trajet où le chiffre apparaît. */
const POP_HEIGHT = 0.5;
/** Hauteur ajoutée (cases) aux cases d'indice impair : deux chiffres de cases voisines ne se recouvrent pas. */
const POP_STAGGER = 0.4;

function decimal(x: number): string {
  return String(Math.round(x * 100) / 100).replace('.', ',');
}

/** Texte de l'effet réel de la case, tiré de ses données (jamais écrit en dur par pièce). */
function labelOf(cell: Cell): { text: string; kind: FloaterKind } {
  const parts: string[] = [];
  if (cell.ballFactor > 1) parts.push(`${cell.ballFactor} billes`);
  if (cell.valueFactor !== 1) parts.push(`×${decimal(cell.valueFactor)}`);
  return { text: parts.join(' '), kind: cell.ballFactor > 1 ? 'split' : 'gain' };
}

export class ValueEffects {
  private trip: Trip | null = null;
  private seen: number[] = [];
  private lastPop: number[] = [];
  private labels: { text: string; kind: FloaterKind }[] = [];
  private cashSeen: Num = num(0);
  private lastCash = -Infinity;
  private readonly point: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly screen = { x: 0, y: 0 };

  constructor(
    private readonly floaters: Floaters,
    private readonly project: (
      x: number,
      y: number,
      z: number,
      out: { x: number; y: number },
    ) => boolean,
  ) {}

  /** `visible` false (vue d'édition) : rien n'est affiché, les compteurs avancent pour ne pas rejouer le retard. */
  update(sim: SimState, path: TowerPath, seconds: number, visible: boolean): void {
    if (sim.trip !== this.trip) {
      // Trajet recompilé : les compteurs de cases repartent de zéro.
      this.trip = sim.trip;
      this.seen = sim.events.cellHits.map(() => 0);
      this.lastPop = sim.events.cellHits.map(() => -Infinity);
      this.labels = (sim.trip?.cells ?? []).map(labelOf);
    }
    const hits = sim.events.cellHits;
    if (!visible) {
      this.floaters.clear();
      for (let i = 0; i < hits.length; i++) this.seen[i] = hits[i] ?? 0;
      this.cashSeen = sim.events.cashedValue;
      return;
    }
    for (let i = 0; i < hits.length; i++) {
      const count = hits[i] ?? 0;
      if (count === (this.seen[i] ?? 0)) continue;
      if (seconds - (this.lastPop[i] ?? -Infinity) < FLOATERS.minIntervalSeconds) continue;
      this.seen[i] = count;
      this.lastPop[i] = seconds;
      const label = this.labels[i];
      if (label === undefined || label.text === '') continue;
      samplePath(path, i + 0.5, this.point);
      this.pop(
        `c${i}`,
        this.point.x,
        this.point.y + POP_HEIGHT + (i % 2) * POP_STAGGER,
        this.point.z,
        label.text,
        label.kind,
      );
    }

    if (seconds - this.lastCash >= FLOATERS.minIntervalSeconds) {
      const total = sim.events.cashedValue;
      if (total.gt(this.cashSeen)) {
        const c = path.collector;
        this.pop(
          'cash',
          c.x,
          c.y + POP_HEIGHT,
          c.z,
          `+${formatNum(total.sub(this.cashSeen))}`,
          'cash',
        );
        this.cashSeen = total;
        this.lastCash = seconds;
      }
    }
  }

  private pop(key: string, x: number, y: number, z: number, text: string, kind: FloaterKind): void {
    if (this.project(x, y, z, this.screen))
      this.floaters.spawn(key, this.screen.x, this.screen.y, text, kind);
  }
}
