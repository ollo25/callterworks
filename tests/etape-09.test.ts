// Étape 9 (fiche docs/mecaniques/etape-09.md), la logique : Oreille fine (R4), vitrine (V1), poupées maudites (A4), carrefours
// des clients (C3) et de la peinture (A5), collectionneur (C4), copeaux, événements d'objectif, touches et manette.
import { describe, expect, it } from 'vitest';
import {
  collectorGain,
  collectorLayer,
  copeauxAuRecul,
  copeauxFromCoins,
  cursedChainPrice,
  cursedSellPrice,
  drawCurse,
  emptyVitrine,
  vitrineCopeaux,
} from '../src/core/collection.ts';
import { drawDoll, salePrice } from '../src/core/doll.ts';
import {
  act,
  buyNode,
  canCede,
  canPaint,
  canPeek,
  canShake,
  canStore,
  cede,
  copeaux,
  createGame,
  curseTools,
  grabPlaced,
  dropGrab,
  malusActive,
  malusRemaining,
  moveGrab,
  newSlot,
  openedContent,
  paint,
  paintFactorOf,
  perform,
  shake,
  slotPrice,
  step,
  stateOf,
  store,
  storeRefusal,
  targetPlaced,
  ticksFor,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { guardPoint } from '../src/core/bench.ts';
import { num } from '../src/core/numbers.ts';
import { drawOrder, orderDelay, orderMult, demandOf } from '../src/core/orders.ts';
import { decodeSave, encodeSave, snapshot, checksum, type SaveEnvelope } from '../src/core/save.ts';
import {
  COLLECTOR,
  CURSE,
  NOTES,
  ORDERS,
  PAINT,
  PAINT_VARIANTS,
  SHAKE,
  VITRINE,
} from '../src/data/balance.ts';
import { KEYS } from '../src/data/controls.ts';
import { SAVE_VERSION } from '../src/data/save.ts';
import {
  COLLECTOR_ID,
  CURSE_ID,
  EAR_ID,
  emptyEvents,
  FINE_GILDING_ID,
  GOLDEN_ORDERS_ID,
  GRANDE_ID,
  GUARD_ID,
  HURRIED_ORDERS_ID,
  LOUPE_ID,
  nodeById,
  ORDERS_ID,
  PAINT_ID,
  PATIENT_ORDERS_ID,
  SECOND_POT_ID,
  SHAKE_ID,
  TREE,
  VARNISH_ID,
  VITRINE_ID,
} from '../src/data/tree.ts';
import { PAD } from '../src/data/workbench.ts';
import { commandForKey } from '../src/input/controls.ts';
import { padCommands, PAD_PRESS, type PadFrame } from '../src/input/gamepad.ts';
import { shakeBrief, shakeLabel } from '../src/ui/shakeText.ts';
import { clearBench, deliverNext, putAtSocle, run } from './helpers.ts';

const SUPERBE = NOTES.length;
const slot = (
  index: number,
  layer: number,
  note: number,
  content: Slot['doll']['content'],
): Slot => ({
  index,
  doll: { layer, note, content },
});
const empty = (layer = 2, note = 3, index = 1): Slot => slot(index, layer, note, { kind: 'empty' });
const coins = (amount: number, layer = 2, note = 3, index = 1): Slot =>
  slot(index, layer, note, { kind: 'coins', amount: num(amount) });
const withCurse = (s: Slot, outer = true): Slot => ({ ...s, curse: { malus: 'loupe', outer } });

/** Partie à l'établi vide, aucun départ du tapis (sauf décision du test). */
function bench(owned: string[] = []): Game {
  const game = createGame(1, { owned });
  clearBench(game);
  game.belt.length = 0;
  game.lastDepartTick = 1e9;
  return game;
}

/** Une poupée est posée au socle depuis le tapis : les compteurs (loupe, pots, malus, commandes, collectionneur) avancent. */
function place(game: Game, doll: Slot = empty(1, 1, 3)): void {
  clearBench(game);
  deliverNext(game, doll);
  step(game);
}

describe('données de l’étape 9', () => {
  const byId = (id: string) => nodeById(id)!;

  it("parents et objectifs de la fiche (§0) ; prix croissants dans l'ordre de la fiche, M2 à 1 050", () => {
    const wanted: Record<
      string,
      { price: number; parents: string[]; event: string; count: number }
    > = {
      R4: { price: 1100, parents: ['R3'], event: 'sellSilent', count: 3 },
      V1: { price: 1300, parents: ['M1'], event: 'keepSuperbe', count: 1 },
      A4: { price: 1340, parents: ['A3'], event: 'grandeOpened', count: 1 },
      C3a: { price: 1380, parents: ['C1'], event: 'deliver', count: 6 },
      C3b: { price: 1380, parents: ['C1'], event: 'deliver', count: 6 },
      A5a: { price: 1420, parents: ['A2'], event: 'paint', count: 5 },
      A5b: { price: 1420, parents: ['A2'], event: 'paint', count: 5 },
      C4: { price: 1460, parents: ['C2', 'V1'], event: 'vitrine', count: 2 },
    };
    for (const [id, w] of Object.entries(wanted)) {
      const n = byId(id);
      expect(n.price, id).toBeGreaterThan(0);
      expect(n.parents, id).toEqual(w.parents);
      expect(n.objective?.event, id).toBe(w.event);
      expect(n.objective?.count, id).toBe(w.count);
    }
    expect(byId('M2').price).toBe(1050);
    // Les prix de départ de la fiche (R4 1 100, V1 1 350, A4 1 600, C3 1 700, A5 1 800, C4 1 900) sont réglés par l'équilibreur (2026-11-13 : 1 100, 1 300, 1 340, 1 380, 1 420, 1 460) :
    // l'ordre croissant R4, V1, A4, C3, A5, C4 est ce qui compte (alternance des natures, P2').
    const order = ['R4', 'V1', 'A4', 'C3a', 'A5a', 'C4'].map((id) => byId(id).price);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(order.length);
    expect(byId('R4').price).toBe(1100);
    expect(byId('V1').branch).toBe('collection');
    expect(TREE).toHaveLength(19);
  });

  it('les carrefours C3 et A5 : symétriques, même prix', () => {
    for (const [a, b] of [
      ['C3a', 'C3b'],
      ['A5a', 'A5b'],
    ] as const) {
      expect(byId(a).exclusiveWith).toBe(b);
      expect(byId(b).exclusiveWith).toBe(a);
      expect(byId(a).price).toBe(byId(b).price);
    }
  });

  it('A5 pas plus bas que C3 : l’alternance des natures (R, Ct, R) tient', () => {
    expect(byId('C3a').price).toBeLessThan(byId('A5a').price);
    expect(byId('A4').price).toBeLessThan(byId('C3a').price);
  });
});

describe('Oreille fine (R4)', () => {
  const shakeOf = (game: Game, s: Slot): string | undefined => {
    const placed = putAtSocle(game, s);
    expect(shake(game)).toBe(true);
    run(game, ticksFor(SHAKE.seconds) + 1);
    return placed.shaken;
  };

  it('sans R4 : « ça sonne » ou silence, comme avant', () => {
    const game = bench([SHAKE_ID]);
    expect(shakeOf(game, coins(10))).toBe('sound');
    expect(shakeOf(game, slot(1, 2, 3, { kind: 'doll', doll: empty(3).doll }))).toBe('sound');
    expect(shakeOf(game, slot(1, 2, 3, { kind: 'trap', amount: num(20) }))).toBe('sound');
    expect(shakeOf(game, empty())).toBe('silence');
  });

  it('avec R4 : cliquetis (pièces), toc (poupée), tic-tac (piège), silence (vide)', () => {
    const game = bench([SHAKE_ID, EAR_ID]);
    expect(shakeOf(game, coins(10))).toBe('coins');
    expect(shakeOf(game, slot(1, 2, 3, { kind: 'doll', doll: empty(3).doll }))).toBe('doll');
    expect(shakeOf(game, slot(1, 2, 3, { kind: 'trap', amount: num(20) }))).toBe('trap');
    expect(shakeOf(game, empty())).toBe('silence');
  });

  it('chaque résultat a son texte, avec le mot et pas le son seul', () => {
    for (const r of ['sound', 'coins', 'doll', 'trap', 'silence'] as const) {
      expect(shakeBrief(r).length).toBeGreaterThan(5);
      expect(shakeLabel(r).length).toBeGreaterThan(5);
    }
    expect(shakeBrief('coins')).toContain('cliquetis');
    expect(shakeBrief('doll')).toContain('toc');
    expect(shakeBrief('trap')).toContain('tic-tac');
  });

  it('une maudite ne se secoue pas', () => {
    const game = bench([SHAKE_ID, EAR_ID]);
    putAtSocle(game, withCurse(coins(10, 1)));
    expect(canShake(game)).toBe(false);
    expect(shake(game)).toBe(false);
    putAtSocle(game, withCurse(coins(10, 2), false)); // une poupée de sa chaîne se secoue
    expect(canShake(game)).toBe(true);
  });

  it('sellSilent : vendre (pas livrer) une poupée secouée « silence » compte une fois', () => {
    const game = bench([SHAKE_ID]);
    shakeOf(game, empty());
    expect(act(game, 'sell')).toBe('executed');
    expect(game.events.sellSilent).toBe(1);
    shakeOf(game, coins(10)); // « ça sonne » : pas comptée
    act(game, 'sell');
    expect(game.events.sellSilent).toBe(1);
    run(game, 200);
    shakeOf(game, empty());
    act(game, 'open'); // ouvrir ne compte pas
    expect(game.events.sellSilent).toBe(1);
  });

  it('sellSilent : une livraison ne compte pas', () => {
    const game = bench([SHAKE_ID, ORDERS_ID]);
    const o = game.orders.active!.order;
    const s = slot(1, o.layer, o.minNote, { kind: 'empty' });
    shakeOf(game, s);
    expect(act(game, 'sell')).toBe('executed');
    expect(game.events.deliver).toBe(1);
    expect(game.events.sellSilent).toBe(0);
  });
});

describe('vitrine (V1) : ranger une Superbe', () => {
  it('une Superbe de la couche L entre dans la case L : elle quitte l’établi, la case est pleine', () => {
    const game = bench([VITRINE_ID]);
    putAtSocle(game, empty(3, SUPERBE));
    expect(canStore(game)).toBe(true);
    expect(store(game)).toBe(true);
    expect(game.vitrine).toEqual([false, false, true, false, false]);
    expect(game.table).toHaveLength(0);
    expect(game.events.vitrine).toBe(1);
    expect(copeaux(game)).toBe(VITRINE.perCase);
  });

  it('refus : sans V1, pas une Superbe, la Grande, case déjà pleine, trop tôt', () => {
    expect(storeRefusal(bench())).toBe('locked');
    const game = bench([VITRINE_ID]);
    expect(storeRefusal(game)).toBe('noTarget');
    putAtSocle(game, empty(2, SUPERBE - 1));
    expect(storeRefusal(game)).toBe('notSuperbe');
    putAtSocle(game, { ...empty(1, SUPERBE, -1), scale: num(25), outerPrice: num(650) });
    expect(storeRefusal(game)).toBe('grande');
    putAtSocle(game, empty(2, SUPERBE), 0);
    expect(storeRefusal(game)).toBe('tooSoon');
    putAtSocle(game, empty(2, SUPERBE));
    expect(store(game)).toBe(true);
    putAtSocle(game, empty(2, SUPERBE));
    expect(storeRefusal(game)).toBe('caseFull');
    expect(store(game)).toBe(false);
    expect(game.table).toHaveLength(1); // rien n'a bougé
  });

  it('peinte ou maudite : rangée quand même, aucune main n’est prise', () => {
    const game = bench([VITRINE_ID, PAINT_ID]);
    const q = putAtSocle(game, withCurse(empty(4, SUPERBE)));
    q.painted = true;
    expect(store(game)).toBe(true);
    expect(game.vitrine[3]).toBe(true);
  });

  it('la touche E et la commande `store` rangent ; D et `cede` sont libres', () => {
    expect(KEYS.showcase).toEqual(['KeyE']);
    expect(KEYS.collector).toEqual(['KeyD']);
    expect(commandForKey('KeyE', false)).toBe('store');
    expect(commandForKey('KeyD', false)).toBe('cede');
    const game = bench([VITRINE_ID]);
    putAtSocle(game, empty(5, SUPERBE));
    perform(game, 'store');
    expect(game.vitrine[4]).toBe(true);
  });

  it('keepSuperbe : poser une Superbe dans un coin de garde (touche R ou glisser), une seule fois par pose', () => {
    const game = bench([GUARD_ID]);
    putAtSocle(game, empty(2, SUPERBE - 1));
    perform(game, 'keep');
    expect(game.events.keepSuperbe).toBe(0); // pas une Superbe
    putAtSocle(game, empty(2, SUPERBE));
    perform(game, 'keep');
    expect(game.events.keepSuperbe).toBe(1);
    // La reprendre et la reposer au même coin ne compte pas une 2e fois.
    const kept = targetPlaced(game) ?? game.table[0]!;
    expect(grabPlaced(game, kept.id)).toBe(true);
    const c = guardPoint(0);
    moveGrab(game, c.x, c.z);
    dropGrab(game);
    expect(game.events.keepSuperbe).toBe(1);
  });

  it('keepSuperbe : glisser une Superbe du socle sur le coin compte', () => {
    const game = bench([GUARD_ID]);
    const p = putAtSocle(game, empty(3, SUPERBE));
    expect(grabPlaced(game, p.id)).toBe(true);
    const c = guardPoint(0);
    moveGrab(game, c.x, c.z);
    dropGrab(game);
    expect(game.events.keepSuperbe).toBe(1);
  });
});

describe('copeaux (fiche §2)', () => {
  it('⌊√(gains / 2500)⌋ + cases pleines + 3 si les cinq', () => {
    const v = emptyVitrine();
    expect(copeauxAuRecul(num(0), v)).toBe(0);
    expect(copeauxFromCoins(num(2499))).toBe(0);
    expect(copeauxFromCoins(num(2500))).toBe(1);
    expect(copeauxFromCoins(num(10000))).toBe(2);
    expect(copeauxFromCoins(num(41000))).toBe(4);
    expect(vitrineCopeaux([true, true, false, false, false])).toBe(2 * VITRINE.perCase);
    expect(vitrineCopeaux([true, true, true, true, true])).toBe(
      5 * VITRINE.perCase + VITRINE.fullBonus,
    );
    expect(copeauxAuRecul(num(41000), [true, true, true, true, false])).toBe(8);
  });

  it('earnedThisWorld compte les gains (vente, pièces), pas les amendes ni les achats', () => {
    const game = bench([]);
    putAtSocle(game, coins(30));
    act(game, 'open');
    run(game, 200);
    expect(game.earnedThisWorld.toNumber()).toBe(30);
    putAtSocle(game, empty(2, 3));
    act(game, 'sell');
    run(game, 200);
    expect(game.earnedThisWorld.toNumber()).toBe(30 + salePrice(2, 3).toNumber());
    const before = game.earnedThisWorld.toNumber();
    putAtSocle(game, slot(1, 2, 3, { kind: 'trap', amount: num(20) }));
    act(game, 'open');
    run(game, 200);
    expect(game.earnedThisWorld.toNumber()).toBe(before); // l'amende ne retire rien du total gagné
    game.money = num(500);
    buyNode(game, LOUPE_ID);
    expect(game.earnedThisWorld.toNumber()).toBe(before);
  });
});

describe('poupées maudites (A4) : tirage', () => {
  const tools = ['loupe', 'pinceau', 'clients'] as const;

  it('1 poupée sur 12 environ, déterministe, indépendante du contenu tiré', () => {
    let cursed = 0;
    for (let i = 0; i < 12000; i++) if (drawCurse(7, i, tools) !== null) cursed++;
    expect(cursed / 12000).toBeGreaterThan(CURSE.share * 0.85);
    expect(cursed / 12000).toBeLessThan(CURSE.share * 1.15);
    expect(drawCurse(7, 41, tools)).toBe(drawCurse(7, 41, tools));
    const game = createGame(7, { owned: [LOUPE_ID, PAINT_ID, ORDERS_ID, CURSE_ID] });
    const plain = createGame(7, { owned: [LOUPE_ID, PAINT_ID, ORDERS_ID] });
    for (let i = 0; i < 300; i++) {
      expect(newSlot(game, i).doll).toEqual(drawDoll(7, i));
      expect(newSlot(plain, i).curse).toBeUndefined();
    }
  });

  it('le malus est choisi parmi les outils possédés, dans l’ordre loupe, pinceau, clients', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) {
      const m = drawCurse(3, i, tools);
      if (m !== null) seen.add(m);
    }
    expect([...seen].sort()).toEqual(['clients', 'loupe', 'pinceau']);
    const only = new Set<string>();
    for (let i = 0; i < 5000; i++) {
      const m = drawCurse(3, i, ['pinceau']);
      if (m !== null) only.add(m);
    }
    expect([...only]).toEqual(['pinceau']);
    expect(drawCurse(3, 0, [])).toBeNull();
    const g = createGame(1, { owned: [PAINT_ID, LOUPE_ID] });
    expect(curseTools(g)).toEqual(['loupe', 'pinceau']);
  });

  it('une poupée du tapis arrive maudite seulement si A4 est possédé', () => {
    const owned = createGame(5, { owned: [LOUPE_ID, PAINT_ID, CURSE_ID] });
    const index = Array.from({ length: 400 }, (_, i) => i).find(
      (i) => drawCurse(5, i, curseTools(owned)) !== null,
    )!;
    expect(newSlot(owned, index).curse).toEqual({
      malus: drawCurse(5, index, curseTools(owned)),
      outer: true,
    });
    expect(newSlot(createGame(5, { owned: [LOUPE_ID, PAINT_ID] }), index).curse).toBeUndefined();
  });
});

