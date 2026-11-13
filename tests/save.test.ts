// Sauvegarde versionnée (règle d'or 9) : aller-retour à l'identique, migration de la boutique (version 1) vers l'arbre
// (version 2), fichier abîmé ou d'une version inconnue, écriture sûre.
import { describe, expect, it } from 'vitest';
import { act, buyGrande, createGame, kindOf, step, type Game } from '../src/core/game.ts';
import { grandePrice } from '../src/core/doll.ts';
import { num } from '../src/core/numbers.ts';
import {
  checksum,
  decodeSave,
  encodeSave,
  migrate,
  snapshot,
  type SaveEnvelope,
} from '../src/core/save.ts';
import { LEGACY_SHOP, SAVE_KEYS, SAVE_VERSION } from '../src/data/save.ts';
import { emptyEvents, GRANDE_ID, LOUPE_ID, ORDERS_ID, PAINT_ID, TREE } from '../src/data/tree.ts';
import { readSave, writeSave, type KeyValueStore } from '../src/platform/saveStore.ts';

/** Joue `ticks` ticks en vendant chaque poupée lisible (assez pour changer l'argent et les compteurs). */
function play(game: Game, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    step(game);
    if (kindOf(game) === 'choice') act(game, i % 3 === 0 ? 'open' : 'sell');
  }
}

function veteran(): Game {
  const game = createGame(7, { owned: [LOUPE_ID, ORDERS_ID, PAINT_ID] });
  game.money = num(120);
  play(game, 1500);
  game.events.peek = 2;
  return game;
}

/** Enveloppe écrite à la main (une sauvegarde de la version `version`). */
function envelope(version: number, data: unknown): string {
  const body: SaveEnvelope = { version, checksum: checksum(JSON.stringify(data) ?? ''), data };
  return JSON.stringify(body);
}

/** Les champs d'une sauvegarde de la version 1 (boutique) : les identifiants d'articles de l'ancien `SHOP`. */
function legacyData(
  purchased: string[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    seed: 11,
    money: '10',
    nextIndex: 5,
    purchased,
    beltInterval: 66,
    loupe: { charges: 3, counter: 2 },
    paint: { pots: 3, counter: 0, uses: 4 },
    orders: { active: null, gap: 1, count: 6, filled: 4, left: 2, stats: {} },
    dollsPlaced: 40,
    opens: 12,
    seenTrap: true,
    grande: { bought: 0, lastBuyDolls: 0 },
    ...extra,
  };
}

describe('sauvegarde : aller-retour', () => {
  it('relire une sauvegarde donne la même progression (argent Decimal, nœuds, compteurs, ordres)', () => {
    const game = veteran();
    const loaded = decodeSave(encodeSave(game))!;
    expect(loaded).not.toBeNull();
    expect(snapshot(loaded)).toEqual(snapshot(game));
    expect(loaded.money.eq(game.money)).toBe(true);
    expect(loaded.purchased).toEqual(game.purchased);
    expect(loaded.events).toEqual(game.events);
    expect(loaded.orders).toEqual(game.orders);
  });

  it('les poupées en route reviennent, les mêmes, avant les poupées neuves', () => {
    const game = veteran();
    const inFlight = new Set<number>([
      ...game.table.map((p) => p.slot.index),
      ...game.belt.map((b) => b.slot.index),
      ...(game.phase.kind === 'opening' ? [game.phase.slot.index] : []),
    ]);
    const data = snapshot(game);
    expect(data.replay.map((r) => r.index)).toEqual([...inFlight].sort((a, b) => a - b));
    expect(data.nextIndex).toBe(game.nextIndex);
    const loaded = decodeSave(encodeSave(game))!;
    expect(loaded.belt[0]!.slot.index).toBe(data.replay[0]!.index);
    expect(loaded.replay.length).toBe(data.replay.length - 1);
    expect(loaded.nextIndex).toBe(game.nextIndex);
  });

  it('une Grande pas finie est rendue : mise remboursée, comptée comme non achetée', () => {
    const game = createGame(3, { owned: [PAINT_ID] });
    game.money = num(5000);
    expect(buyGrande(game)).toBe(true); // A3 : prix de la 1re Grande
    const price = grandePrice(1).toNumber();
    expect(game.money.toNumber()).toBe(5000 - price);
    const loaded = decodeSave(encodeSave(game))!;
    expect(loaded.money.toNumber()).toBe(5000);
    expect(loaded.grande).toEqual({ bought: 0, finished: 0 });
    expect(loaded.purchased).toContain(GRANDE_ID);
    // Rien n'est perdu : la Grande n° 1 se rachète à son prix.
    expect(buyGrande(loaded)).toBe(true);
    expect(loaded.money.toNumber()).toBe(5000 - price);
  });

  it('jamais de nombre pour l’argent : la sauvegarde l’écrit en chaîne', () => {
    const data = snapshot(veteran());
    expect(typeof data.money).toBe('string');
  });
});

