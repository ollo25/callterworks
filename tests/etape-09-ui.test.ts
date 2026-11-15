// Étape 9b, l'interface en fonctions pures : vitrine, collectionneur, maudites, malus, copeaux (P★), carrefours en deux temps,
// commande suivante, glisser vers le collectionneur. Aucun DOM : chaque phrase est calculée pour l'état de la partie.
import { describe, expect, it } from 'vitest';
import { collectorGain, SUPERBE_NOTE } from '../src/core/collection.ts';
import {
  createGame,
  grabPlaced,
  moveGrab,
  storeRefusal,
  type Game,
  type Slot,
} from '../src/core/game.ts';
import { formatNum, num } from '../src/core/numbers.ts';
import type { Order } from '../src/core/orders.ts';
import { COPEAUX, CURSE, VITRINE } from '../src/data/balance.ts';
import { TEXTS } from '../src/data/texts.ts';
import { nodeById, POUPEE_DU_MONDE_ID, TREE } from '../src/data/tree.ts';
import { VITRINE_CASES } from '../src/data/workbench.ts';
import { createGestures } from '../src/input/gestures.ts';
import { needsConfirm, pressBuy, pressCancel, stillArmed } from '../src/ui/confirmModel.ts';
import { keepHintText } from '../src/ui/keepModel.ts';
import {
  collectorModel,
  copeauxLines,
  curseLabel,
  dropHint,
  malusLines,
  storeAimLine,
  storeButtonShown,
  storeRefusalText,
  vitrineModel,
} from '../src/ui/showcaseModel.ts';
import { buildTreeModel } from '../src/ui/treeModel.ts';
import { clearBench, putAtSocle } from './helpers.ts';

const slot = (layer: number, note: number, extra: Partial<Slot> = {}): Slot => ({
  index: 1,
  doll: { layer, note, content: { kind: 'empty' } },
  ...extra,
});

function game(owned: string[] = []): Game {
  const g = createGame(1, { owned });
  clearBench(g);
  g.belt.length = 0;
  g.lastDepartTick = 1e9;
  return g;
}