describe('poupées maudites (A4) : prix, malus', () => {
  it('fermée : × 0,5 ; poupée de sa chaîne : × 4 ; pièces, trésors et amendes inchangés', () => {
    const outer = withCurse(coins(10, 1, 3));
    expect(slotPrice(outer).toNumber()).toBe(cursedSellPrice(1, 3).toNumber());
    expect(slotPrice(outer).toNumber()).toBe(
      Math.round(salePrice(1, 3).toNumber() * CURSE.sellFactor + 0.01),
    );
    const inner = withCurse(empty(2, 3), false);
    expect(slotPrice(inner).toNumber()).toBe(cursedChainPrice(2, 3).toNumber());
    expect(slotPrice(inner).toNumber()).toBe(83); // Belle de couche 2 : 21 × 4 (fiche §1.4)
    expect(slotPrice(empty(2, 3)).toNumber()).toBe(21);
    const game = bench([]);
    putAtSocle(game, withCurse(coins(10, 1)));
    act(game, 'open');
    run(game, 200);
    expect(game.money.toNumber()).toBe(10);
  });

  it('vendue fermée, elle rapporte la moitié ; la poupée qui sort de sa chaîne se vend × 4', () => {
    const game = bench([]);
    putAtSocle(game, withCurse(slot(1, 1, 3, { kind: 'doll', doll: empty(2, 3).doll })));
    act(game, 'sell');
    run(game, 200);
    expect(game.money.toNumber()).toBe(cursedSellPrice(1, 3).toNumber());
    const g2 = bench([]);
    putAtSocle(g2, withCurse(slot(1, 1, 3, { kind: 'doll', doll: empty(2, 3).doll })));
    act(g2, 'open');
    for (let i = 0; i < 400 && targetPlaced(g2)?.slot.curse?.outer !== false; i++) step(g2);
    const out = targetPlaced(g2)!;
    expect(out.slot.curse).toEqual({ malus: 'loupe', outer: false });
    run(g2, 40);
    act(g2, 'sell');
    run(g2, 200);
    expect(g2.money.toNumber()).toBe(83);
  });

  it('ouvrir la maudite lance son malus (8 poupées), une seule fois ; ses poupées intérieures n’en lancent pas', () => {
    const game = bench([LOUPE_ID]);
    putAtSocle(game, withCurse(slot(1, 1, 3, { kind: 'doll', doll: empty(2, 3).doll })));
    expect(malusActive(game, 'loupe')).toBe(false); // l'étiquette l'annonce, le malus ne part qu'à l'ouverture
    act(game, 'open');
    expect(malusRemaining(game, 'loupe')).toBe(CURSE.malusDolls);
    expect(game.cursesOpened).toBe(1);
    for (let i = 0; i < 400 && targetPlaced(game)?.slot.curse?.outer !== false; i++) step(game);
    run(game, 40);
    act(game, 'open'); // la poupée intérieure s'ouvre
    expect(game.cursesOpened).toBe(1);
    expect(malusRemaining(game, 'loupe')).toBe(CURSE.malusDolls);
  });

  it('loupe aveugle : le regard est refusé, la recharge continue ; elle finit après 8 poupées posées', () => {
    const game = bench([LOUPE_ID]);
    game.loupe.charges = 1;
    putAtSocle(game, withCurse(empty(1, 3)));
    act(game, 'open');
    run(game, 300);
    putAtSocle(game, empty(1, 3));
    expect(canPeek(game)).toBe(false);
    const counterBefore = game.loupe.counter;
    place(game);
    expect(game.loupe.counter).toBe(counterBefore + 1); // la recharge continue
    for (let i = 1; i < CURSE.malusDolls; i++) place(game);
    expect(malusActive(game, 'loupe')).toBe(false);
    putAtSocle(game, empty(1, 3));
    expect(canPeek(game)).toBe(true);
  });

  it('pinceau sec : peindre est refusé jusqu’à la fin du malus, les pots continuent de se recharger', () => {
    const game = bench([PAINT_ID, LOUPE_ID]);
    game.paint.pots = 0;
    putAtSocle(game, { ...withCurse(empty(1, 3)), curse: { malus: 'pinceau', outer: true } });
    act(game, 'open');
    run(game, 300);
    game.paint.pots = 1;
    putAtSocle(game, empty(1, 3));
    expect(canPaint(game)).toBe(false);
    expect(paint(game)).toBe(false);
    for (let i = 0; i < CURSE.malusDolls; i++) place(game);
    putAtSocle(game, empty(1, 3));
    expect(canPaint(game)).toBe(true);
  });

  it('clients absents : la commande en cours part, aucune ne commence pendant le malus, puis ça reprend', () => {
    const game = bench([ORDERS_ID]);
    expect(game.orders.active).not.toBeNull();
    putAtSocle(game, { ...withCurse(empty(1, 3)), curse: { malus: 'clients', outer: true } });
    act(game, 'open');
    expect(game.orders.active).toBeNull();
    expect(game.orders.left).toBe(1); // le client est parti : même chemin qu'un client qui part
    run(game, 300);
    game.orders.gap = 0;
    for (let i = 0; i < CURSE.malusDolls - 1; i++) {
      place(game);
      expect(game.orders.active).toBeNull();
    }
    place(game); // le malus se termine à cette pose, la commande suivante démarre
    expect(malusActive(game, 'clients')).toBe(false);
    expect(game.orders.active).not.toBeNull();
  });

  it('clients absents avec Clients patients : la commande annoncée reste prête et devient la commande en cours après le malus', () => {
    const game = bench([ORDERS_ID, PATIENT_ORDERS_ID]);
    const announced = game.orders.next!;
    expect(announced).not.toBeNull();
    putAtSocle(game, { ...withCurse(empty(1, 3)), curse: { malus: 'clients', outer: true } });
    act(game, 'open');
    expect(game.orders.active).toBeNull();
    expect(game.orders.next).toEqual(announced);
    run(game, 300);
    for (let i = 0; i < CURSE.malusDolls + ORDERS.gap; i++) place(game);
    expect(game.orders.active?.order).toEqual(announced);
  });

  it('le même malus rouvert est remis à 8, pas additionné ; deux malus différents tournent en parallèle', () => {
    const game = bench([LOUPE_ID, PAINT_ID]);
    const loupe = (): Slot => ({
      ...withCurse(empty(1, 3)),
      curse: { malus: 'loupe', outer: true },
    });
    putAtSocle(game, loupe());
    act(game, 'open');
    run(game, 300);
    place(game);
    place(game);
    expect(malusRemaining(game, 'loupe')).toBe(CURSE.malusDolls - 2);
    putAtSocle(game, loupe());
    act(game, 'open');
    run(game, 300);
    expect(malusRemaining(game, 'loupe')).toBe(CURSE.malusDolls);
    putAtSocle(game, { ...loupe(), curse: { malus: 'pinceau', outer: true } });
    act(game, 'open');
    run(game, 300);
    place(game);
    expect(malusRemaining(game, 'loupe')).toBe(CURSE.malusDolls - 1);
    expect(malusRemaining(game, 'pinceau')).toBe(CURSE.malusDolls - 1);
  });

  it('une maudite se garde, se peint et se regarde à la loupe', () => {
    const game = bench([GUARD_ID, PAINT_ID, LOUPE_ID]);
    game.paint.pots = 1;
    putAtSocle(game, withCurse(empty(1, 3)));
    expect(canPaint(game)).toBe(true);
    expect(canPeek(game)).toBe(true);
    perform(game, 'keep');
    expect(game.table[0]!.x).toBe(guardPoint(0).x);
  });

  it('ouvrir une Grande compte l’événement grandeOpened (objectif de A4), une fois', () => {
    const game = bench([]);
    putAtSocle(game, { ...empty(1, 3, -1), scale: num(25), outerPrice: num(650) });
    act(game, 'open');
    expect(game.events.grandeOpened).toBe(1);
    run(game, 300);
    putAtSocle(game, empty(1, 3));
    act(game, 'open');
    expect(game.events.grandeOpened).toBe(1);
  });
});

