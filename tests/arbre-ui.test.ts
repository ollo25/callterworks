// Panneau de l'arbre (étape 8b) : modèle des cartes (quatre états écrits en mots, silhouettes, objectifs lointains), curseur,
// commandes clavier et manette du panneau, Secouer et Garder à la souris. Rien ici ne touche au DOM.
import { describe, expect, it } from 'vitest';
import {
  buyGrande,
  canKeep,
  canShake,
  createGame,
  freeGuardSlots,
  grandeOffer,
  keep,
  perform,
  targetPlaced,
  type Game,
} from '../src/core/game.ts';
import { num } from '../src/core/numbers.ts';
import { nodeState } from '../src/core/tree.ts';
import { TEXTS } from '../src/data/texts.ts';
import { FAR_GOALS, TREE, TREE_COLUMNS, type TreeNode } from '../src/data/tree.ts';
import { TREE_KEYS } from '../src/data/controls.ts';
import { PAD, SOCLE } from '../src/data/workbench.ts';
import { commandForKey } from '../src/input/controls.ts';
import { EMPTY_PAD, padCommands, type PadFrame } from '../src/input/gamepad.ts';
import { createGestures } from '../src/input/gestures.ts';
import { PAD_TREE_BUTTONS, treePadCommands, uiCommandForKey } from '../src/input/tree.ts';
import {
  buildTreeModel,
  countAvailable,
  focusColumns,
  grandeLockText,
  moveCursor,
  type CardModel,
  type TreeModel,
} from '../src/ui/treeModel.ts';
import { clearBench, putAt, putAtSocle } from './helpers.ts';

const cards = (model: TreeModel): CardModel[] =>
  model.columns.flatMap((column) => column.flatMap((section) => [...section.cards]));
const cardOf = (model: TreeModel, id: string): CardModel => {
  const card = cards(model).find((c) => c.id === id);
  if (card === undefined) throw new Error(`carte ${id} absente`);
  return card;
};
const pad = (down: Record<number, boolean>): PadFrame => {
  const pressed: boolean[] = [];
  for (const [index, value] of Object.entries(down)) pressed[Number(index)] = value;
  return { pressed, stickX: 0, stickY: 0 };
};

describe('modèle du panneau : quatre états lisibles sans la couleur', () => {
  it('chaque état s écrit en mots, et ces mots diffèrent d un état à l autre', () => {
    // Départ : 0 pièce. Carnet (C1) : trop cher ; Loupe donnée gratuitement via owned pour que Secouer soit proposé.
    const game = createGame(1, { owned: ['R1'] });
    game.money = num(0);
    const poor = cardOf(buildTreeModel(game), 'C1');
    const owned = cardOf(buildTreeModel(game), 'R1');
    const objective = cardOf(buildTreeModel(game), 'R3');
    const locked = cardOf(buildTreeModel(game), 'M3');
    game.money = num(5000);
    const available = cardOf(buildTreeModel(game), 'C1');
    expect(owned.state).toBe('owned');
    expect(poor.state).toBe('poor');
    expect(objective.state).toBe('objective');
    expect(locked.state).toBe('locked');
    expect(available.state).toBe('available');
    expect(owned.status).toBe(TEXTS.nodeOwned);
    expect(available.status).toBe(TEXTS.shopBuy);
    expect(poor.status.startsWith(TEXTS.shopMissing)).toBe(true);
    expect(poor.status).toContain('300'); // « encore 300 »
    expect(objective.status).toContain('(0/3)');
    expect(objective.progress).toBe(0);
    expect(locked.status.startsWith(TEXTS.nodeAfter)).toBe(true);
    const words = new Set([
      owned.status,
      available.status,
      poor.status,
      objective.status,
      locked.status,
    ]);
    expect(words.size).toBe(5);
    // Le prix est écrit sauf pour un nœud acheté.
    expect(owned.price).toBe('');
    expect(available.price).toBe('300');
    expect(poor.price).toBe('300');
  });

  it('l avancement d un objectif suit les regards à la loupe', () => {
    const game = createGame(1, { owned: ['R1'] });
    game.events.peek = 2;
    const card = cardOf(buildTreeModel(game), 'R3');
    expect(card.status).toContain('(2/3)');
    expect(card.progress).toBe(66);
  });

  it('un carrefour grisé dit quel nœud a été pris', () => {
    const fork: TreeNode[] = [
      { ...TREE[0]!, id: 'X1', name: 'Vernis', parents: [], exclusiveWith: 'X2' },
      { ...TREE[0]!, id: 'X2', name: 'Dorure', parents: [], exclusiveWith: 'X1' },
    ];
    const game = createGame(1);
    game.purchased.push('X1');
    const model = buildTreeModel(game, fork);
    expect(nodeState(game, fork[1]!)).toBe('excluded');
    const card = cardOf(model, 'X2');
    expect(card.state).toBe('excluded');
    expect(card.status).toBe(`${TEXTS.nodeExcluded} Vernis ${TEXTS.forkClosedSuffix}`);
  });

  it('le raccourci 1 à 3 est écrit sur les trois premiers nœuds proposés, les moins chers d abord', () => {
    const game = createGame(1);
    const model = buildTreeModel(game);
    const keyed = cards(model)
      .filter((c) => c.shortcut !== null)
      .sort((a, b) => Number(a.shortcut) - Number(b.shortcut))
      .map((c) => c.id);
    expect(keyed).toEqual(['R1', 'C1', 'M1']); // 70, 300, 450 : la touche 1 achète R1, la 2 C1, la 3 M1
  });

  it('le nombre de nœuds achetables est celui de l état de la partie', () => {
    const game = createGame(1);
    expect(countAvailable(game)).toBe(0);
    game.money = num(100);
    expect(countAvailable(game)).toBe(1); // la Loupe
    expect(buildTreeModel(game).availableCount).toBe(1);
    game.money = num(5000);
    expect(countAvailable(game)).toBe(buildTreeModel(game).availableCount);
    expect(countAvailable(game)).toBeGreaterThan(3);
  });
});