describe('sauvegarde : fichier abîmé ou inconnu', () => {
  it('texte illisible, somme de contrôle fausse, fichier tronqué : null', () => {
    const text = encodeSave(veteran());
    expect(decodeSave('pas du json')).toBeNull();
    expect(decodeSave('[]')).toBeNull();
    expect(decodeSave(text.slice(0, text.length - 20))).toBeNull();
    expect(decodeSave(text.replace('"dollsPlaced":', '"dollsPlaced":9'))).toBeNull();
  });

  it('version inconnue (plus récente que le jeu) ou nœud inconnu : null, on ne devine pas', () => {
    const data = snapshot(veteran());
    expect(decodeSave(envelope(SAVE_VERSION + 1, data))).toBeNull();
    expect(decodeSave(envelope(SAVE_VERSION, { ...data, purchased: ['X9'] }))).toBeNull();
    expect(decodeSave(envelope(SAVE_VERSION, { ...data, money: 'pas un nombre' }))).toBeNull();
    expect(
      decodeSave(envelope(SAVE_VERSION, { ...data, loupe: { charges: -1, counter: 0 } })),
    ).toBeNull();
  });
});

describe('migration de la boutique (version 1) vers l’arbre (version 2)', () => {
  it('les articles qui ont un équivalent sont convertis, les autres remboursés au prix payé', () => {
    const everything = Object.keys(LEGACY_SHOP);
    const game = decodeSave(envelope(1, legacyData(everything)))!;
    expect(game).not.toBeNull();
    // Équivalents : loupe, recharge (R2 réunit aussi la grande loupe), carnet, peinture, 2e pot, dorées.
    expect(game.purchased).toEqual(['R1', 'C1', 'R2', 'A1', 'C2', 'A2']);
    // Remboursés : Tapis rapide 400, Clients patients 490, 3e pot 520, Loupe géante 580. Loupe grande : dans R2.
    expect(game.money.toNumber()).toBe(10 + 400 + 490 + 520 + 580);
    expect(game.events.deliver).toBe(4); // les commandes remplies comptent pour l'objectif de C2
    expect(game.dollsPlaced).toBe(40);
    expect(game.seenTrap).toBe(true);
    // Les pots et charges en trop (3e pot) sont ramenés au maximum de l'arbre (2 pots, 4 charges).
    expect(game.paint.pots).toBe(2);
    expect(game.loupe.charges).toBe(3);
  });

  it('version 1 vers 3 : les champs de l’étape 9 sont à zéro ou vides, paint est repris de paint.uses', () => {
    const game = decodeSave(envelope(1, legacyData(['loupe', 'carnet'])))!;
    expect(game).not.toBeNull();
    expect(game.events).toEqual({ ...emptyEvents(), deliver: 4, paint: 4 });
    expect(game.earnedThisWorld.toNumber()).toBe(0);
    expect(game.vitrine).toEqual([false, false, false, false, false]);
    expect(game.malus).toEqual([]);
    expect(game.cursesOpened).toBe(0);
    expect(game.collector).toEqual({ dolls: 0, count: 0, offer: null, ceded: 0, left: 0 });
    expect(game.orders.next).toBeNull();
    expect((JSON.parse(encodeSave(game)) as SaveEnvelope).version).toBe(3);
    expect(encodeSave(decodeSave(encodeSave(game))!)).toBe(encodeSave(game));
  });

  it('la grande loupe sans la recharge est remboursée (elle n’a pas d’équivalent seule)', () => {
    const game = decodeSave(envelope(1, legacyData(['loupe', 'loupe-grande'])))!;
    expect(game.purchased).toEqual(['R1']);
    expect(game.money.toNumber()).toBe(10 + 350);
  });

  it('la Grande déjà achetée devient A3, et les parents manquants sont donnés (jamais de nœud sans parent)', () => {
    const game = decodeSave(
      envelope(1, legacyData(['loupe'], { grande: { bought: 2, lastBuyDolls: 225 } })),
    )!;
    expect(game.purchased).toEqual(['R1', 'A1', 'A3']);
    expect(game.grande).toEqual({ bought: 2, finished: 2 });
    for (const node of TREE) {
      if (game.purchased.includes(node.id)) {
        for (const parent of node.parents) expect(game.purchased).toContain(parent);
      }
    }
    // Commandes dorées sans la peinture ni le carnet : leurs parents sont donnés.
    const golden = decodeSave(envelope(1, legacyData(['commandes-dorees'])))!;
    expect(golden.purchased).toEqual(['C1', 'A1', 'C2']);
  });

  it('un article inconnu ou des champs manquants : null', () => {
    expect(decodeSave(envelope(1, legacyData(['article-inconnu'])))).toBeNull();
    const broken = legacyData([]);
    delete broken['money'];
    expect(decodeSave(envelope(1, broken))).toBeNull();
    expect(migrate(1, null)).toBeNull();
  });

  it('une sauvegarde migrée se réécrit en version courante et se relit à l’identique', () => {
    const game = decodeSave(envelope(1, legacyData(['loupe', 'carnet'])))!;
    const text = encodeSave(game);
    expect((JSON.parse(text) as SaveEnvelope).version).toBe(SAVE_VERSION);
    expect(snapshot(decodeSave(text)!)).toEqual(snapshot(game));
  });
});