describe('vitrine : étiquettes des cases', () => {
  it('case vide « Couche 3 · Superbe », pleine « ✓ Couche 3 · +1 copeau » (coche ET mot)', () => {
    const g = game(['V1']);
    g.vitrine[2] = true;
    const m = vitrineModel(g);
    expect(m.cases).toHaveLength(5);
    expect(m.cases[0]!.text).toBe('Couche 1 · Superbe');
    expect(m.cases[2]!.text).toBe(`✓ Couche 3 · +${VITRINE.perCase} copeau`);
    expect(m.cases[2]!.full).toBe(true);
    expect(m.summary).toBe('Vitrine 1/5');
    expect(m.copeaux).toBe(`+${VITRINE.perCase} copeau au recul`);
  });

  it('vitrine pleine : « 5/5 · +3 copeaux », et les copeaux au recul comptent le bonus', () => {
    const g = game(['V1']);
    g.vitrine.fill(true);
    const m = vitrineModel(g);
    expect(m.full).toBe(true);
    expect(m.summary).toBe(`Vitrine 5/5 · +${VITRINE.fullBonus} copeaux`);
    expect(m.copeaux).toBe(`+${5 * VITRINE.perCase + VITRINE.fullBonus} copeaux au recul`);
  });

  it('une Superbe visée dont la case est libre : « ▣ Vitrine : case 3 libre · +1 copeau au recul (définitif) »', () => {
    const g = game(['V1']);
    expect(storeAimLine(g, slot(3, SUPERBE_NOTE), false, true)).toBe(
      '▣ Vitrine : case 3 libre · +1 copeau au recul (définitif)',
    );
    expect(storeAimLine(g, slot(3, SUPERBE_NOTE), true, true)).toContain(
      '(la peinture ne compte pas)',
    );
    expect(storeAimLine(g, slot(3, SUPERBE_NOTE - 1), false, true)).toBeNull();
    expect(storeAimLine(g, slot(3, SUPERBE_NOTE), false, false)).toBeNull(); // sans V1
    g.vitrine[2] = true;
    expect(storeAimLine(g, slot(3, SUPERBE_NOTE), false, true)).toBeNull(); // case pleine
    expect(
      storeAimLine(g, slot(1, SUPERBE_NOTE, { scale: num(25), outerPrice: num(650) }), false, true),
    ).toBeNull(); // la Grande
  });

  it('le bouton Ranger n’est visible que si la poupée visée peut être rangée (ou le pourra tout de suite)', () => {
    const g = game(['V1']);
    expect(storeButtonShown(storeRefusal(g))).toBe(false); // rien de visé
    const p = putAtSocle(g, slot(3, SUPERBE_NOTE));
    p.readTick = g.tick - 100;
    expect(storeButtonShown(storeRefusal(g))).toBe(true);
    p.readTick = g.tick; // encore en lecture : le bouton est là, grisé
    expect(storeRefusal(g)).toBe('tooSoon');
    expect(storeButtonShown('tooSoon')).toBe(true);
    expect(storeButtonShown('busy')).toBe(true);
    for (const reason of ['locked', 'noTarget', 'grande', 'notSuperbe', 'caseFull'] as const) {
      expect(storeButtonShown(reason)).toBe(false);
    }
    p.slot = slot(3, SUPERBE_NOTE - 1);
    p.readTick = g.tick - 100;
    expect(storeButtonShown(storeRefusal(g))).toBe(false); // pas une Superbe
    expect(storeButtonShown(storeRefusal(game([])))).toBe(false); // sans V1
  });

  it('les refus se disent en mots', () => {
    expect(storeRefusalText('notSuperbe')).toBe('Seulement une Superbe');
    expect(storeRefusalText('grande')).toBe('Pas la Grande');
    expect(storeRefusalText('caseFull', 2)).toBe('Case 2 déjà pleine');
    expect(storeRefusalText('tooSoon')).toBe('');
  });

  it('glisser : l’étiquette de la case sous le pointeur dit « Ranger ici » ou pourquoi pas', () => {
    const g = game(['V1']);
    const p = putAtSocle(g, slot(3, SUPERBE_NOTE));
    grabPlaced(g, p.id);
    moveGrab(g, 0, 0);
    expect(dropHint(g)).toBeNull(); // pas au-dessus de la vitrine
    const c = VITRINE_CASES[2]!;
    moveGrab(g, c.x, c.z);
    expect(dropHint(g)).toEqual({ index: 2, ok: true, text: TEXTS.vitrineHere });
    g.vitrine[2] = true;
    expect(dropHint(g)).toEqual({ index: 2, ok: false, text: 'Case 3 déjà pleine' });
    g.table[0]!.slot = slot(3, SUPERBE_NOTE - 1);
    expect(dropHint(g)?.text).toBe('Seulement une Superbe');
  });

  it('glisser : l’étiquette suit la case sous le pointeur (le point du sol), pas celle de la couche', () => {
    const g = game(['V1']);
    const p = putAtSocle(g, slot(3, SUPERBE_NOTE));
    grabPlaced(g, p.id);
    const first = VITRINE_CASES[0]!;
    moveGrab(g, first.x, first.z);
    expect(dropHint(g)).toEqual({ index: 0, ok: true, text: `${TEXTS.vitrineHereElse} 3` });
    const last = VITRINE_CASES[4]!;
    moveGrab(g, 0, 0, { x: last.x, z: last.z }); // le plan de saisie tombe ailleurs, le sol sur la case 5
    expect(dropHint(g)?.index).toBe(4);
    moveGrab(g, first.x, first.z, { x: 0, z: 0 }); // le plan de saisie est sur une case, pas le sol
    expect(dropHint(g)).toBeNull();
  });
});

describe('collectionneur : la carte', () => {
  it('offre, couche, gain, poupées restantes ; rien sans C4 ni sans offre', () => {
    const g = game(['V1', 'C4']);
    expect(collectorModel(g, true)).toBeNull();
    g.vitrine[3] = true;
    g.collector.offer = { layer: 4, remaining: 8 };
    const m = collectorModel(g, true)!;
    expect(m.title).toBe('Le collectionneur veut ta Superbe de couche 4');
    expect(m.gain).toBe(formatNum(collectorGain(4)));
    expect(m.leaves).toBe('repart dans 8 poupées');
    expect(m.canCede).toBe(true);
    g.collector.offer = { layer: 4, remaining: 1 };
    expect(collectorModel(g, true)!.leaves).toBe('repart dans 1 poupée');
    expect(collectorModel(g, false)).toBeNull();
    g.vitrine[3] = false;
    expect(collectorModel(g, true)!.canCede).toBe(false);
  });
});