describe('modèle du panneau : enfants, silhouettes et objectifs lointains', () => {
  /** Une chaîne a -> b -> c -> d de la branche « regard ». */
  const chain = (): TreeNode[] => {
    const base = TREE[0]!;
    const node = (id: string, parents: string[]): TreeNode => ({
      ...base,
      id,
      name: `Nœud ${id}`,
      branch: 'regard',
      parents,
    });
    return [node('a', []), node('b', ['a']), node('c', ['b']), node('d', ['c'])];
  };

  it('les enfants d un nœud proposé sont en entier, les petits-enfants en silhouette, les suivants cachés', () => {
    const game = createGame(1);
    const model = buildTreeModel(game, chain());
    expect(cardOf(model, 'a').kind).toBe('node');
    expect(cardOf(model, 'b').kind).toBe('node'); // enfant d'un nœud proposé
    const silhouette = cardOf(model, 'c');
    expect(silhouette.kind).toBe('silhouette');
    expect(silhouette.name).toBe(TEXTS.nodeUnknown);
    expect(silhouette.effect).toBe('');
    expect(silhouette.price).toBe('');
    expect(silhouette.status).toBe(TEXTS.nodeUnknownHint);
    expect(cards(model).some((c) => c.id === 'd')).toBe(false); // caché
  });

  it('acheter un nœud révèle le suivant', () => {
    const game = createGame(1);
    game.purchased.push('a');
    const model = buildTreeModel(game, chain());
    expect(cardOf(model, 'c').kind).toBe('node'); // enfant d'un nœud proposé (b)
    expect(cardOf(model, 'd').kind).toBe('silhouette');
  });

  it('une silhouette n est pas une carte où le curseur se pose', () => {
    const game = createGame(1);
    const model = buildTreeModel(game, chain());
    const ids = focusColumns(model).flat();
    expect(ids).toContain('a');
    expect(ids).not.toContain('c');
  });

  it('trois objectifs lointains sont montrés dès 0:00, avec leur chemin', () => {
    const game = createGame(1);
    const model = buildTreeModel(game);
    const far = cards(model).filter((c) => c.path !== null);
    expect(far.map((c) => c.id)).toEqual(FAR_GOALS.map((g) => g.id));
    expect(far).toHaveLength(3);
    expect(cardOf(model, 'A3').kind).toBe('node'); // la Grande : un vrai nœud achetable
    expect(cardOf(model, 'T1').kind).toBe('soon');
    expect(cardOf(model, 'P★').kind).toBe('soon');
    expect(cardOf(model, 'T1').price).toBe(TEXTS.nodeSoon);
    expect(cardOf(model, 'A3').path).toContain('Peinture dorée');
    expect(cardOf(model, 'P★').path).toContain('La Grande');
  });

  it('chaque nœud de l arbre est dans une seule carte : la Grande dans les objectifs lointains, pas dans sa branche', () => {
    const game = createGame(1);
    const ids = cards(buildTreeModel(game)).map((c) => c.id);
    for (const node of TREE) expect(ids.filter((id) => id === node.id)).toHaveLength(1);
    const audace = buildTreeModel(game)
      .columns.flat()
      .find((s) => s.id === 'audace')!;
    expect(audace.cards.map((c) => c.id)).toEqual(['A1', 'A2', 'A4', 'A5a', 'A5b']);
  });

  it('les deux colonnes viennent des données (data/tree.ts)', () => {
    const model = buildTreeModel(createGame(1));
    expect(model.columns.map((column) => column.map((s) => s.id))).toEqual(
      TREE_COLUMNS.map((column) => [...column]),
    );
  });

  it('la signature change quand une carte change, et pas sinon', () => {
    const game = createGame(1);
    const first = buildTreeModel(game).signature;
    expect(buildTreeModel(game).signature).toBe(first);
    game.money = num(70);
    expect(buildTreeModel(game).signature).not.toBe(first);
  });
});