/** Un stockage en mémoire dont on peut faire échouer ou abîmer les écritures. */
function memoryStore(): KeyValueStore & {
  data: Map<string, string>;
  failOn: (key: string, times?: number) => void;
  corrupt: (key: string) => void;
} {
  const data = new Map<string, string>();
  const failing = new Map<string, number>();
  const corrupted = new Set<string>();
  return {
    data,
    failOn: (key, times = 1) => failing.set(key, times),
    corrupt: (key) => corrupted.add(key),
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      const left = failing.get(key) ?? 0;
      if (left > 0) {
        failing.set(key, left - 1);
        throw new Error('quota dépassé');
      }
      data.set(key, corrupted.has(key) ? value.slice(0, value.length >> 1) : value);
    },
    removeItem: (key) => void data.delete(key),
  };
}

describe('écriture sûre', () => {
  it('écrit, relit, et garde l’ancienne sauvegarde dans prev ; rien ne traîne dans next', () => {
    const store = memoryStore();
    const first = veteran();
    expect(writeSave(store, first)).toBe(true);
    expect(store.data.has(SAVE_KEYS.prev)).toBe(false);
    play(first, 400);
    expect(writeSave(store, first)).toBe(true);
    expect(store.data.has(SAVE_KEYS.prev)).toBe(true);
    expect(store.data.has(SAVE_KEYS.next)).toBe(false);
    expect(snapshot(readSave(store)!)).toEqual(snapshot(first));
  });

  it('une écriture qui échoue en route laisse la sauvegarde précédente lisible', () => {
    const store = memoryStore();
    const game = veteran();
    expect(writeSave(store, game)).toBe(true);
    const before = store.data.get(SAVE_KEYS.main);
    play(game, 400);
    store.failOn(SAVE_KEYS.main);
    expect(writeSave(store, game)).toBe(false);
    expect(store.data.get(SAVE_KEYS.main)).toBe(before);
    expect(readSave(store)).not.toBeNull();
  });

  it('une écriture tronquée est refusée avant de toucher à la sauvegarde principale', () => {
    const store = memoryStore();
    const game = veteran();
    expect(writeSave(store, game)).toBe(true);
    const before = store.data.get(SAVE_KEYS.main);
    store.corrupt(SAVE_KEYS.next);
    expect(writeSave(store, game)).toBe(false);
    expect(store.data.get(SAVE_KEYS.main)).toBe(before);
    expect(store.data.has(SAVE_KEYS.next)).toBe(false);
  });

  it('principale abîmée : la lecture retombe sur prev, puis sur next ; rien de lisible : null', () => {
    const store = memoryStore();
    const game = veteran();
    writeSave(store, game);
    play(game, 400);
    writeSave(store, game);
    const older = store.data.get(SAVE_KEYS.prev)!;
    store.data.set(SAVE_KEYS.main, 'abîmée');
    expect(encodeSave(readSave(store)!)).toBe(encodeSave(decodeSave(older)!));
    store.data.set(SAVE_KEYS.prev, 'abîmée aussi');
    store.data.set(SAVE_KEYS.next, older);
    expect(readSave(store)).not.toBeNull();
    store.data.set(SAVE_KEYS.next, 'tout est abîmé');
    expect(readSave(store)).toBeNull();
    expect(readSave(memoryStore())).toBeNull();
  });
});

