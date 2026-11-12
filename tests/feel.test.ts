import { describe, expect, it } from 'vitest';
import { coinBounds, type Content, type Doll } from '../src/core/doll.ts';
import { createGame, openingTimeline, step, ticksFor, type Game } from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { MAX_LAYER } from '../src/data/balance.ts';
import {
  AMPLITUDES,
  COIN_FLIGHT,
  EMPTY_FX,
  TRAP_FX,
  TRAP_IMPACT,
  TREASURE_IMPACT,
} from '../src/data/feel.ts';
import { createFeelEvents, type FeelEvent } from '../src/render/feelEvents.ts';
import { coinIntensity, impactFor, intensityOf, stake, visibleCoins } from '../src/render/grade.ts';
import { coinTimes, hitstopTicks, openingPose, trapDiscTimes } from '../src/render/openingFx.ts';

const coins = (amount: number): Content => ({ kind: 'coins', amount: num(amount) });
const treasure: Content = { kind: 'treasure', amount: num(200) };
const empty: Content = { kind: 'empty' };

/** Partie dont le socle ouvre une poupée de cette couche avec ce contenu (phase `opening` au tick 0). */
function opening(content: Content, layer = MAX_LAYER): Game {
  const game = createGame(1);
  const doll: Doll = { layer, note: 3, content };
  game.phase = {
    kind: 'opening',
    slot: { index: 0, doll },
    x: 0,
    z: 0,
    elapsed: 0,
    duration: openingTimeline(content.kind).total,
    rushed: false,
    painted: false,
  };
  return game;
}

/** Joue la phase en lisant les événements à chaque tick (une image par tick, alpha = 0). */
function play(game: Game, ticks: number): { tick: number; event: FeelEvent }[] {
  const detector = createFeelEvents();
  const seen: { tick: number; event: FeelEvent }[] = [];
  for (let i = 0; i <= ticks; i++) {
    for (const event of detector.update(game, 0)) seen.push({ tick: game.tick, event });
    step(game);
  }
  return seen;
}