describe('collectionneur (C4)', () => {
  it('toutes les 60 poupées posées, s’il y a une case pleine : une offre de 8 poupées, × 4 le prix d’une Superbe', () => {
    const game = bench([COLLECTOR_ID, VITRINE_ID]);
    game.vitrine[2] = true;
    for (let i = 0; i < COLLECTOR.everyDolls - 1; i++) place(game);
    expect(game.collector.offer).toBeNull();
    place(game);
    expect(game.collector.offer).toEqual({ layer: 3, remaining: COLLECTOR.delay });
    expect(canCede(game)).toBe(true);
    expect(collectorGain(3).toNumber()).toBe(COLLECTOR.mult * salePrice(3, SUPERBE).toNumber());
    expect(collectorGain(3).toNumber()).toBe(512);
    expect(collectorGain(4).toNumber()).toBe(820); // fiche : « 819 » à 1 près (4 × 205 = 820)
    expect(cede(game)).toBe(true);
    expect(game.money.toNumber()).toBe(512);
    expect(game.earnedThisWorld.toNumber()).toBe(512);
    expect(game.vitrine[2]).toBe(false);
    expect(game.events.vitrine).toBe(0);
    expect(game.collector.offer).toBeNull();
    expect(game.collector.dolls).toBe(0);
    expect(game.collector.ceded).toBe(1);
    expect(cede(game)).toBe(false);
  });

  it('refuser = ne rien faire : l’offre repart après 8 poupées et la case reste pleine', () => {
    const game = bench([COLLECTOR_ID, VITRINE_ID]);
    game.vitrine[0] = true;
    game.collector.dolls = COLLECTOR.everyDolls - 1;
    place(game);
    expect(game.collector.offer?.layer).toBe(1);
    for (let i = 0; i < COLLECTOR.delay - 1; i++) place(game);
    expect(game.collector.offer?.remaining).toBe(1);
    place(game);
    expect(game.collector.offer).toBeNull();
    expect(game.collector.left).toBe(1);
    expect(game.collector.dolls).toBe(0);
    expect(game.vitrine[0]).toBe(true);
    expect(game.money.toNumber()).toBe(0);
  });

  it('vitrine vide : l’offre attend la 1re case pleine, puis s’ouvre aussitôt', () => {
    const game = bench([COLLECTOR_ID, VITRINE_ID]);
    game.collector.dolls = COLLECTOR.everyDolls - 1;
    place(game);
    place(game);
    expect(game.collector.offer).toBeNull();
    putAtSocle(game, empty(2, SUPERBE));
    store(game);
    expect(game.collector.offer?.layer).toBe(2);
  });

  it('la case demandée est tirée parmi les cases pleines, dans un flux à part, déterministe', () => {
    const v = [true, false, true, true, false];
    for (let n = 0; n < 50; n++) {
      const layer = collectorLayer(9, n, v)!;
      expect([1, 3, 4]).toContain(layer);
      expect(collectorLayer(9, n, v)).toBe(layer);
    }
    expect(collectorLayer(9, 0, emptyVitrine())).toBeNull();
    const seen = new Set(Array.from({ length: 200 }, (_, n) => collectorLayer(9, n, v)));
    expect(seen.size).toBe(3);
  });

  it('sans C4, rien ne se passe ; céder sans offre est refusé', () => {
    const game = bench([VITRINE_ID]);
    game.vitrine[0] = true;
    for (let i = 0; i < 70; i++) place(game);
    expect(game.collector.offer).toBeNull();
    expect(cede(game)).toBe(false);
    perform(game, 'cede');
    expect(game.money.toNumber()).toBe(0);
  });

  it('la manette : le clic du stick droit (bouton 11) cède', () => {
    expect(PAD.buttons.collector).toBe(11);
    expect(PAD_PRESS.get(11)).toBe('cede');
  });
});