describe('maudites : étiquette, bandeau, malus actifs', () => {
  it('la maudite fermée dit son malus et sa durée avant qu’on l’ouvre (☾ + mot, jamais la couleur seule)', () => {
    const label = curseLabel(slot(2, 3, { curse: { malus: 'pinceau', outer: true } }))!;
    expect(label.tag).toBe('☾ maudite');
    expect(label.banner).toContain('☾ maudite');
    expect(label.banner).toContain(`prix × ${CURSE.priceFactor}`);
    expect(label.banner).toContain(`pinceau sec (${CURSE.malusDolls} poupées)`);
    expect(label.banner).toContain(
      `vendue fermée : prix × ${String(CURSE.sellFactor).replace('.', ',')}`,
    );
  });

  it('une poupée de sa chaîne : « ☾ × 4 » et un bandeau complet ; une poupée ordinaire : rien', () => {
    const chain = curseLabel(slot(3, 3, { curse: { malus: 'loupe', outer: false } }))!;
    expect(chain.tag).toBe(`☾ × ${CURSE.priceFactor}`);
    expect(chain.banner).toBe(`☾ chaîne maudite : prix × ${CURSE.priceFactor}`);
    expect(curseLabel(slot(3, 3))).toBeNull();
  });

  it('les malus en cours : nom et poupées restantes, dans l’ordre fixe', () => {
    const g = game();
    expect(malusLines(g)).toEqual([]);
    g.malus.push({ kind: 'clients', remaining: 1 }, { kind: 'loupe', remaining: 6 });
    const lines = malusLines(g);
    expect(lines.map((l) => l.kind)).toEqual(['loupe', 'clients']);
    expect(lines[0]!.text).toBe('☾ loupe aveugle : encore 6 poupées');
    expect(lines[1]!.text).toBe('☾ clients absents : encore 1 poupée');
    expect(lines[0]!.short).toBe('☾ aveugle : 6');
  });
});

describe('P★ : les copeaux comptés', () => {
  it('« Au recul : N copeaux (a pièces gagnées · b vitrine) » et la phrase de la fiche, sans bouton', () => {
    const g = game(['V1']);
    g.earnedThisWorld = num(COPEAUX.coinDivisor * 16); // √16 = 4
    g.vitrine[0] = true;
    g.vitrine[1] = true;
    const [line, sentence] = copeauxLines(g);
    expect(line).toBe(
      `Au recul : ${4 + 2 * VITRINE.perCase} copeaux (4 pièces gagnées · 2 vitrine)`,
    );
    expect(sentence).toBe('Les copeaux achèteront des améliorations permanentes (arbre des mains)');
    const card = buildTreeModel(g)
      .columns.flat()
      .flatMap((s) => s.cards)
      .find((c) => c.id === POUPEE_DU_MONDE_ID)!;
    expect(card.kind).toBe('soon');
    expect(card.effect).toBe(`${line}\n${sentence}`);
    expect(card.shortcut).toBeNull(); // aucun bouton, aucune dépense
    expect(card.price).toBe(TEXTS.nodeSoon);
  });
});

describe('carrefours en deux temps', () => {
  const c3a = nodeById('C3a')!;
  const c3b = nodeById('C3b')!;
  const r1 = nodeById('R1')!;

  it('un nœud ordinaire s’achète au 1er appui ; un carrefour demande un 2e appui', () => {
    expect(needsConfirm(r1)).toBe(false);
    expect(needsConfirm(c3a)).toBe(true);
    expect(pressBuy(null, r1, true)).toEqual({ armed: null, buy: 'R1' });
    expect(pressBuy(null, c3a, true)).toEqual({ armed: 'C3a', buy: null });
    expect(pressBuy('C3a', c3a, true)).toEqual({ armed: null, buy: 'C3a' });
  });

  it('un autre carrefour déplace l’attente ; un nœud pas achetable l’annule', () => {
    expect(pressBuy('C3a', c3b, true)).toEqual({ armed: 'C3b', buy: null });
    expect(pressBuy('C3a', c3a, false)).toEqual({ armed: null, buy: null });
  });

  it('Échap / B annule l’attente d’abord (le panneau reste ouvert), sinon il se ferme', () => {
    expect(pressCancel('C3a')).toEqual({ armed: null, consumed: true });
    expect(pressCancel(null)).toEqual({ armed: null, consumed: false });
  });

  it('l’attente tombe si le curseur quitte la carte ou si le nœud n’est plus achetable', () => {
    expect(stillArmed('C3a', 'C3a', true)).toBe('C3a');
    expect(stillArmed('C3a', 'C3b', true)).toBeNull();
    expect(stillArmed('C3a', 'C3a', false)).toBeNull();
    expect(stillArmed(null, 'C3a', true)).toBeNull();
  });

  it('la carte dit le choix en mots : en attente, « Choisi », « Fermé : tu as choisi … · rechoisi au recul »', () => {
    const g = createGame(1, { owned: ['C1'] });
    g.money = num(1e6);
    g.events.deliver = 99;
    const cardOf = (armed: string | null, id: string) =>
      buildTreeModel(g, TREE, armed)
        .columns.flat()
        .flatMap((s) => s.cards)
        .find((c) => c.id === id)!;
    expect(cardOf(null, 'C3a').fork).toBe(TEXTS.forkHint);
    expect(cardOf(null, 'C3a').armed).toBe(false);
    const armed = cardOf('C3a', 'C3a');
    expect(armed.armed).toBe(true);
    expect(armed.status).toContain(TEXTS.forkConfirm);
    expect(armed.status).toContain('[Entrée]');
    expect(armed.status).toContain('[Échap]');
    expect(cardOf('C3a', 'C3b').armed).toBe(false);
    g.purchased.push('C3b');
    expect(cardOf(null, 'C3b').status).toBe(TEXTS.forkChosen);
    expect(cardOf(null, 'C3a').status).toBe(
      `${TEXTS.nodeExcluded} Clients pressés ${TEXTS.forkClosedSuffix}`,
    );
    expect(cardOf(null, 'C3a').state).toBe('excluded');
  });
});