describe('graduation', () => {
  it("l'intensité des pièces va de 0 (plus petit gain) à 1 (plus gros gain), sans décrocher", () => {
    const low = coinBounds(1).min.toNumber();
    const high = coinBounds(MAX_LAYER).max.toNumber();
    expect(coinIntensity(low)).toBe(0);
    expect(coinIntensity(high)).toBe(1);
    let previous = -1;
    for (let amount = low; amount <= high; amount++) {
      const value = coinIntensity(amount);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  it("l'impact grandit avec la valeur : petites pièces < grosses pièces < trésor", () => {
    const small = impactFor(coins(coinBounds(1).min.toNumber()));
    const big = impactFor(coins(coinBounds(MAX_LAYER).max.toNumber()));
    for (const key of [
      'shake',
      'flash',
      'hitstop',
      'particles',
      'counterKick',
      'numberScale',
    ] as const) {
      expect(big[key]).toBeGreaterThan(small[key]);
      expect(TREASURE_IMPACT[key]).toBeGreaterThan(big[key]);
    }
  });

  it("le vide n'a ni éclair, ni pause, ni secousse ; le trésor est à 1 et seul à avoir son réglage", () => {
    const flat = impactFor(empty);
    expect([flat.flash, flat.hitstop, flat.shake, flat.punch]).toEqual([0, 0, 0, 0]);
    expect(intensityOf(treasure)).toBe(1);
    expect(impactFor(treasure)).toBe(TREASURE_IMPACT);
  });

  it("l'enjeu de l'anticipation dépend de la couche seulement et monte jusqu'au cœur", () => {
    expect(stake(MAX_LAYER)).toBe(1);
    for (let layer = 2; layer <= MAX_LAYER; layer++) {
      expect(stake(layer)).toBeGreaterThan(stake(layer - 1));
    }
  });

  it('les disques visibles sont bornés par le montant et par la plage de réglage', () => {
    expect(visibleCoins(coins(2))).toBe(2);
    expect(visibleCoins(coins(5))).toBeGreaterThanOrEqual(COIN_FLIGHT.visibleMin);
    expect(visibleCoins(coins(52))).toBe(COIN_FLIGHT.visibleMax);
    expect(visibleCoins(treasure)).toBe(AMPLITUDES.maxTreasureCoins);
    expect(visibleCoins(empty)).toBe(0);
  });
});

describe("poses de l'ouverture", () => {
  const tl = openingTimeline('treasure');

  it('au repos au tick 0 ; étirement au relâchement ; la séparation attend la pause', () => {
    const rest = openingPose(treasure, MAX_LAYER, 0, tl);
    expect(rest.scaleY).toBe(1);
    expect(rest.lidRise).toBe(0);
    expect(openingPose(treasure, MAX_LAYER, tl.shake - 1, tl).scaleY).toBeLessThan(1);
    expect(openingPose(treasure, MAX_LAYER, tl.shake, tl).scaleY).toBeGreaterThan(1);
    const hold = hitstopTicks(treasure, tl);
    expect(hold).toBeGreaterThan(0);
    expect(openingPose(treasure, MAX_LAYER, tl.shake + hold, tl).lidRise).toBe(0);
    expect(openingPose(treasure, MAX_LAYER, tl.shake + hold + 2, tl).lidRise).toBeGreaterThan(0);
  });

  it("la pause d'impact n'allonge rien : la séparation est finie au même tick qu'avant", () => {
    for (const content of [coins(52), treasure]) {
      const timeline = openingTimeline(content.kind);
      const end = openingPose(content, MAX_LAYER, timeline.shake + timeline.split, timeline);
      expect(end.lidRise).toBeCloseTo(AMPLITUDES.splitRise, 6);
    }
  });

  it("le tremblement ne dépend pas du contenu (rien n'est deviné avant l'ouverture)", () => {
    for (let t = 0; t < tl.shake; t++) {
      const a = openingPose(treasure, 3, t, openingTimeline('treasure'));
      const b = openingPose(empty, 3, t, openingTimeline('empty'));
      expect(a.roll).toBe(b.roll);
      expect(a.scaleY).toBe(b.scaleY);
    }
  });

  it('le vide retombe : la moitié haute a repris sa place et oscille avant de se calmer', () => {
    const e = openingTimeline('empty');
    const reveal = e.shake + e.split;
    const fall = ticksFor(EMPTY_FX.dropSeconds) + 1;
    const peak = openingPose(empty, MAX_LAYER, reveal - 1, e).lidRise;
    expect(peak).toBeGreaterThan(0);
    expect(openingPose(empty, MAX_LAYER, reveal + fall, e).lidRise).toBe(0);
    const wobbles = [fall + 1, fall + 2, fall + 3, fall + 4].map((dt) =>
      Math.abs(openingPose(empty, MAX_LAYER, reveal + dt, e).lidRoll),
    );
    expect(Math.max(...wobbles)).toBeGreaterThan(0);
    expect(Math.abs(openingPose(empty, MAX_LAYER, e.total, e).lidRoll)).toBeLessThan(
      Math.max(...wobbles),
    );
  });
});

describe('calendrier des pièces', () => {
  it('la dernière pièce arrive à la fin de la queue ; aucune ne part avant sa vague ni après son arrivée', () => {
    for (const content of [coins(30), treasure]) {
      const timeline = openingTimeline(content.kind);
      const count = visibleCoins(content);
      let latest = 0;
      for (let i = 0; i < count; i++) {
        const times = coinTimes(content, i, count, timeline);
        expect(times.flightStart).toBeGreaterThanOrEqual(times.burstStart + timeline.reveal);
        expect(times.arrive).toBeGreaterThan(times.flightStart);
        latest = Math.max(latest, times.arrive);
      }
      expect(latest).toBeCloseTo(timeline.reveal + timeline.tail, 6);
    }
  });

  it('les pièces arrivent une à une, pas toutes ensemble', () => {
    const timeline = openingTimeline('coins');
    const arrivals = new Set<number>();
    for (let i = 0; i < 12; i++) arrivals.add(coinTimes(coins(40), i, 12, timeline).arrive);
    expect(arrivals.size).toBe(12);
  });
});

describe('événements de sensation', () => {
  it('trésor : ouverture, impact, révélation, une arrivée par pièce, puis la fin, dans cet ordre', () => {
    const tl = openingTimeline('treasure');
    const seen = play(opening(treasure), tl.total + 2);
    const types = seen.map((s) => s.event.type);
    expect(types.slice(0, 3)).toEqual(['openStart', 'impact', 'reveal']);
    expect(types.filter((t) => t === 'coinHit')).toHaveLength(AMPLITUDES.maxTreasureCoins);
    expect(types.filter((t) => t === 'coinsArrived')).toHaveLength(1);
    expect(types.at(-1)).toBe('coinsArrived');
    expect(seen.find((s) => s.event.type === 'impact')?.tick).toBe(tl.shake);
    expect(seen.find((s) => s.event.type === 'reveal')?.tick).toBe(tl.shake + tl.split);
    const hits = seen.filter((s) => s.event.type === 'coinHit');
    expect(hits.at(-1)?.tick).toBe(tl.total);
    const last = hits.at(-1)?.event;
    expect(last?.type === 'coinHit' && last.last).toBe(true);
  });

  it("l'annonce de l'ouverture ne dépend pas du contenu (le joueur ne devine rien)", () => {
    const a = play(opening(treasure, 3), 1).find((s) => s.event.type === 'openStart')?.event;
    const b = play(opening(empty, 3), 1).find((s) => s.event.type === 'openStart')?.event;
    expect(a).toEqual(b);
  });

  it('vide : une retombée de travers après la révélation, aucune pièce', () => {
    const tl = openingTimeline('empty');
    const seen = play(opening(empty), tl.total);
    const types = seen.map((s) => s.event.type);
    expect(types).toEqual(['openStart', 'impact', 'reveal', 'emptyLand']);
    const land = seen.find((s) => s.event.type === 'emptyLand')!.tick;
    expect(land).toBeGreaterThan(tl.shake + tl.split);
  });

  it('piège : un événement « trap » à la révélation, avec l’amende, aucune pièce, jamais deux fois', () => {
    const tl = openingTimeline('trap');
    const trap: Content = { kind: 'trap', amount: num(15) };
    const seen = play(opening(trap, 3), tl.total);
    expect(seen.map((s) => s.event.type)).toEqual([
      'openStart',
      'impact',
      'reveal',
      'trap',
      ...Array.from({ length: TRAP_FX.discs }, () => 'trapDisc'),
    ]);
    const event = seen.find((s) => s.event.type === 'trap');
    expect(event?.tick).toBe(tl.shake + tl.split);
    expect(event?.event.type === 'trap' && event.event.amount.toNumber()).toBe(15);
    expect(intensityOf(trap)).toBe(0);
    expect(impactFor(trap)).toBe(TRAP_IMPACT);
    expect(visibleCoins(trap)).toBe(0);
  });

  it('piège : les disques repartent du compteur, étalés, et le dernier arrive à la fin de l’ouverture', () => {
    const tl = openingTimeline('trap');
    const times = Array.from({ length: TRAP_FX.discs }, (_, i) =>
      trapDiscTimes(i, TRAP_FX.discs, tl),
    );
    expect(times[0]!.depart).toBe(0);
    expect(times.at(-1)!.arrive).toBeCloseTo(tl.reveal + tl.tail, 10);
    for (let i = 1; i < times.length; i++) {
      expect(times[i]!.depart).toBeGreaterThan(times[i - 1]!.depart);
      expect(times[i]!.arrive).toBeGreaterThan(times[i]!.depart);
    }
  });

  it('une image qui saute toute une phase ne perd aucun événement', () => {
    const game = opening(coins(30));
    const detector = createFeelEvents();
    detector.update(game, 0);
    for (let i = 0; i < openingTimeline('coins').total + 2; i++) step(game);
    const types = detector.update(game, 0).map((e) => e.type);
    expect(types).toContain('impact');
    expect(types).toContain('reveal');
    expect(types.filter((t) => t === 'coinHit')).toHaveLength(visibleCoins(coins(30)));
    expect(types).toContain('coinsArrived');
  });

  it('chaque événement est annoncé une seule fois par phase', () => {
    const seen = play(opening(coins(30)), 60);
    const keys = seen.map((s) =>
      s.event.type === 'coinHit' ? `hit${s.event.index}` : s.event.type,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});