describe('curseur du panneau', () => {
  const model = (): TreeModel => {
    const game = createGame(1);
    game.money = num(5000);
    return buildTreeModel(game);
  };

  it('sans curseur, il se pose sur la première carte', () => {
    const m = model();
    const first = focusColumns(m)[0]![0]!;
    expect(moveCursor(m, null, 'down')).toBe(first);
    expect(moveCursor(m, 'inconnu', 'up')).toBe(first);
  });

  it('haut et bas parcourent la colonne et s arrêtent aux bouts', () => {
    const m = model();
    const left = focusColumns(m)[0]!;
    expect(moveCursor(m, left[0]!, 'up')).toBe(left[0]);
    expect(moveCursor(m, left[0]!, 'down')).toBe(left[1]);
    expect(moveCursor(m, left[left.length - 1]!, 'down')).toBe(left[left.length - 1]);
  });

  it('gauche et droite changent de colonne, à la même place ou à la dernière carte', () => {
    const m = model();
    const [left, right] = focusColumns(m);
    expect(moveCursor(m, left![1]!, 'right')).toBe(right![1]);
    expect(moveCursor(m, right![1]!, 'left')).toBe(left![1]);
    // La colonne de droite est plus courte que celle de gauche ? Alors la dernière carte de gauche arrive à la dernière de droite.
    const lastLeft = left![left!.length - 1]!;
    const row = left!.length - 1;
    expect(moveCursor(m, lastLeft, 'right')).toBe(right![Math.min(row, right!.length - 1)]);
    expect(moveCursor(m, left![0]!, 'left')).toBe(left![0]); // pas d'autre colonne à gauche
  });
});

describe('commandes clavier et manette du panneau', () => {
  it('T ouvre et ferme toujours ; fermé, les flèches, Entrée et Échap restent au jeu', () => {
    expect(uiCommandForKey('KeyT', false)).toBe('treeToggle');
    expect(uiCommandForKey('KeyT', true)).toBe('treeToggle');
    for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape']) {
      expect(uiCommandForKey(code, false)).toBeNull();
    }
    expect(commandForKey('ArrowLeft', false)).toBe('left'); // vendre : inchangé
    expect(commandForKey('Escape', false)).toBe('cancel');
  });

  it('ouvert : les flèches déplacent le curseur, Entrée achète, Échap ferme', () => {
    expect(uiCommandForKey('ArrowUp', true)).toBe('treeUp');
    expect(uiCommandForKey('ArrowDown', true)).toBe('treeDown');
    expect(uiCommandForKey('ArrowLeft', true)).toBe('treeLeft');
    expect(uiCommandForKey('ArrowRight', true)).toBe('treeRight');
    for (const code of TREE_KEYS.buy) expect(uiCommandForKey(code, true)).toBe('treeBuy');
    expect(uiCommandForKey('Escape', true)).toBe('treeClose');
    expect(uiCommandForKey('KeyV', true)).toBeNull(); // vendre reste au jeu
  });

  it('manette : Menu ouvre et ferme ; ouvert, la croix déplace, A achète, B ferme (comme le clavier)', () => {
    const press = (button: number): PadFrame => pad({ [button]: true });
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.tree), false)).toEqual(['treeToggle']);
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.tree), true)).toEqual(['treeToggle']);
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.open), false)).toEqual([]); // fermé : A ouvre la poupée
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.open), true)).toEqual(['treeBuy']);
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.cancel), true)).toEqual(['treeClose']);
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.peek), true)).toEqual(['treeUp']);
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.paint), true)).toEqual(['treeDown']);
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.dpadLeft), true)).toEqual(['treeLeft']);
    expect(treePadCommands(EMPTY_PAD, press(PAD.buttons.grande), true)).toEqual(['treeRight']);
    // Un bouton maintenu ne répète pas.
    expect(treePadCommands(press(PAD.buttons.open), press(PAD.buttons.open), true)).toEqual([]);
  });

  it('ouvert, les boutons du panneau ne vont plus au jeu ; les autres oui', () => {
    for (const button of PAD_TREE_BUTTONS) {
      expect(padCommands(EMPTY_PAD, pad({ [button]: true }), true)).toEqual([]);
    }
    expect(padCommands(EMPTY_PAD, pad({ [PAD.buttons.open]: true }), false)).toEqual(['open']);
    expect(padCommands(EMPTY_PAD, pad({ [PAD.buttons.sell]: true }), true)).toEqual(['sell']);
    expect(padCommands(EMPTY_PAD, pad({ [PAD.buttons.keep]: true }), true)).toEqual(['keep']);
    expect(padCommands(EMPTY_PAD, pad({ [PAD.buttons.shake]: true }), true)).toEqual(['shake']);
  });

  it('un achat au clavier, à la manette ou à la souris donne le même état de partie', () => {
    const buy = (via: (game: Game) => void): Game => {
      const game = createGame(1);
      game.money = num(500);
      via(game);
      return game;
    };
    const mouse = buy((g) => perform(g, { kind: 'buy', id: 'R1' }));
    const keyboard = buy((g) => perform(g, { kind: 'buy', id: 'R1' })); // Entrée sur la carte : même commande
    const digit = buy((g) => perform(g, commandForKey('Digit1', false)!));
    expect(keyboard.purchased).toEqual(mouse.purchased);
    expect(digit.purchased).toEqual(mouse.purchased);
    expect(digit.money.toString()).toBe(mouse.money.toString());
  });
});