describe('carrefour des clients (C3)', () => {
  it('Clients patients : la commande suivante est tirée dès que la précédente commence, sans nouveau tirage ensuite', () => {
    const game = bench([ORDERS_ID, PATIENT_ORDERS_ID]);
    const first = game.orders.active!.order;
    const next = game.orders.next!;
    expect(first).toEqual(drawOrder(1, 0, { golden: false, patient: true, kept: [] }));
    expect(next).toEqual(drawOrder(1, 1, { golden: false, patient: true, kept: [] }));
    expect(game.orders.count).toBe(2);
    expect(first.delay).toBe(
      orderDelay(
        ORDERS.table.find((s) => s.id === first.id)!,
        true,
      ),
    );
    // La commande finit (le client part) : la suivante devient active telle quelle, la suivante d'après est annoncée.
    game.orders.active!.remaining = 1;
    place(game);
    expect(game.orders.active).toBeNull();
    place(game); // gap 1 -> 0 : la suivante commence
    expect(game.orders.active!.order).toEqual(next);
    expect(game.orders.next).toEqual(drawOrder(1, 2, { golden: false, patient: true, kept: [] }));
    expect(game.orders.count).toBe(3);
  });

  it('sans C3a, rien n’est annoncé et le tirage est celui d’avant', () => {
    const game = bench([ORDERS_ID]);
    expect(game.orders.next).toBeNull();
    expect(game.orders.active!.order).toEqual(drawOrder(1, 0, { golden: false, patient: false }));
  });

  it('acheter C3a avec une commande en cours annonce la suivante tout de suite', () => {
    const game = bench([ORDERS_ID]);
    game.money = num(5000);
    game.events.deliver = 6;
    game.purchased.push(ORDERS_ID);
    expect(buyNode(game, PATIENT_ORDERS_ID)).toBe(true);
    expect(game.orders.next).not.toBeNull();
  });

  it('Clients pressés : délais × 0,5 (arrondi au supérieur, au moins 3), multiplicateurs × 1,5', () => {
    for (const spec of ORDERS.table) {
      expect(orderDelay(spec, false, true)).toBe(
        Math.max(ORDERS.hurried.minDelay, Math.ceil(spec.delay * ORDERS.hurried.delayFactor)),
      );
      expect(orderMult(spec, true)).toBeCloseTo(spec.mult * ORDERS.hurried.multFactor, 6);
    }
    const o2 = ORDERS.table.find((s) => s.id === 'o2')!;
    expect(orderMult(o2, true)).toBe(3.75);
    expect(orderDelay(o2, false, true)).toBe(6);
    const g1 = ORDERS.golden[0];
    expect(orderMult(g1, true)).toBe(6.75);
    const game = bench([ORDERS_ID, HURRIED_ORDERS_ID, GOLDEN_ORDERS_ID]);
    const order = game.orders.active!.order;
    const spec = [...ORDERS.table, ...ORDERS.golden].find((s) => s.id === order.id)!;
    expect(order.mult).toBe(orderMult(spec, true));
    expect(order.delay).toBe(orderDelay(spec, false, true));
    expect(demandOf({ layer: 3, note: 3 }, true)).toBe(3.75);
    expect(demandOf({ layer: 3, note: 3 })).toBe(2.5);
  });

  it('le carrefour : l’un acheté grise l’autre, jusqu’au recul', () => {
    const game = bench([ORDERS_ID]);
    game.money = num(9999);
    expect(buyNode(game, 'C3a')).toBe(false); // objectif : livrer 6 commandes
    game.events.deliver = 6;
    expect(stateOf(game, nodeById('C3a')!)).toBe('available');
    expect(stateOf(game, nodeById('C3b')!)).toBe('available');
    expect(buyNode(game, 'C3a')).toBe(true);
    expect(stateOf(game, nodeById('C3b')!)).toBe('excluded');
    expect(buyNode(game, 'C3b')).toBe(false);
    expect(game.money.toNumber()).toBe(9999 - nodeById('C3a')!.price);
  });
});