describe('poupées en route : rien n’est compté ni payé deux fois', () => {
  /** Joue (vend la poupée visée dès qu'elle est lisible) jusqu'à ce que la poupée n° `index` soit posée au socle. */
  function driveToIndex(game: Game, index: number): void {
    const landed = (): boolean => game.table.some((p) => p.slot.index === index);
    for (let i = 0; i < 6000 && !landed(); i++) {
      step(game);
      if (landed()) break;
      if (kindOf(game) === 'choice' && game.grab === null) act(game, 'sell');
    }
    expect(landed()).toBe(true);
  }

  /** Les compteurs que l'arrivée d'une poupée fait avancer. */
  const counters = (g: Game): unknown => ({
    dollsPlaced: g.dollsPlaced,
    loupe: g.loupe,
    paint: g.paint,
  });

  it('deux poupées déjà posées (feutre et socle) : après rechargement, leur retour ne fait pas avancer les compteurs', () => {
    const game = createGame(7, { owned: [LOUPE_ID, PAINT_ID] });
    game.loupe.charges = 0;
    game.paint.pots = 0;
    // On vend la poupée n° 0, on pose la n° 1 sur le feutre ; la n° 2 se pose au socle.
    for (let i = 0; i < 6000 && game.table.length < 2; i++) {
      step(game);
      const first = game.table[0];
      if (first !== undefined && game.dollsPlaced === 0 && kindOf(game) === 'choice')
        act(game, 'sell');
      if (first !== undefined && game.dollsPlaced === 1 && game.table.length === 1) {
        first.x = 1;
        first.z = 1.2;
      }
    }
    expect(game.dollsPlaced).toBe(2);
    expect(game.table).toHaveLength(2);
    const loaded = decodeSave(encodeSave(game))!;
    expect(counters(loaded)).toEqual(counters(game));
    // Même suite pour les deux : on joue jusqu'à la pose de la poupée n° 3 ; les compteurs doivent être les mêmes (la n° 1 et
    // la n° 2, déjà comptées avant la sauvegarde, ne le sont pas une 2e fois à leur retour).
    driveToIndex(game, 3);
    driveToIndex(loaded, 3);
    expect(counters(loaded)).toEqual(counters(game));
    expect(game.dollsPlaced).toBe(3);
  });

  it('une vente en cours est conservée : le gain est crédité une fois, la commande n’est pas livrée deux fois', () => {
    const game = createGame(1, { owned: [ORDERS_ID] });
    const order = game.orders.active!.order;
    if (order.painted) return;
    const doll = {
      layer: order.layer,
      note: Math.max(order.minNote, 3),
      content: { kind: 'empty' },
    } as const;
    game.table.push({
      id: 99,
      slot: { index: 30, doll },
      x: 0,
      z: 0,
      readTick: -100,
      painted: false,
      peeked: false,
      emerging: false,
    });
    expect(act(game, 'sell')).toBe('executed');
    expect(game.events.deliver).toBe(1);
    const data = snapshot(game);
    expect(data.replay.map((r) => r.index)).not.toContain(30);
    const loaded = decodeSave(encodeSave(game))!;
    // Le gain de la vente en cours est déjà dans l'argent sauvegardé.
    for (let i = 0; i < 40; i++) step(game);
    expect(loaded.money.eq(game.money)).toBe(true);
    expect(loaded.events.deliver).toBe(1);
    for (let i = 0; i < 1500; i++) step(loaded); // les poupées rejouées attendent : rien n'est vendu
    expect(loaded.events.deliver).toBe(1);
    expect(loaded.money.eq(game.money)).toBe(true);
  });

  it('une amende de piège déjà retirée est rendue (la poupée sera rouverte)', () => {
    const game = createGame(3);
    game.nextIndex = 40;
    game.money = num(100);
    game.table.push({
      id: 98,
      slot: { index: 31, doll: { layer: 2, note: 3, content: { kind: 'trap', amount: num(15) } } },
      x: 0,
      z: 0,
      readTick: -100,
      painted: false,
      peeked: false,
      emerging: false,
    });
    act(game, 'open');
    for (let i = 0; i < 12; i++) step(game);
    expect(game.money.toNumber()).toBe(85);
    expect(decodeSave(encodeSave(game))!.money.toNumber()).toBe(100);
  });
});