describe('C3a : la commande suivante', () => {
  const next: Order = {
    id: 'o3',
    layer: 3,
    minNote: 3,
    mult: 2.5,
    painted: false,
    delay: 20,
  };

  it('une poupée gardée que la commande suivante veut : « Le client suivant la paiera × 2,5 »', () => {
    expect(keepHintText(slot(3, 4), false, next)).toBe('Le client suivant la paiera × 2,5');
  });

  it('sans commande suivante, ou si elle ne veut pas cette poupée : la ligne d’avant', () => {
    expect(keepHintText(slot(3, 4))).toBe(keepHintText(slot(3, 4), false, null));
    expect(keepHintText(slot(3, 4), false, { ...next, layer: 4 })).toBe(keepHintText(slot(3, 4)));
    expect(keepHintText(slot(3, 2), false, next)).toBe(keepHintText(slot(3, 2)));
  });
});

describe('glisser la Superbe de la vitrine sur la carte du collectionneur', () => {
  function mouse(over: boolean, offered: number | null) {
    const sent: unknown[] = [];
    const gestures = createGestures({
      pick: () => null,
      toFelt: () => null,
      dispatch: (c) => sent.push(c),
      pickCedable: (px) => (offered !== null && px > 900 ? offered : null),
      overCollector: () => over,
    });
    return { gestures, sent };
  }

  it('la saisir sur sa case et la lâcher sur la carte cède', () => {
    const { gestures, sent } = mouse(true, 3);
    gestures.down(1000, 400, 0);
    gestures.move(900, 500);
    gestures.up();
    expect(sent).toEqual(['cede']);
  });

  it('le glisser d’une poupée envoie le point du sol sous le curseur (la case visée), pas seulement celui du feutre', () => {
    const sent: unknown[] = [];
    const gestures = createGestures({
      pick: () => ({ id: 7, x: 0, z: 0 }),
      toFelt: (px) => ({ x: px / 100, z: 1 }),
      toGround: (px) => ({ x: px / 100 + 1, z: 2 }),
      dispatch: (c) => sent.push(c),
    });
    gestures.down(100, 100, 0);
    gestures.move(300, 100);
    expect(sent.at(-1)).toEqual({ kind: 'move', x: 2, z: 0, ground: { x: 4, z: 2 } }); // le décalage de saisie ne touche pas le sol
  });

  it('lâchée ailleurs, ou sans avoir bougé, ou saisie hors de la case demandée : rien', () => {
    const away = mouse(false, 3);
    away.gestures.down(1000, 400, 0);
    away.gestures.move(900, 500);
    away.gestures.up();
    expect(away.sent).toEqual([]);

    const still = mouse(true, 3);
    still.gestures.down(1000, 400, 0);
    still.gestures.up();
    expect(still.sent).toEqual([]);

    const none = mouse(true, null);
    none.gestures.down(1000, 400, 0);
    none.gestures.move(900, 500);
    none.gestures.up();
    expect(none.sent).toEqual([]);
  });
});