describe('carrefour de la peinture (A5)', () => {
  const paintedCoins = (
    game: Game,
    amount: number,
    layer = 2,
  ): ReturnType<typeof openedContent> => {
    const p = putAtSocle(game, coins(amount, layer));
    p.painted = true;
    act(game, 'open');
    return openedContent(game.phase as Extract<Game['phase'], { kind: 'opening' }>);
  };

  it('facteurs : 3,5 de base, 2,5 avec le vernis, 5 avec la dorure fine', () => {
    expect(paintFactorOf(bench([PAINT_ID]))).toBe(PAINT.factor);
    expect(paintFactorOf(bench([PAINT_ID, VARNISH_ID]))).toBe(PAINT_VARIANTS.varnish.factor);
    expect(paintFactorOf(bench([PAINT_ID, FINE_GILDING_ID]))).toBe(
      PAINT_VARIANTS.fineGilding.factor,
    );
    const varnish = paintedCoins(bench([PAINT_ID, VARNISH_ID]), 20);
    expect(varnish.kind === 'coins' && varnish.amount.toNumber()).toBe(50);
    const fine = paintedCoins(bench([PAINT_ID, FINE_GILDING_ID]), 20, 3);
    expect(fine.kind === 'coins' && fine.amount.toNumber()).toBe(100);
    const base = paintedCoins(bench([PAINT_ID]), 20);
    expect(base.kind === 'coins' && base.amount.toNumber()).toBe(70);
  });

  it('vernis : une poupée peinte qui s’ouvre vide rend le pot (jamais plus que le maximum)', () => {
    const game = bench([PAINT_ID, VARNISH_ID]);
    game.paint.pots = 0;
    const p = putAtSocle(game, empty(2, 3));
    p.painted = true;
    act(game, 'open');
    run(game, 300);
    expect(game.paint.pots).toBe(1);
    // Au maximum : pas de pot en trop.
    const full = bench([PAINT_ID, VARNISH_ID]);
    full.paint.pots = 1;
    const q = putAtSocle(full, empty(2, 3));
    q.painted = true;
    act(full, 'open');
    run(full, 300);
    expect(full.paint.pots).toBe(1);
    // Sans vernis : le pot est perdu comme avant.
    const plain = bench([PAINT_ID]);
    plain.paint.pots = 0;
    const r = putAtSocle(plain, empty(2, 3));
    r.painted = true;
    act(plain, 'open');
    run(plain, 300);
    expect(plain.paint.pots).toBe(0);
  });

  it('le vernis rend PAINT_VARIANTS.varnish.refundPots pots, pas un nombre écrit en dur', () => {
    const refund = PAINT_VARIANTS as unknown as { varnish: { refundPots: number } };
    const old = refund.varnish.refundPots;
    refund.varnish.refundPots = 2;
    try {
      const game = bench([PAINT_ID, SECOND_POT_ID, VARNISH_ID]);
      game.paint.pots = 0;
      const p = putAtSocle(game, empty(2, 3));
      p.painted = true;
      act(game, 'open');
      run(game, 300);
      expect(game.paint.pots).toBe(2);
    } finally {
      refund.varnish.refundPots = old;
    }
  });

  it('vernis : un piège ou des pièces ne rendent rien', () => {
    const game = bench([PAINT_ID, VARNISH_ID]);
    game.paint.pots = 0;
    const p = putAtSocle(game, coins(10));
    p.painted = true;
    act(game, 'open');
    run(game, 300);
    expect(game.paint.pots).toBe(0);
  });

  it('dorure fine : peindre sous la couche 3 est refusé, à partir de la couche 3 permis', () => {
    const game = bench([PAINT_ID, FINE_GILDING_ID]);
    game.paint.pots = 1;
    putAtSocle(game, empty(2, 3));
    expect(canPaint(game)).toBe(false);
    expect(paint(game)).toBe(false);
    expect(game.paint.pots).toBe(1);
    putAtSocle(game, empty(3, 3));
    expect(canPaint(game)).toBe(true);
    expect(paint(game)).toBe(true);
    expect(game.events.paint).toBe(1);
    expect(game.paint.uses).toBe(1);
  });

  it('le carrefour A5 : l’objectif « Peins 5 poupées », puis un seul des deux', () => {
    const game = bench([PAINT_ID, SECOND_POT_ID, GRANDE_ID]);
    game.money = num(9999);
    expect(buyNode(game, 'A5a')).toBe(false);
    game.events.paint = 5;
    expect(buyNode(game, 'A5b')).toBe(true);
    expect(buyNode(game, 'A5a')).toBe(false);
    expect(stateOf(game, nodeById('A5a')!)).toBe('excluded');
  });
});

