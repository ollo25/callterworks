// Calendrier des animations (pur, sans Three.js) : à partir des événements de tick (mécanisme déclenché au
// tick t, tâche atteinte au tick t), donne l'avancement de chaque mécanisme à un instant continu T
// (en ticks, T = sim.now + alpha). Un mécanisme démarré au tick s avance de 0 à 1 entre T = s et
// T = s + durationTicks (exactement l'instant où ses sorties déclenchent le suivant), reste à 1, puis
// revient à 0 pendant rearmTicks à partir du tick où la tâche est atteinte.
import { clamp01, easeInOutCubic } from './easing.ts';

export interface PoseTiming {
  /** Durée du réarmement en ticks (core/timing.ts). */
  rearmTicks: number;
  /** Durée pendant laquelle la lampe reste allumée, et durée de la montée / de l'extinction (ticks). */
  lampLitTicks: number;
  lampRampTicks: number;
}

/** Avancement d'un mécanisme démarré au tick `start` à l'instant t, dans [0, 1]. */
function progressAt(t: number, start: number, duration: number): number {
  return clamp01((t - start) / duration);
}

export class PoseTracker {
  private readonly durations = new Map<string, number>();
  private readonly starts = new Map<string, number>();
  private readonly resets = new Map<string, number>();
  private lampAt: number | null = null;

  constructor(private readonly timing: PoseTiming) {}

  /** Déclare un mécanisme et sa durée en ticks (core/timing.ts). */
  register(key: string, durationTicks: number): void {
    this.durations.set(key, durationTicks);
  }

  /** Le mécanisme démarre au tick absolu `tick`. */
  fire(key: string, tick: number): void {
    this.starts.set(key, tick);
    this.resets.delete(key);
  }

  /** La tâche est déclenchée au tick `tick` : le réarmement commence pour tous les mécanismes démarrés. */
  reach(tick: number): void {
    for (const key of this.starts.keys()) if (!this.resets.has(key)) this.resets.set(key, tick);
    this.lampAt = tick;
  }

  /** Avancement du mécanisme à l'instant T, dans [0, 1]. 0 = au repos. */
  pose(key: string, T: number): number {
    const start = this.starts.get(key);
    const duration = this.durations.get(key);
    if (start === undefined || duration === undefined) return 0;
    const reset = this.resets.get(key);
    if (reset === undefined) return progressAt(T, start, duration);
    const r = clamp01((T - reset) / this.timing.rearmTicks);
    return progressAt(reset, start, duration) * (1 - easeInOutCubic(r));
  }

  /** Clés des mécanismes en mouvement (entre leur départ et départ + durée) à l'instant T. */
  active(T: number, out: string[] = []): string[] {
    out.length = 0;
    for (const [key, start] of this.starts) {
      const duration = this.durations.get(key);
      if (duration !== undefined && !this.resets.has(key) && T >= start && T < start + duration) {
        out.push(key);
      }
    }
    return out;
  }

  /** Allumage de la lampe à l'instant T, dans [0, 1] : monte, reste allumée, puis s'éteint. */
  lamp(T: number): number {
    if (this.lampAt === null) return 0;
    const { lampRampTicks: ramp, lampLitTicks: lit } = this.timing;
    const up = clamp01((T - this.lampAt) / ramp);
    const down = clamp01((T - (this.lampAt + lit)) / ramp);
    return up * (1 - down);
  }
}

/** Clé d'un mécanisme : « étage,x,y ». */
export function poseKey(floor: number, x: number, y: number): string {
  return `${floor},${x},${y}`;
}

/** Événement de tick « mécanisme déclenché » (sous-ensemble de FireEvent, core/tick.ts). */
export interface TimedFire {
  floor: number;
  x: number;
  y: number;
  tick: number;
}

/** Applique des événements de tick dans l'ordre chronologique : un déclenchement au tick t compte pour la
 * tâche atteinte au même tick t (il est appliqué avant elle). */
export function applyEvents(
  tracker: PoseTracker,
  fired: readonly TimedFire[],
  reached: readonly number[],
): void {
  let r = 0;
  for (const f of fired) {
    while (r < reached.length && (reached[r] as number) < f.tick)
      tracker.reach(reached[r++] as number);
    tracker.fire(poseKey(f.floor, f.x, f.y), f.tick);
  }
  while (r < reached.length) tracker.reach(reached[r++] as number);
}