describe('sauvegarde invalide : retour propre, jamais d’exception', () => {
  it('articles de la version 1 portant un nom de propriété d’objet', () => {
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(() => decodeSave(envelope(1, legacyData([name])))).not.toThrow();
      expect(decodeSave(envelope(1, legacyData([name])))).toBeNull();
    }
  });

  it('un même article en double n’est remboursé qu’une fois', () => {
    const game = decodeSave(envelope(1, legacyData(['tapis-rapide', 'tapis-rapide'])))!;
    expect(game.money.toNumber()).toBe(10 + 400);
  });

  it('textes et données de forme fausse : null', () => {
    const good = snapshot(veteran());
    const broken: unknown[] = [
      null,
      undefined,
      42,
      'x',
      [],
      { ...good, orders: { gap: 0, count: 0, active: 5 } },
      { ...good, orders: { gap: 0, count: 0, active: { order: {}, remaining: 1 } } },
      { ...good, nextIndex: 1.5 },
      { ...good, nextIndex: Number.MAX_SAFE_INTEGER * 4 },
      { ...good, replay: 'non' },
      { ...good, replay: [{ index: -1, counted: true }] },
      { ...good, replay: [{ index: 99999999, counted: true }] },
      { ...good, grande: { bought: 1, finished: 5 } },
    ];
    for (const data of broken) {
      expect(() => decodeSave(envelope(SAVE_VERSION, data))).not.toThrow();
      expect(decodeSave(envelope(SAVE_VERSION, data))).toBeNull();
    }
    for (const text of [
      'null',
      'true',
      '"x"',
      '{"version":2}',
      '{"version":2,"checksum":"0"}',
      '{}',
    ]) {
      expect(() => decodeSave(text)).not.toThrow();
      expect(decodeSave(text)).toBeNull();
    }
    expect(() => migrate(1, undefined)).not.toThrow();
    expect(migrate(2, undefined)).toBeNull();
  });
});