describe('objectif du collectionneur : cases pleines de la vitrine', () => {
  it('C4 demande 2 cases pleines, deux parents (C2 et V1)', () => {
    const game = bench([VITRINE_ID, GOLDEN_ORDERS_ID]);
    game.money = num(9999);
    expect(stateOf(game, nodeById('C4')!)).toBe('objective');
    game.vitrine[0] = true;
    game.vitrine[1] = true;
    game.events.vitrine = 2;
    expect(stateOf(game, nodeById('C4')!)).toBe('available');
    expect(buyNode(game, 'C4')).toBe(true);
    expect(bench([VITRINE_ID]).purchased).not.toContain('C4');
  });
});

describe('sauvegarde version 3', () => {
  function veteran(): Game {
    const game = createGame(9, {
      owned: [LOUPE_ID, PAINT_ID, ORDERS_ID, VITRINE_ID, COLLECTOR_ID, CURSE_ID],
    });
    game.money = num(777);
    game.earnedThisWorld = num(12345);
    game.vitrine = [true, false, true, false, false];
    game.events.vitrine = 2;
    game.events.keepSuperbe = 3;
    game.events.sellSilent = 2;
    game.events.grandeOpened = 1;
    game.events.paint = 4;
    game.malus = [{ kind: 'pinceau', remaining: 5 }];
    game.cursesOpened = 2;
    game.collector = { dolls: 33, count: 4, offer: { layer: 3, remaining: 6 }, ceded: 1, left: 2 };
    game.orders.next = drawOrder(9, 5, { golden: false, patient: true });
    return game;
  }

  it('version courante : 3 ; un aller-retour garde tout', () => {
    expect(SAVE_VERSION).toBe(3);
    const game = veteran();
    const loaded = decodeSave(encodeSave(game))!;
    expect(loaded).not.toBeNull();
    expect(loaded.earnedThisWorld.toNumber()).toBe(12345);
    expect(loaded.vitrine).toEqual([true, false, true, false, false]);
    expect(loaded.events).toEqual(game.events);
    expect(loaded.malus).toEqual([{ kind: 'pinceau', remaining: 5 }]);
    expect(loaded.cursesOpened).toBe(2);
    expect(loaded.collector).toEqual(game.collector);
    expect(loaded.orders.next).toEqual(game.orders.next);
    expect(copeaux(loaded)).toBe(copeaux(game));
    expect(encodeSave(loaded)).toBe(encodeSave(game));
  });

  it('migration v2 -> v3 : tout à zéro ou vide, les événements existants gardés, paint repris de paint.uses', () => {
    const base = snapshot(
      createGame(9, { owned: [LOUPE_ID, PAINT_ID, ORDERS_ID] }),
    ) as unknown as Record<string, unknown>;
    const v2: Record<string, unknown> = { ...base };
    for (const key of ['earnedThisWorld', 'vitrine', 'malus', 'cursesOpened', 'collector'])
      delete v2[key];
    v2['events'] = { peek: 3, deliver: 2 };
    v2['paint'] = { pots: 1, counter: 0, uses: 4 };
    v2['orders'] = { active: null, gap: 1, count: 3, filled: 2, left: 1, stats: {} }; // sans `next`
    const body: SaveEnvelope = { version: 2, checksum: checksum(JSON.stringify(v2)), data: v2 };
    const game = decodeSave(JSON.stringify(body))!;
    expect(game).not.toBeNull();
    expect(game.events).toEqual({ ...emptyEvents(), peek: 3, deliver: 2, paint: 4 });
    expect(game.earnedThisWorld.toNumber()).toBe(0);
    expect(game.vitrine).toEqual(emptyVitrine());
    expect(game.malus).toEqual([]);
    expect(game.cursesOpened).toBe(0);
    expect(game.collector).toEqual({ dolls: 0, count: 0, offer: null, ceded: 0, left: 0 });
    expect(game.orders.next).toBeNull();
    // Réécrite, elle est en version 3 et se relit à l'identique.
    expect((JSON.parse(encodeSave(game)) as SaveEnvelope).version).toBe(3);
    expect(encodeSave(decodeSave(encodeSave(game))!)).toBe(encodeSave(game));
  });

  it('une version 3 abîmée est refusée, sans exception', () => {
    const data = snapshot(veteran()) as unknown as Record<string, unknown>;
    const wrap = (d: unknown): string =>
      JSON.stringify({ version: 3, checksum: checksum(JSON.stringify(d)), data: d });
    expect(decodeSave(wrap(data))).not.toBeNull();
    expect(decodeSave(wrap({ ...data, vitrine: [true, false] }))).toBeNull();
    expect(decodeSave(wrap({ ...data, vitrine: [1, 0, 0, 0, 0] }))).toBeNull();
    expect(decodeSave(wrap({ ...data, malus: [{ kind: 'x', remaining: 3 }] }))).toBeNull();
    expect(
      decodeSave(
        wrap({
          ...data,
          malus: [
            { kind: 'loupe', remaining: 3 },
            { kind: 'loupe', remaining: 2 },
          ],
        }),
      ),
    ).toBeNull();
    expect(
      decodeSave(
        wrap({
          ...data,
          collector: { dolls: 1, count: 1, ceded: 0, left: 0, offer: { layer: 9, remaining: 2 } },
        }),
      ),
    ).toBeNull();
    expect(decodeSave(wrap({ ...data, earnedThisWorld: '-5' }))).toBeNull();
    expect(decodeSave(wrap({ ...data, events: { peek: 0, deliver: 0 } }))).toBeNull();
    expect(decodeSave(wrap({ ...data, cursesOpened: -1 }))).toBeNull();
    expect(
      decodeSave(wrap({ ...data, orders: { ...snapshot(veteran()).orders, next: { id: 1 } } })),
    ).toBeNull();
    expect(
      decodeSave(JSON.stringify({ version: 4, checksum: checksum('{}'), data: {} })),
    ).toBeNull();
  });

  it('une vente en cours est terminée dans la sauvegarde, gains compris', () => {
    const game = bench([]);
    putAtSocle(game, empty(2, 3));
    act(game, 'sell');
    const data = snapshot(game);
    expect(data.earnedThisWorld).toBe(String(salePrice(2, 3).toNumber()));
  });
});