describe('Secouer et Garder à la souris', () => {
  it('un clic droit sur une poupée la sélectionne puis la secoue ; rien si le curseur n en vise aucune', () => {
    const sent: unknown[] = [];
    const gestures = createGestures({
      pick: (px) => (px < 100 ? { id: 7, x: 0, z: 0 } : null),
      toFelt: () => ({ x: 0, z: 0 }),
      dispatch: (c) => sent.push(c),
    });
    gestures.rightClick(500, 50);
    expect(sent).toEqual([]);
    gestures.rightClick(50, 50);
    expect(sent).toEqual([{ kind: 'select', id: 7 }, 'shake']);
  });

  it('le clic droit et la touche S donnent le même état (la poupée est secouée)', () => {
    const make = (): Game => {
      const game = createGame(1, { owned: ['R1', 'R3'] });
      clearBench(game);
      putAtSocle(game, { index: 5, doll: { layer: 2, note: 3, content: { kind: 'empty' } } });
      return game;
    };
    const viaKey = make();
    perform(viaKey, commandForKey('KeyS', false)!);
    const viaMouse = make();
    const placed = targetPlaced(viaMouse)!;
    perform(viaMouse, { kind: 'select', id: placed.id });
    perform(viaMouse, 'shake');
    expect(targetPlaced(viaKey)!.shakeUntil).toBeDefined();
    expect(targetPlaced(viaMouse)!.shakeUntil).toBe(targetPlaced(viaKey)!.shakeUntil);
    expect(canShake(viaMouse)).toBe(false); // déjà en train de secouer
  });

  it('Garder : possible avec un coin libre, impossible sans coin ni coin plein ; le bouton et la touche R font la même chose', () => {
    const make = (owned: string[]): Game => {
      const game = createGame(1, { owned });
      clearBench(game);
      putAtSocle(game, { index: 5, doll: { layer: 2, note: 3, content: { kind: 'empty' } } });
      return game;
    };
    const none = make([]);
    expect(canKeep(none)).toBe(false);
    expect(freeGuardSlots(none)).toBe(0);
    expect(keep(none)).toBe(false);

    const one = make(['M1']);
    expect(freeGuardSlots(one)).toBe(1);
    expect(canKeep(one)).toBe(true);
    const viaKey = make(['M1']);
    perform(viaKey, commandForKey('KeyR', false)!);
    const viaButton = make(['M1']);
    perform(viaButton, 'keep');
    expect(viaKey.table[0]!.x).toBe(viaButton.table[0]!.x);
    expect(viaKey.table[0]!.z).toBe(viaButton.table[0]!.z);
    expect(freeGuardSlots(viaButton)).toBe(0); // le coin est plein
    // Une 2e poupée au socle ne peut pas être gardée : plus de coin libre.
    putAt(
      viaButton,
      { index: 6, doll: { layer: 1, note: 2, content: { kind: 'empty' } } },
      SOCLE.x,
      SOCLE.z,
    );
    expect(canKeep(viaButton)).toBe(false);
  });
});

describe('carte verrouillée de la Grande (HUD) : la condition, jamais « arrive bientôt »', () => {
  it('avant la Peinture : « Après : Peinture dorée » ; la 2e Grande : « Après : la Grande en cours »', () => {
    const game = createGame(1);
    expect(grandeOffer(game).unlocked).toBe(false);
    expect(grandeLockText(game)).toBe(`${TEXTS.nodeAfter} Peinture dorée`);
    const rich = createGame(1, { owned: ['A1'] });
    rich.money = num(1e9);
    expect(buyGrande(rich)).toBe(true);
    expect(grandeOffer(rich).unlocked).toBe(false);
    expect(grandeLockText(rich)).toBe(`${TEXTS.nodeAfter} ${TEXTS.grandeAfterCurrent}`);
    expect('shopSoon' in TEXTS).toBe(false);
  });
});