describe('Y long à la manette (vitrine) et touches', () => {
  const Y = PAD.buttons.keep;
  const frame = (down: boolean, held: number): PadFrame => {
    const pressed: boolean[] = [];
    const heldList: number[] = [];
    pressed[Y] = down;
    heldList[Y] = held;
    return { pressed, held: heldList, stickX: 0, stickY: 0 };
  };

  it('sans V1 : Y garde dès l’appui', () => {
    expect(padCommands(frame(false, 0), frame(true, 0), false, false)).toEqual(['keep']);
  });

  it('avec V1 : l’appui seul ne fait rien ; relâché avant 0,6 s il garde ; tenu 0,6 s il range, une seule fois', () => {
    expect(padCommands(frame(false, 0), frame(true, 0), false, true)).toEqual([]);
    expect(padCommands(frame(true, 0.3), frame(true, 0.4), false, true)).toEqual([]);
    expect(padCommands(frame(true, 0.5), frame(false, 0), false, true)).toEqual(['keep']);
    expect(padCommands(frame(true, 0.55), frame(true, 0.62), false, true)).toEqual(['store']);
    expect(padCommands(frame(true, 0.62), frame(true, 0.7), false, true)).toEqual([]);
    expect(padCommands(frame(true, 0.7), frame(false, 0), false, true)).toEqual([]); // rangé : pas de garde au relâchement
  });
});
