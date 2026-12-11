// Interface HTML par-dessus le canvas : compteur, infos de la poupée posée, boutons, file, bulle d'après-vente.
// Lit l'état, ne le modifie pas (sauf par les actions qu'elle renvoie via `onAction`).
// Textes dans data/texts.ts, tailles dans data/ui.ts, durées dans data/feel.ts.
import './hud.css';
import {
  coinBounds,
  contentOdds,
  dollHeight,
  scaleAmount,
  scaledSalePrice,
  scaledTrapFine,
  treasureBounds,
  type Content,
} from '../core/doll.ts';
import {
  atSocle,
  bestDelivery,
  canStore,
  malusRemaining,
  storeRefusal,
  closedAhead,
  deliveryCandidates,
  hasTwoHands,
  heldByFelt,
  canPaint,
  canPeek,
  canKeep,
  canShake,
  forgone,
  freeGuardSlots,
  grandeOffer,
  guardSlots,
  isGrande,
  isShaking,
  loupeMax,
  loupeRechargeDolls,
  matchingOrder,
  openedContent,
  openingTimeline,
  owns,
  paintFactorOf,
  paintMax,
  peekedContent,
  readableSlot,
  slotKey,
  targetPlaced,
  ticksFor,
  type Command,
  type Game,
  type Slot,
} from '../core/game.ts';
import { collectorGain as collectorGainOf, cursedChainPrice } from '../core/collection.ts';
import { formatNum, num, roundHalfUp } from '../core/numbers.ts';
import { shakeBrief, shakeLabel } from './shakeText.ts';
import {
  cededText,
  collectorModel,
  copeauWord,
  curseLabel,
  dropHint,
  malusLines,
  storeAimLine,
  storeButtonShown,
  storeRefusalText,
  vitrineModel,
} from './showcaseModel.ts';
import { CURSE, LOUPE, MAX_LAYER, NOTES, PAINT, SHAKE } from '../data/balance.ts';
import {
  DELIVERY_FX,
  DURATIONS,
  EMPTY_HEART_FX,
  INPUT,
  NUMBER_HOLD,
  GRANDE_FEEL,
  NUMBER_POP,
  SHELF_FX,
  TRAP_FX,
} from '../data/feel.ts';
import {
  GRANDE,
  COLLECTOR_ID,
  GUARD_ID,
  HURRIED_ORDERS_ID,
  LOUPE_ID,
  nodeById,
  ORDERS_ID,
  PAINT_ID,
  SHAKE_ID,
  VITRINE_ID,
} from '../data/tree.ts';
import type { StyleSpec } from '../data/styles/types.ts';
import { frDecimal, TEXTS } from '../data/texts.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { GUARD, VITRINE_CASES } from '../data/workbench.ts';
import {
  UI_ARRIVAL,
  UI_BAR,
  UI_BUBBLE,
  UI_FLOAT,
  UI_HINT,
  UI_LOCK,
  UI_LOSS_SHAKE,
  UI_ORDER,
  UI_PURCHASE,
  UI_SIZES,
  UI_STAMP,
  UI_TREE,
  UI_VITRINE,
} from '../data/ui.ts';
import { amountFontPx, cedeFontPx, lerp } from '../render/grade.ts';
import type { JuiceFrame, ShelfNote } from '../render/juice.ts';
import { cedeSeconds, deliveryGrade } from '../render/openingFx.ts';
import type { TreeInput } from '../input/gamepad.ts';
import { createQuipPicker, isHeart } from './quips.ts';
import { placeBelowObstacles, type Box } from './placement.ts';
import { createTreePanel } from './treePanel.ts';
import { keepHintText } from './keepModel.ts';
import { grandeLockText } from './treeModel.ts';

/** Un point d'écran (coordonnées normalisées −1 à 1) avec la note de la poupée qui y est. */
export interface ArrivalLabel {
  x: number;
  y: number;
  note: number;
  /** Numéro de livraison de la poupée (sert à retrouver celle d'un coin de garde). */
  index: number;
  /** Poupée maudite : la maudite fermée, une poupée de sa chaîne, ou null. */
  curse: 'outer' | 'chain' | null;
}

export interface ArrivalFrame {
  queue: readonly ArrivalLabel[];
  approaching: ArrivalLabel | null;
  /** Entrée du tapis, où le mot « tapis arrêté » se pose. */
  belt: { x: number; y: number };
  /** Le comptoir, où l'étiquette « Comptoir : vendre ici » se pose. */
  counter: { x: number; y: number };
  /** Devant le socle, où l'étiquette d'aide « Double-clic ou Espace : ouvrir » se pose. */
  hint: { x: number; y: number };
  /** Devant chaque coin de garde (dans l'ordre de `GUARD.slots`), où l'étiquette « Garder » se pose. */
  guards: readonly { x: number; y: number }[];
  /**
   * La vitrine (V1), en coordonnées d'écran normalisées : pour chaque case, son centre au sol (`x`, `y`), le bord droit du ventre de
   * la miniature (`left`, `right`, le plus large du ventre et du disque), sa mi-hauteur (`mid`) et le haut de sa tête (`top`) ; et le
   * point au-dessus de la case du haut.
   */
  vitrine: {
    cases: readonly {
      x: number;
      y: number;
      left: number;
      right: number;
      mid: number;
      top: number;
    }[];
    head: { x: number; y: number };
  };
  /** Le 2e socle : centre et demi-dimensions de son ovale à l'écran (coordonnées normalisées), pour la silhouette sans « Deux mains ». */
  socle2: { x: number; y: number; halfW: number; halfH: number };
}

export interface Hud {
  /** `fx` = ce que la sensation a calculé pour cette image (compteur, éclair) ; sans lui, l'interface reste au repos. */
  update(game: Game, fx?: JuiceFrame): void;
  /** Centre de la carte de commande en coordonnées d'écran normalisées (−1 à 1), ou null si elle est cachée. */
  orderAnchor(): [number, number] | null;
  /**
   * Ancres de l'arrivée en coordonnées d'écran normalisées (−1 à 1), recalculées à chaque image par le rendu : points de
   * note au-dessus de chaque poupée de la file et de celle en approche (L2), attente ancrée (L3), mot « tapis arrêté » (L4).
   */
  setArrival(frame: ArrivalFrame): void;
  /** Le panneau de l'arbre vu de l'entrée (clavier, manette) : ouvert ou non, et où envoyer ses commandes. */
  readonly treeInput: TreeInput;
  /**
   * Une commande du clavier avant qu'elle n'aille au jeu : vrai si l'interface la prend (touches 1 à 3 sur un carrefour : le
   * panneau s'ouvre et demande la confirmation, le jeu n'achète pas).
   */
  intercept(action: Command): boolean;
  /** Vrai si le point d'écran (pixels) est sur la carte du collectionneur (glisser une Superbe de la vitrine dessus la cède). */
  isOverCollector(px: number, py: number): boolean;
  dispose(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function cssColor(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function percent(p: number): string {
  return `${Math.round(p * 100)} %`;
}

/** Secondes avec une décimale et une virgule (« 2,1 »). */
function seconds(ticks: number): string {
  return (Math.max(0, ticks) / TICKS_PER_SECOND).toFixed(1).replace('.', ',');
}

/** Multiplicateur avec une virgule (« 1,5 »). */
function times(mult: number): string {
  return String(mult).replace('.', ',');
}

/** Étapes de la secousse horizontale amortie du « −N » (amplitude qui décroît, signe qui alterne). */
function lossShakeSteps(): string {
  const parts = ['0% { transform: translateX(0); }'];
  const steps = UI_LOSS_SHAKE.swings * 2;
  for (let k = 1; k < steps; k++) {
    const sign = k % 2 === 1 ? 1 : -1;
    const amplitude = UI_LOSS_SHAKE.px * (1 - k / steps);
    parts.push(
      `${((k / steps) * 100).toFixed(1)}% { transform: translateX(${(sign * amplitude).toFixed(2)}px); }`,
    );
  }
  parts.push('100% { transform: translateX(0); }');
  return parts.join('\n  ');
}

function noteDots(note: number): string {
  return TEXTS.dotFull.repeat(note) + TEXTS.dotEmpty.repeat(NOTES.length - note);
}

/** Vrai si la police du texte sait dessiner ce caractère (un glyphe absent donne la même image que le carré « manquant »). */
function glyphAvailable(char: string, fontFamily: string): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 40;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (g === null) return true;
    g.font = `28px ${fontFamily}`;
    const ink = (text: string): string => {
      g.clearRect(0, 0, 40, 40);
      g.fillText(text, 4, 30);
      return g.getImageData(0, 0, 40, 40).data.join(',');
    };
    return ink(char) !== ink(String.fromCodePoint(0x10fffd));
  } catch {
    return true;
  }
}

/** Écrit un texte où chaque croissant « ☾ » devient un élément `.moon` (dessiné en CSS si la police n'a pas le glyphe). */
function setMoonText(node: HTMLElement, text: string): void {
  if (node.dataset.text === text) return;
  node.dataset.text = text;
  const out: (string | Node)[] = [];
  text.split(TEXTS.curseMark).forEach((part, i) => {
    if (i > 0) out.push(el('span', 'moon', TEXTS.curseMark));
    if (part !== '') out.push(part);
  });
  node.replaceChildren(...out);
}

export function createHud(
  container: HTMLElement,
  onAction: (action: Command) => void,
  style: StyleSpec,
): Hud {
  const { palette: PALETTE, ui } = style;
  const root = el('div', 'hud');
  const vars: Record<string, string> = {
    '--ui-text': cssColor(PALETTE.uiText),
    '--ui-panel': cssColor(PALETTE.uiPanel),
    '--ui-border': cssColor(PALETTE.uiBorder),
    '--ui-button': cssColor(PALETTE.uiButton),
    '--ui-button-disabled': cssColor(PALETTE.uiButtonDisabled),
    '--ui-bar': cssColor(PALETTE.uiBar),
    '--ui-doll': cssColor(PALETTE.uiDoll),
    '--ui-font': ui.fontFamily,
    '--ui-panel-radius': `${ui.panelRadius}px`,
    '--ui-button-radius': `${ui.buttonRadius}px`,
    '--ui-panel-border': `${ui.panelBorder}px`,
    '--ui-button-border': `${ui.buttonBorder}px`,
    '--ui-hard-shadow': `${ui.hardShadow}px ${ui.hardShadow}px 0 ${cssColor(PALETTE.uiBorder)}`,
    '--fs-counter': `${UI_SIZES.counterFont}px`,
    '--fs-label': `${UI_SIZES.labelFont}px`,
    '--fs-panel': `${UI_SIZES.panelFont}px`,
    '--fs-status': `${UI_SIZES.statusFont}px`,
    '--fs-button': `${UI_SIZES.buttonFont}px`,
    '--fs-button-sub': `${UI_SIZES.buttonSubFont}px`,
    '--fs-float': `${UI_SIZES.floatFont}px`,
    '--fs-forgone': `${UI_SIZES.forgoneFont}px`,
    '--fs-treasure': `${UI_SIZES.treasureFont}px`,
    '--fs-bubble': `${UI_SIZES.bubbleFont}px`,
    '--bubble-x': `${UI_BUBBLE.offsetX}px`,
    '--bubble-top': `${UI_BUBBLE.topPercent}%`,
    '--fs-wait': `${UI_SIZES.waitFont}px`,
    '--fs-shop-name': `${UI_SIZES.shopNameFont}px`,
    '--fs-shop-effect': `${UI_SIZES.shopEffectFont}px`,
    '--fs-shop-price': `${UI_SIZES.shopPriceFont}px`,
    '--lock-bar-height': `${UI_LOCK.barHeight}px`,
    '--lock-border': `${UI_LOCK.border}px`,
    '--fs-arrival-note': `${UI_ARRIVAL.noteFont}px`,
    '--fs-arrival-belt': `${UI_ARRIVAL.beltFont}px`,
    '--shop-width': `${UI_SIZES.shopCardWidth}px`,
    '--tree-width': `${UI_TREE.panelWidth}px`,
    '--fs-tree-title': `${UI_TREE.titleFont}px`,
    '--fs-tree-section': `${UI_TREE.sectionFont}px`,
    '--fs-tree-name': `${UI_TREE.nameFont}px`,
    '--fs-tree-effect': `${UI_TREE.effectFont}px`,
    '--fs-tree-status': `${UI_TREE.statusFont}px`,
    '--fs-tree-path': `${UI_TREE.pathFont}px`,
    '--fs-tree-badge': `${UI_TREE.badgeFont}px`,
    '--fs-tree-keys': `${UI_TREE.keysFont}px`,
    '--tree-owned-border': `${UI_TREE.ownedBorder}px`,
    '--tree-available-border': `${UI_TREE.availableBorder}px`,
    '--tree-poor-border': `${UI_TREE.poorBorder}px`,
    '--tree-dashed-border': `${UI_TREE.dashedBorder}px`,
    '--tree-cursor': `${UI_TREE.cursorOutline}px`,
    '--tree-indent': `${UI_TREE.nestedIndent}px`,
    '--tree-bar-height': `${UI_TREE.barHeight}px`,
    '--tree-button-width': `${UI_TREE.buttonWidth}px`,
    '--tree-button-height': `${UI_TREE.buttonHeight}px`,
    '--shop-height': `${UI_SIZES.shopCardHeight}px`,
    '--peek-width': `${UI_SIZES.peekWidth}px`,
    '--fs-peek': `${UI_SIZES.peekFont}px`,
    '--fs-tip': `${UI_SIZES.tipFont}px`,
    '--gold': cssColor(PALETTE.gold),
    '--order-width': `${UI_SIZES.orderWidth}px`,
    '--order-golden-padding': `${UI_ORDER.goldenPadding}px`,
    '--order-golden-stripe': `${UI_ORDER.goldenStripe}px`,
    '--order-golden-period': `${UI_ORDER.goldenPeriod}px`,
    '--order-match-border': `${UI_ORDER.matchBorder}px`,
    '--order-match-pulse': `${UI_ORDER.matchPulseSeconds}s`,
    '--order-match-scale': String(UI_ORDER.matchPulseScale),
    '--deliver-border': `${UI_ORDER.deliverBorder}px`,
    '--fs-order': `${UI_SIZES.orderFont}px`,
    '--fs-order-sub': `${UI_SIZES.orderSubFont}px`,
    '--fs-order-left': `${UI_SIZES.orderLeftFont}px`,
    '--shake-width': `${UI_SIZES.shakeWidth}px`,
    '--keep-width': `${UI_SIZES.keepWidth}px`,
    '--fs-action': `${UI_SIZES.actionFont}px`,
    '--fs-action-sub': `${UI_SIZES.actionSubFont}px`,
    '--paint-width': `${UI_SIZES.paintWidth}px`,
    '--fs-paint': `${UI_SIZES.paintFont}px`,
    '--fs-paint-sub': `${UI_SIZES.paintSubFont}px`,
    '--danger': cssColor(PALETTE.danger),
    '--danger-mix': `${TRAP_FX.dangerMix * 100}%`,
    '--loss-shake': `${UI_LOSS_SHAKE.seconds}s`,
    '--stamp-seconds': `${UI_STAMP.seconds}s`,
    '--stamp-border': `${UI_STAMP.border}px`,
    '--card-bump-seconds': `${UI_STAMP.cardBumpSeconds}s`,
    '--leave-seconds': `${UI_STAMP.leaveSeconds}s`,
    '--purchase-seconds': `${UI_PURCHASE.seconds}s`,
    '--fs-purchase-stamp': `${UI_PURCHASE.stampFont}px`,
    '--trap-word-top': `${UI_FLOAT.trapWordTop}%`,
    '--trap-amount-top': `${UI_FLOAT.trapAmountTop}%`,
    '--button-width': `${UI_SIZES.buttonWidth}px`,
    '--button-height': `${UI_SIZES.buttonHeight}px`,
    '--bar-width': `${UI_BAR.width}px`,
    '--bar-height': `${UI_BAR.height}px`,
    '--label-fade': `${DURATIONS.labelFade}s`,
    '--reward': cssColor(PALETTE.reward),
    '--rare': cssColor(PALETTE.rare),
    '--fs-quip': `${UI_SIZES.quipFont}px`,
    '--label-max-width': `${UI_VITRINE.labelMaxWidth}px`,
    '--fs-vitrine': `${UI_VITRINE.tagFont}px`,
    '--vitrine-head-width': `${UI_VITRINE.headWidth}px`,
    '--vitrine-gap': `${UI_VITRINE.tagGap}px`,
    '--store-width': `${UI_VITRINE.storeWidth}px`,
    '--actions-right': `${UI_VITRINE.actionsRight}px`,
    '--collector-bottom': `${UI_VITRINE.collectorBottom}px`,
    '--collector-button-width': `${UI_VITRINE.collectorButtonWidth}px`,
    '--collector-gap': `${UI_VITRINE.collectorGap}px`,
    '--malus-left': `${UI_VITRINE.malusLeft}px`,
    '--malus-top': `${UI_VITRINE.malusTop}px`,
    '--tree-pad': `${UI_TREE.panelPadding}px`,
    '--tree-keys-gap': `${UI_TREE.keysGap}px`,
    '--tree-keys-pad-y': `${UI_TREE.keysPaddingY}px`,
    '--collector-width': `${UI_VITRINE.collectorWidth}px`,
    '--fs-collector-title': `${UI_VITRINE.collectorTitleFont}px`,
    '--fs-collector-gain': `${UI_VITRINE.collectorGainFont}px`,
    '--malus-width': `${UI_VITRINE.malusWidth}px`,
    '--fs-malus': `${UI_VITRINE.malusFont}px`,
    '--fs-curse': `${UI_VITRINE.curseFont}px`,
    '--float-top': `${UI_FLOAT.top}%`,
    '--treasure-top': `${UI_FLOAT.treasureTop}%`,
    '--treasure-amount-top': `${UI_FLOAT.treasureAmountTop}%`,
  };
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  // Le croissant ☾ (U+263E) : si la police du HUD ne l'a pas, il est dessiné en CSS (classe `moon-drawn`).
  if (!glyphAvailable(TEXTS.curseMark, ui.fontFamily)) root.classList.add('moon-drawn');

  const flash = el('div', 'flash');
  const counter = el('div', 'counter panel');
  const counterValue = el('span');
  counter.append(`${TEXTS.counter} : `, counterValue);

  const label = el('div', 'label panel fade off');
  const noteLine = el('div', 'note');
  const layerLine = el('div', 'layer');
  // Résultat de Secouer (R3) pour la poupée visée : « ♪ Ça sonne » ou « … Silence » (texte, jamais le son seul).
  const shakeLine = el('div', 'shake-line off');
  // Maudite (A4) : bandeau rayé ET croissant ET mot « maudite » (jamais la couleur seule) ; Superbe visée : sa case libre (V1).
  const curseLine = el('div', 'curse-banner off');
  const storeLine = el('div', 'store-line off');
  label.append(noteLine, layerLine, shakeLine, curseLine, storeLine);

  const wait = el('div', 'wait panel fade off');
  // Arrivée (L2 à L4) : points de note au-dessus de chaque poupée de la file et de celle en approche, mot « tapis arrêté ».
  const noteTags: HTMLElement[] = [];
  for (let i = 0; i < UI_ARRIVAL.tags; i++) {
    const tag = el('div', 'note-tag panel off');
    noteTags.push(tag);
  }
  const beltNote = el('div', 'belt-note panel off');
  const counterTag = el('div', 'counter-tag panel', TEXTS.counterTag);
  const hintTag = el('div', 'counter-tag panel off', TEXTS.openHint);
  // Coins de garde (M1, M2) : leur nom écrit sur l'établi.
  const guardTags: HTMLElement[] = GUARD.slots.map(() =>
    el('div', 'counter-tag panel off', TEXTS.keepTag),
  );

  // 2e socle (RM1) : sans « Deux mains », une silhouette en pointillé et le mot « Deux mains » avec un cadenas.
  const socle2Ghost = el('div', 'socle2-ghost off');
  const socle2Tag = el('div', 'counter-tag panel off', TEXTS.socle2Locked);
  // Garder rapporte (RG1) : ce que dit la poupée gardée à chaque coin, sous le coin.
  const guardInfos: HTMLElement[] = GUARD.slots.map(() =>
    el('div', 'counter-tag guard-info panel off'),
  );

  // Vitrine (V1) : l'étiquette de chaque case (couche, copeau) et le titre au-dessus de la case du haut.
  const vitrineHead = el('div', 'counter-tag vitrine-tag vitrine-head panel off');
  const vitrineTags: HTMLElement[] = VITRINE_CASES.map(() =>
    el('div', 'counter-tag vitrine-tag panel off'),
  );
  // Collectionneur (C4) : sa carte, son bouton « Céder » et la phrase qui dit qu'on peut y glisser la Superbe.
  const collector = el('div', 'collector panel off');
  const collectorTitle = el('div', 'collector-title');
  const collectorLeaves = el('div', 'collector-leaves');
  const collectorHint = el('div', 'collector-hint', TEXTS.collectorDrag);
  const collectorButton = el('button', 'cede');
  collectorButton.type = 'button';
  collectorButton.tabIndex = -1;
  collectorButton.addEventListener('mousedown', (e) => e.preventDefault());
  collectorButton.addEventListener('click', () => onAction('cede'));
  const collectorText = el('div', 'collector-text');
  collectorText.append(collectorTitle, collectorLeaves);
  const collectorAct = el('div', 'collector-act');
  collectorAct.append(collectorButton, collectorHint);
  collector.append(collectorText, collectorAct);
  // Malus des maudites en cours : nom et poupées restantes.
  const malusPanel = el('div', 'malus-panel panel off');

  const inside = el('div', 'inside panel fade off');
  const list = el('ul');
  const insideTitle = el('h2', undefined, TEXTS.inside);
  inside.append(insideTitle, list);

  const actions = el('div', 'actions');
  // Loupe : bouton à gauche de « Vendre », caché tant qu'elle n'est pas achetée.
  const peekButton = el('button', 'peek');
  peekButton.type = 'button';
  peekButton.tabIndex = -1;
  peekButton.style.display = 'none';
  peekButton.addEventListener('mousedown', (e) => e.preventDefault());
  peekButton.addEventListener('click', () => onAction('peek'));
  // Peinture dorée : bouton à droite d'« Ouvrir », caché tant qu'elle n'est pas achetée.
  const paintButton = el('button', 'paint');
  paintButton.type = 'button';
  paintButton.tabIndex = -1;
  paintButton.style.display = 'none';
  paintButton.addEventListener('mousedown', (e) => e.preventDefault());
  paintButton.addEventListener('click', () => onAction('paint'));
  // Secouer (R3) et Garder (M1) : une action à la souris pour chacun (la fiche §2.3 donne aussi S / R et le clic droit).
  const shakeButton = el('button', 'shake');
  shakeButton.type = 'button';
  shakeButton.tabIndex = -1;
  shakeButton.style.display = 'none';
  shakeButton.addEventListener('mousedown', (e) => e.preventDefault());
  shakeButton.addEventListener('click', () => onAction('shake'));
  const keepButton = el('button', 'keep');
  keepButton.type = 'button';
  keepButton.tabIndex = -1;
  keepButton.style.display = 'none';
  keepButton.addEventListener('mousedown', (e) => e.preventDefault());
  keepButton.addEventListener('click', () => onAction('keep'));
  // Ranger en vitrine (V1) : bouton à droite de « Garder », caché tant que la vitrine n'est pas achetée.
  const storeButton = el('button', 'store');
  storeButton.type = 'button';
  storeButton.tabIndex = -1;
  storeButton.style.display = 'none';
  storeButton.addEventListener('mousedown', (e) => e.preventDefault());
  storeButton.addEventListener('click', () => onAction('store'));
  actions.append(storeButton, peekButton, shakeButton, keepButton, paintButton);

  // Carte de commande (sous le compteur) : cachée tant que le carnet n'est pas acheté.
  const order = el('div', 'order');
  const orderIn = el('div', 'order-in panel');
  // Livrer une poupée gardée (RG3) : le mot « ✓ ta poupée gardée convient » et le bouton [C] ; créés une fois, mis à jour sur place.
  const keptLine = el('div', 'kept-line panel', TEXTS.keptFits);
  keptLine.style.display = 'none';
  const deliverButton = el('button', 'deliver deliver-card');
  deliverButton.type = 'button';
  deliverButton.tabIndex = -1;
  deliverButton.style.display = 'none';
  deliverButton.addEventListener('mousedown', (e) => e.preventDefault());
  deliverButton.addEventListener('click', () => onAction('deliver'));
  order.append(orderIn, keptLine, deliverButton);
  order.style.display = 'none';

  // En bas à droite : la carte de la Grande, et le bouton qui ouvre le panneau de l'arbre (qui remplace la boutique).
  const tree = createTreePanel(onAction);
  const shop = el('div', 'shop');
  // Carte « Objectif » : la Grande, toujours visible au-dessus des cartes de la boutique (touche G).
  const grandeCard = el('button', 'card grande');
  grandeCard.type = 'button';
  grandeCard.tabIndex = -1;
  grandeCard.addEventListener('mousedown', (e) => e.preventDefault());
  grandeCard.addEventListener('click', () => onAction('buyGrande'));
  shop.append(grandeCard, tree.button);

  root.append(
    flash,
    counter,
    order,
    shop,
    label,
    ...noteTags,
    beltNote,
    counterTag,
    hintTag,
    ...guardTags,
    ...guardInfos,
    vitrineHead,
    ...vitrineTags,
    collector,
    malusPanel,
    socle2Ghost,
    socle2Tag,
    wait,
    inside,
    actions,
    tree.panel,
  );

  // Animations des textes qui jaillissent et de la bulle : instants et montée viennent de data/ (les pourcentages
  // d'un @keyframes ne peuvent pas être des variables CSS, on écrit donc la règle ici).
  const fadePercent = (DURATIONS.saleFade / DURATIONS.saleReveal) * 100;
  const keyframes = el('style');
  const rise = (percent: number): string => `-${(UI_FLOAT.risePx * percent) / 100}px`;
  const pop = NUMBER_POP;
  const droop = UI_FLOAT.droop;
  keyframes.textContent = `
@keyframes hud-rise {
  0% { opacity: 0; transform: translate(-50%, 0) scale(calc(var(--s) * ${pop.startScale})); }
  ${pop.peakAt}% { opacity: 1; transform: translate(-50%, ${rise(pop.peakAt)}) scale(calc(var(--s) * var(--ov, ${pop.overshoot}))); }
  ${pop.settleAt}% { opacity: 1; transform: translate(-50%, ${rise(pop.settleAt)}) scale(var(--s)); }
  100% { opacity: 0; transform: translate(-50%, -${UI_FLOAT.risePx}px) scale(var(--s)); }
}
@keyframes hud-pop {
  0% { opacity: 0; transform: translate(-50%, 0) scale(calc(var(--s) * ${pop.startScale})); }
  ${(pop.peakAt / pop.settleAt) * 100}% { opacity: 1; transform: translate(-50%, ${rise(pop.peakAt)}) scale(calc(var(--s) * var(--ov, ${pop.overshoot}))); }
  100% { opacity: 1; transform: translate(-50%, ${rise(pop.settleAt)}) scale(var(--s)); }
}
@keyframes hud-out {
  0% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes hud-hold {
  0% { opacity: 0; transform: translate(-50%, 0) scale(calc(var(--s) * ${pop.startScale})); }
  ${pop.peakAt}% { opacity: 1; transform: translate(-50%, 0) scale(calc(var(--s) * var(--ov, ${pop.overshoot}))); }
  ${pop.settleAt}%, ${UI_FLOAT.holdFadeFrom}% { opacity: 1; transform: translate(-50%, 0) scale(var(--s)); }
  100% { opacity: 0; transform: translate(-50%, 0) scale(var(--s)); }
}
@keyframes hud-droop {
  0% { opacity: 0; transform: translate(-50%, ${droop.startPx}px) rotate(-${droop.degrees}deg); }
  ${UI_FLOAT.holdVisibleAt}% { opacity: 1; transform: translate(-50%, 0) rotate(${droop.degrees}deg); }
  ${droop.swing1At}% { transform: translate(-50%, 0) rotate(-${droop.degrees * droop.swing1Share}deg); }
  ${droop.swing2At}% { transform: translate(-50%, 0) rotate(${droop.degrees * droop.swing2Share}deg); }
  ${droop.restAt}%, ${UI_FLOAT.holdFadeFrom}% { opacity: 1; transform: translate(-50%, 0) rotate(0deg); }
  100% { opacity: 0; transform: translate(-50%, ${droop.endPx}px) rotate(0deg); }
}
@keyframes hud-bubble {
  0% { opacity: 0; }
  ${fadePercent}%, ${100 - fadePercent}% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes hud-loss-shake {
  ${lossShakeSteps()}
}
@keyframes hud-stamp {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(calc(var(--g, 1) * ${UI_STAMP.fromScale})) rotate(0deg); }
  ${UI_STAMP.overshootAt}% { opacity: 1; transform: translate(-50%, -50%) scale(calc(var(--g, 1) * ${UI_STAMP.overshootScale})) rotate(${UI_STAMP.tiltDegrees}deg); }
  ${UI_STAMP.settleAt}% { opacity: 1; transform: translate(-50%, -50%) scale(calc(var(--g, 1) * ${UI_STAMP.settleScale})) rotate(${UI_STAMP.tiltDegrees}deg); }
  100% { opacity: 1; transform: translate(-50%, -50%) scale(var(--g, 1)) rotate(${UI_STAMP.tiltDegrees}deg); }
}
@keyframes hud-card-bump {
  0% { transform: scale(1); }
  35% { transform: scale(${UI_STAMP.cardBump}); }
  100% { transform: scale(1); }
}
@keyframes hud-leave {
  0% { opacity: 1; transform: translateX(0); }
  100% { opacity: 0.3; transform: translateX(-${UI_STAMP.leaveSlidePx}px); }
}
@keyframes hud-purchase {
  0%, ${UI_PURCHASE.leaveFrom}% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-${UI_PURCHASE.risePx}px); }
}
@keyframes hud-purchase-stamp {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(${UI_STAMP.fromScale}) rotate(0deg); }
  60% { opacity: 1; transform: translate(-50%, -50%) scale(${UI_STAMP.overshootScale}) rotate(${UI_PURCHASE.tiltDegrees}deg); }
  100% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(${UI_PURCHASE.tiltDegrees}deg); }
}`;
  root.append(keyframes);
  container.append(root);

  // Dernières valeurs écrites : on ne touche au DOM que si elles changent.
  const shown = {
    money: '',
    slotKey: '',
    fill: -1,
    queue: '',
    next: '',
    wait: '',
    scale: '',
    glow: '',
    danger: '',
    flash: '',
    flashColor: -1,
  };
  let grandeSignature = '';
  let seenGrandeBought = 0;
  let peekSignature = '';
  let paintSignature = '';
  let orderSignature = '';
  /** Compteurs de commandes déjà vus (null avant la première image) et message temporaire de la carte. */
  let seenOrders: { filled: number; left: number } | null = null;
  /**
   * Message de la carte : « Livré » attend le tampon (`from` = infini jusqu'à l'événement `orderStamp`, la carte garde
   * l'ancienne commande pendant que la poupée y vole), « Le client est parti » est immédiat.
   */
  let orderNotice: {
    kind: 'delivered' | 'left';
    since: number;
    from: number;
    until: number;
    grade: number;
    golden: boolean;
  } | null = null;
  let seenStamps = 0;
  /** Vrai dès qu'une image est reçue avec les effets de la sensation (le tampon est alors donné par `orderStamp`). */
  let stampsDriven = false;
  /** Montant de la commande livrée, affiché (« +66 × 2 ») quand la poupée arrive sur la carte. */
  let pendingDelivery: { text: string; mult: string; fontPx: number } | null = null;
  /** Achats déjà tamponnés (−1 avant la première image). */
  let stampedPurchases = -1;
  let shakeSignature = '';
  let keepSignature = '';
  let storeSignature = '';
  let collectorSignature = '';
  let malusSignature = '';
  let vitrineSignature = '';
  let deliverSignature = '';
  /** Cessions et départs du collectionneur déjà annoncés, dernière offre vue, dernier refus de rangement annoncé. */
  let seenCeded = -1;
  let seenLeft = -1;
  let lastOffer: { layer: number } | null = null;
  let seenStoreRefusal = -1;
  /** Case de la vitrine sous la poupée saisie (-1 = aucune). */
  let hoverCase = -1;
  /** Où sont les cases de la vitrine à l'écran (relu à chaque image par `setArrival`) : le « +1 copeau » jaillit de la case. */
  let vitrineSpots: ArrivalFrame['vitrine']['cases'] = [];
  let vitrineOwned = false;
  /** Texte sous chaque coin de garde (« ✓ » si la poupée convient), ou null si le coin est vide. */
  const guardInfoText: (string | null)[] = GUARD.slots.map(() => null);
  const guardInfoIndex: number[] = GUARD.slots.map(() => -1);
  let socle2Locked = true;
  /** Nombre de coins de garde ouverts : seuls leurs noms sont montrés (relu à chaque image par `setArrival`). */
  let guardOpen = 0;
  /** Nombre d'achats déjà vus (une bulle d'aide à l'achat d'une nouveauté) et bulles déjà montrées. */
  let seenPurchases = 0;
  const tipped = { trap: false };
  let seenRefusal = -1;
  /** Dernière phase vue de chaque main (la 2e main : nœud M3). */
  const lastPhase: (Game['phase'] | null)[] = [null, null];
  /** Ouverture dont les textes qui jaillissent (« +N », « Vide », « TRÉSOR ») ont déjà été lancés, par main. */
  const floatsFor: (Game['phase'] | null)[] = [null, null];
  /** Phrases du vide : tournent dans l'ordre, une ouverture vide sur deux ou trois (voir quips.ts). */
  const quips = createQuipPicker();

  function setVisible(node: HTMLElement, visible: boolean): void {
    node.classList.toggle('off', !visible);
  }

  /** Texte du contenu vu à la loupe (« une Très belle (53) », « 24 pièces », « un piège (−15) », « vide »). */
  function peekText(content: Content, scale?: ReturnType<typeof num>, cursed = false): string {
    switch (content.kind) {
      case 'doll': {
        const inner = content.doll;
        const name = NOTES[inner.note - 1]!.name;
        const price = formatNum(
          cursed
            ? cursedChainPrice(inner.layer, inner.note)
            : scaledSalePrice(inner.layer, inner.note, scale),
        );
        const who = inner.layer >= MAX_LAYER ? TEXTS.peekHeart : TEXTS.peekDollArticle;
        return `${who} ${name} (${price})`;
      }
      case 'coins':
        return `${formatNum(content.amount)} ${TEXTS.peekCoins}`;
      case 'treasure':
        return `${TEXTS.treasureFloat} ${formatNum(content.amount)}`;
      case 'trap':
        return `${TEXTS.peekTrap} (${TEXTS.minus}${formatNum(content.amount)})`;
      case 'empty':
        return TEXTS.peekEmpty;
    }
  }

  /**
   * Remplit l'étiquette et le panneau « Dedans » pour cette poupée (seulement si elle change). Poupée regardée à la
   * loupe (`seen`) : titre « Loupe : … », la ligne du contenu est encadrée et les autres sont barrées (jamais la couleur seule).
   */
  function setInfo(
    slot: Slot,
    seen: Content | null,
    painted: boolean,
    matches: boolean,
    held: boolean,
    factor: number,
  ): void {
    const cursed = slot.curse !== undefined;
    const key = `${slotKey(slot)}|${seen === null ? '' : seen.kind}|${painted ? 1 : 0}|${matches ? 1 : 0}|${held ? 1 : 0}|${factor}|${slot.curse === undefined ? '' : slot.curse.outer ? 'o' : 'c'}`;
    if (key === shown.slotKey) return;
    shown.slotKey = key;
    const { layer, note } = slot.doll;
    const marks =
      (seen === null ? '' : ` ${TEXTS.iconPeeked}`) +
      (painted ? ` [${TEXTS.paintBadge}]` : '') +
      (matches ? ` ${TEXTS.orderMatch}` : '') +
      (held ? ` — ${TEXTS.held}` : '');
    noteLine.textContent = `${NOTES[note - 1]!.name} ${noteDots(note)}${marks}`;
    const scale = slot.scale;
    insideTitle.textContent =
      seen === null ? TEXTS.inside : `${TEXTS.peekTitle} ${peekText(seen, scale, cursed)}`;
    layerLine.textContent =
      (layer >= MAX_LAYER ? TEXTS.layerCore : `${TEXTS.layer} ${layer} / ${MAX_LAYER}`) +
      (scale === undefined ? '' : ` ${TEXTS.grandeTag}`);
    const odds = contentOdds(layer);
    const lines: { kind: Content['kind']; text: string }[] = [];
    // Chaîne peinte : les montants affichés sont ceux qu'on obtiendrait (× `PAINT.factor`), avec le badge.
    // Grande : l'échelle d'abord, la peinture ensuite (même ordre que le core).
    const scaled = (n: ReturnType<typeof num>): ReturnType<typeof num> => {
      const base = scaleAmount(n, scale);
      return painted ? roundHalfUp(base.mul(factor)) : base;
    };
    const badge = painted ? ` ${TEXTS.paintBadge}` : '';
    if (odds.doll > 0) {
      const name = layer === MAX_LAYER - 1 ? TEXTS.heartRow : TEXTS.dollRow;
      // Maudite (A4) : tout ce qui sort de sa chaîne se vend × `CURSE.priceFactor`.
      const priceOf = (l: number, n: number): ReturnType<typeof num> =>
        cursed ? cursedChainPrice(l, n) : scaledSalePrice(l, n, scale);
      const low = formatNum(priceOf(layer + 1, 1));
      const high = formatNum(priceOf(layer + 1, NOTES.length));
      lines.push({
        kind: 'doll',
        text: `${TEXTS.iconDoll} ${name} — ${percent(odds.doll)} — ${TEXTS.worth} ${low} ${TEXTS.to} ${high}`,
      });
    }
    if (odds.treasure > 0) {
      const t = treasureBounds();
      lines.push({
        kind: 'treasure',
        text: `${TEXTS.iconTreasure} ${TEXTS.treasureRow} — ${percent(odds.treasure)} — ${formatNum(scaled(t.min))} ${TEXTS.to} ${formatNum(scaled(t.max))}${painted ? ` ${TEXTS.paintBadge}` : ''}`,
      });
    }
    const coins = coinBounds(layer);
    lines.push({
      kind: 'coins',
      text: `${TEXTS.iconCoins} ${TEXTS.coinsRow} — ${percent(odds.coins)} — ${formatNum(scaled(coins.min))} ${TEXTS.to} ${formatNum(scaled(coins.max))}${badge}`,
    });
    if (odds.trap > 0) {
      lines.push({
        kind: 'trap',
        text: `${TEXTS.iconTrap} ${TEXTS.trapRow} — ${percent(odds.trap)} — ${TEXTS.trapTakes} ${formatNum(scaledTrapFine(layer, note, scale))}`,
      });
    }
    lines.push({
      kind: 'empty',
      text: `${TEXTS.iconEmpty} ${TEXTS.emptyRow} — ${percent(odds.empty)}`,
    });
    list.replaceChildren(
      ...lines.map((line) => {
        const item = el('li', undefined, line.text);
        if (seen !== null) item.classList.add(seen.kind === line.kind ? 'peek-hit' : 'peek-miss');
        return item;
      }),
    );
  }

  interface FloatOptions {
    /** Reste en place (sans monter). */
    hold?: boolean;
    /** Taille de base du trésor (« TRÉSOR », « +N »). */
    treasure?: boolean;
    /** Fond de la couleur « récompense » (un gain d'argent) ou « rare » (le mot TRÉSOR, jamais ailleurs). */
    gain?: boolean;
    rare?: boolean;
    /** Échelle graduée selon la valeur (1 = taille de base). */
    scale?: number;
    /** « Vide » : le texte retombe de travers au lieu de monter (avec ou sans phrase). */
    droop?: boolean;
    /** Phrase drôle sous le mot « Vide ». */
    quip?: string;
    /** Le texte reste opaque ce nombre de secondes après son apparition (jusqu'à l'arrivée des pièces), puis s'efface. */
    holdSeconds?: number;
    /** Taille de police en px (le « +N » suit la valeur gagnée). */
    fontPx?: number;
    /** « +N » du trésor : placé sous le mot TRÉSOR. */
    treasureAmount?: boolean;
    /** Mot « Piège » : placé plus haut que son montant. */
    trapWord?: boolean;
    /** Montant perdu (« −N ») : fond « danger » ; le signe moins porte le sens, pas la couleur. */
    loss?: boolean;
    /** Petit multiplicateur après le montant (« × 3 » d'une chaîne peinte, « × 2 » d'une commande). */
    mult?: string;
    /** Position verticale (en % de l'écran) à la place de celle de la classe. */
    top?: number;
    /** Dépassement de l'échelle à l'apparition (remplace NUMBER_POP.overshoot) : la Grande jaillit plus fort. */
    overshoot?: number;
    /** « renoncé : N » : position verticale (% de l'écran) sous le résultat. */
    forgoneTop?: number;
    /** Jaillit de ce point de l'écran (px : centre du texte, haut du texte) au lieu du centre de l'écran (le « +1 copeau » de la vitrine). */
    at?: { x: number; y: number };
  }

  function spawnFloat(
    text: string,
    delayTicks: number,
    durationSeconds: number,
    options: FloatOptions = {},
  ): void {
    const classes = ['float', 'panel'];
    if (options.hold === true) classes.push('hold');
    if (options.treasure === true) classes.push('treasure');
    if (options.gain === true) classes.push('gain');
    if (options.rare === true) classes.push('rare');
    if (options.droop === true) classes.push('droop');
    if (options.treasureAmount === true) classes.push('treasure-amount');
    if (options.trapWord === true) classes.push('trap-word');
    if (options.loss === true) classes.push('loss');
    if (options.forgoneTop !== undefined) classes.push('forgone');
    const delay = delayTicks / TICKS_PER_SECOND;
    const node = el('div', classes.join(' '), options.loss === true ? undefined : text);
    if (options.loss === true) {
      // « −N » : le texte tremble (secousse amortie) dès qu'il apparaît.
      const shaking = el('span', 'loss-shake', text);
      shaking.style.animationDelay = `${delay}s`;
      node.append(shaking);
    }
    if (options.mult !== undefined) node.append(el('span', 'mult', ` ${options.mult}`));
    if (options.quip !== undefined) node.append(el('div', 'quip', options.quip));
    node.style.setProperty('--s', String(options.scale ?? 1));
    if (options.top !== undefined) node.style.top = `${options.top}%`;
    if (options.overshoot !== undefined) node.style.setProperty('--ov', String(options.overshoot));
    if (options.forgoneTop !== undefined) {
      node.style.setProperty('--forgone-top', `${options.forgoneTop}%`);
    }
    if (options.fontPx !== undefined) node.style.fontSize = `${options.fontPx}px`;
    if (options.at !== undefined) {
      node.style.left = `${Math.round(options.at.x)}px`;
      node.style.top = `${Math.round(options.at.y)}px`;
    }
    if (options.holdSeconds !== undefined) {
      // Apparition, puis opaque jusqu'à `holdSeconds`, puis effacement : le texte n'est retiré qu'à la fin de celui-ci.
      node.style.animation =
        `hud-pop ${NUMBER_HOLD.popSeconds}s ease-out ${delay}s both, ` +
        `hud-out ${NUMBER_HOLD.fadeSeconds}s linear ${delay + options.holdSeconds}s forwards`;
      node.addEventListener('animationend', (e) => {
        if (e.animationName === 'hud-out') node.remove();
      });
    } else {
      node.style.animationDelay = `${delay}s`;
      node.style.animationDuration = `${durationSeconds}s`;
      node.addEventListener('animationend', () => node.remove());
    }
    root.append(node);
  }

  /** Bulle « Dedans : … » : seulement le contenu immédiat de la poupée vendue. */
  function spawnBubble(content: Content, scale?: ReturnType<typeof num>): void {
    for (const old of root.querySelectorAll('.bubble')) old.remove();
    const bubble = el('div', 'bubble panel');
    let text: string;
    if (content.kind === 'doll') {
      const inner = content.doll;
      const height = dollHeight(inner.layer) * UI_BUBBLE.pxPerUnit;
      const silhouette = el('div', 'silhouette');
      silhouette.style.height = `${height}px`;
      silhouette.style.width = `${height * UI_BUBBLE.widthRatio}px`;
      bubble.append(silhouette);
      const price = formatNum(scaledSalePrice(inner.layer, inner.note, scale));
      text = `${TEXTS.bubbleInside} ${TEXTS.bubbleDollArticle} ${NOTES[inner.note - 1]!.name} (${price})`;
    } else if (content.kind === 'coins') {
      text = `${TEXTS.bubbleInside} ${formatNum(content.amount)} ${TEXTS.bubbleCoins}`;
    } else if (content.kind === 'treasure') {
      text = `${TEXTS.bubbleInside} ${TEXTS.treasureFloat} ${formatNum(content.amount)}`;
    } else if (content.kind === 'trap') {
      text = `${TEXTS.bubbleInside} ${TEXTS.bubbleTrap} (${TEXTS.minus}${formatNum(content.amount)})`;
    } else {
      text = `${TEXTS.bubbleInside} ${TEXTS.bubbleEmpty}`;
    }
    bubble.append(el('span', undefined, text));
    bubble.style.animationDuration = `${DURATIONS.saleReveal}s`;
    bubble.addEventListener('animationend', () => bubble.remove());
    root.append(bubble);
  }

  /** Bulle d'aide unique de quelques secondes (achat d'une nouveauté, premier piège) ; ne bloque rien. */
  function spawnTip(text: string, durationSeconds: number): void {
    for (const old of root.querySelectorAll('.tip')) old.remove();
    const tip = el('div', 'tip panel', text);
    tip.style.animationDuration = `${durationSeconds}s`;
    tip.addEventListener('animationend', () => tip.remove());
    root.append(tip);
  }

  /**
   * Achat : une copie du nœud acheté est posée à sa place (sa carte dans le panneau s'il est ouvert, sinon le bouton « Arbre »),
   * se fait tamponner « Acheté », puis monte et s'efface. À appeler avant que la carte ne change.
   */
  function stampPurchases(game: Game): void {
    if (stampedPurchases < 0) {
      stampedPurchases = game.purchased.length;
      return;
    }
    while (stampedPurchases < game.purchased.length) {
      const id = game.purchased[stampedPurchases++]!;
      const node = nodeById(id);
      if (node === undefined) continue;
      const rect = tree.anchorFor(id);
      const ghost = el('div', 'purchase-ghost panel');
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      ghost.style.width = `${rect.width}px`;
      ghost.style.minHeight = `${rect.height}px`;
      ghost.append(el('span', 'name', node.name), el('span', 'effect', node.effect));
      const mark = el('div', 'purchase-stamp', TEXTS.shopBought);
      mark.style.animationDelay = `${(UI_PURCHASE.stampAt / 100) * UI_PURCHASE.seconds}s`;
      ghost.append(mark);
      ghost.addEventListener('animationend', (e) => {
        if (e.target === ghost) ghost.remove();
      });
      root.append(ghost);
    }
  }

  /**
   * Carte verrouillée : la condition écrite (« Après : Peinture dorée ») et une barre remplie à `percent` % (contour pointillé,
   * jamais la couleur seule).
   */
  function lockedLines(percent: number, goalText: string): HTMLElement[] {
    const bar = el('span', 'lock-bar');
    const fillBar = el('span', 'lock-fill');
    fillBar.style.width = `${percent}%`;
    bar.append(fillBar);
    return [el('span', 'price', goalText), bar];
  }

  /** Carte « Objectif » : la Grande offerte. Même trois états que la boutique (verrouillée, trop chère, achetable). */
  function updateGrande(game: Game): void {
    const offer = grandeOffer(game);
    const affordable = offer.unlocked && game.money.gte(offer.price);
    const missing = offer.unlocked && !affordable ? formatNum(offer.price.sub(game.money)) : '';
    const progress = offer.unlocked ? 100 : 0;
    const signature = `${offer.n}|${offer.unlocked ? 1 : 0}|${affordable ? 1 : 0}|${missing}|${progress}`;
    if (signature === grandeSignature) return;
    grandeSignature = signature;
    const times = Math.round(offer.scale.toNumber());
    const bottom = !offer.unlocked
      ? lockedLines(progress, grandeLockText(game))
      : [
          el(
            'span',
            'price',
            affordable
              ? `${TEXTS.shopBuy} ${formatNum(offer.price)}`
              : `${TEXTS.shopMissing} ${missing}`,
          ),
        ];
    grandeCard.replaceChildren(
      el('span', 'name', `[${TEXTS.keyGrande}] ${TEXTS.grandeName}`),
      el(
        'span',
        'effect',
        `${TEXTS.grandeEffectAll} ${times} · ${TEXTS.grandeEffectSells} ${formatNum(offer.price)}`,
      ),
      ...bottom,
    );
    grandeCard.classList.toggle('affordable', affordable);
    grandeCard.classList.toggle('locked', !offer.unlocked);
  }

  /** Bouton Loupe : charges en pastilles (pleines / vides), sous-titre « +1 dans N poupées » ou « pleine ». */
  function updatePeek(game: Game, slot: Slot | null): void {
    const owned = owns(game, LOUPE_ID);
    peekButton.style.display = owned ? '' : 'none';
    if (!owned) return;
    const max = loupeMax(game);
    const charges = game.loupe.charges;
    const left = loupeRechargeDolls(game) - game.loupe.counter;
    const can = canPeek(game);
    const heart = slot !== null && slot.doll.layer > LOUPE.lastPeekLayer;
    const done = slot !== null && game.peekedKey === slotKey(slot);
    const blind = malusRemaining(game, 'loupe');
    const signature = `${max}|${charges}|${left}|${can ? 1 : 0}|${heart ? 1 : 0}|${done ? 1 : 0}|${blind}`;
    if (signature === peekSignature) return;
    peekSignature = signature;
    const dots = TEXTS.dotFull.repeat(charges) + TEXTS.dotEmpty.repeat(Math.max(0, max - charges));
    let sub: string;
    if (blind > 0) sub = malusLines(game).find((m) => m.kind === 'loupe')?.short ?? '';
    else if (heart) sub = TEXTS.peekHeartSub;
    else if (done) sub = TEXTS.peekDone;
    else if (charges >= max) sub = TEXTS.peekFull;
    else {
      const unit = left === 1 ? TEXTS.peekDollsOne : TEXTS.peekDollsMany;
      sub = `${TEXTS.peekRechargeIn} ${left} ${unit}`;
    }
    peekButton.replaceChildren(
      el('span', undefined, `[${TEXTS.keyPeek}] ${TEXTS.loupe} ${dots}`),
      el('span', 'sub', sub),
    );
    peekButton.disabled = !can;
  }

  /**
   * Un nombre de la vitrine : « +1 copeau » qui jaillit de la case quand la Superbe y arrive (la 5e, qui complète la vitrine, en dit
   * plus et reste plus longtemps), « +N » de la cession, gradué par le montant et tenu jusqu'à l'arrivée de la dernière pièce.
   */
  function showShelfNote(note: ShelfNote): void {
    if (note.kind === 'cede') {
      if (note.gain === null) return;
      spawnFloat(`+${formatNum(note.gain)}`, 0, 0, {
        gain: true,
        fontPx: cedeFontPx(note.grade),
        holdSeconds: cedeSeconds(),
      });
      return;
    }
    const spot = vitrineSpots[note.layer - 1];
    if (spot === undefined) return;
    const copeau = SHELF_FX.copeau;
    spawnFloat(
      `+${note.copeaux} ${copeauWord(note.copeaux)}`,
      0,
      note.completed ? copeau.completeSeconds : copeau.seconds,
      {
        scale: note.completed ? copeau.completeScale : copeau.scale,
        at: {
          x: (spot.x * 0.5 + 0.5) * window.innerWidth,
          y: (0.5 - spot.top * 0.5) * window.innerHeight - copeau.liftPx,
        },
      },
    );
    if (note.completed) {
      spawnFloat(TEXTS.vitrineComplete, 0, copeau.completeSeconds, { scale: copeau.completeScale });
    }
  }

  /** Faire jaillir le montant d'une commande livrée (à l'arrivée de la poupée sur la carte). */
  function releaseDelivery(): void {
    if (pendingDelivery === null) return;
    spawnFloat(pendingDelivery.text, 0, DURATIONS.floatText, {
      gain: true,
      mult: pendingDelivery.mult,
      fontPx: pendingDelivery.fontPx,
    });
    pendingDelivery = null;
  }

  function onPhaseChange(phase: Game['phase']): void {
    if (phase.kind === 'selling') {
      if (phase.delivery === null) {
        spawnFloat(`+${formatNum(phase.gain)}`, 0, DURATIONS.floatText, { gain: true });
      } else {
        // Commande livrée : le montant jaillit quand la poupée arrive sur la carte (tampon), plus gros si le
        // multiplicateur est grand.
        pendingDelivery = {
          text: `+${formatNum(phase.gain)}`,
          mult: `${TEXTS.orderTimes} ${times(phase.delivery.mult)}`,
          fontPx: Math.round(
            UI_SIZES.floatFont *
              lerp(
                DELIVERY_FX.amountScaleMin,
                DELIVERY_FX.amountScaleMax,
                deliveryGrade(phase.delivery.mult),
              ),
          ),
        };
        if (!stampsDriven) releaseDelivery();
      }
      spawnBubble(phase.slot.doll.content, phase.slot.scale);
    }
  }

  /**
   * Bouton Secouer (nœud R3) : sous-titre « secoue (0,6 s) », « secoue… » pendant le geste, puis ce que la poupée a dit
   * (« ♪ ça sonne » ou « silence : vide ») ; « pas le cœur » pour la dernière couche. Masqué avant l'achat.
   */
  function updateShake(game: Game): void {
    const owned = owns(game, SHAKE_ID);
    shakeButton.style.display = owned ? '' : 'none';
    if (!owned) return;
    const target = targetPlaced(game);
    const can = canShake(game);
    const shaking = target !== null && isShaking(game, target);
    const result = target?.shaken ?? null;
    const heart = target !== null && target.slot.doll.layer > LOUPE.lastPeekLayer;
    const cursed = target?.slot.curse?.outer === true;
    const signature = `${can ? 1 : 0}|${shaking ? 1 : 0}|${result ?? ''}|${heart ? 1 : 0}|${cursed ? 1 : 0}`;
    if (signature === shakeSignature) return;
    shakeSignature = signature;
    let sub: string;
    if (shaking) sub = TEXTS.shakeBusy;
    else if (result !== null) sub = shakeBrief(result);
    else if (cursed) sub = TEXTS.curseNoShake;
    else if (heart) sub = TEXTS.shakeHeart;
    else sub = `${TEXTS.shakeReady} (${frDecimal(SHAKE.seconds)} s)`;
    shakeButton.replaceChildren(
      el('span', undefined, `[${TEXTS.keyShake}] ${TEXTS.shake}`),
      el('span', 'sub', sub),
    );
    shakeButton.disabled = !can;
  }

  /** Bouton Garder (nœud M1) : sous-titre « 1 libre » ou « coins pleins ». Masqué avant l'achat. */
  function updateKeep(game: Game): void {
    const owned = owns(game, GUARD_ID);
    keepButton.style.display = owned ? '' : 'none';
    if (!owned) return;
    const free = freeGuardSlots(game);
    const can = canKeep(game);
    const aimed = targetPlaced(game);
    const hint =
      aimed === null || aimed.emerging
        ? ''
        : keepHintText(aimed.slot, owns(game, HURRIED_ORDERS_ID), game.orders.next);
    const signature = `${free}|${guardSlots(game)}|${can ? 1 : 0}|${hint}`;
    if (signature === keepSignature) return;
    keepSignature = signature;
    const sub =
      free === 0 ? TEXTS.keepFull : `${free} ${free === 1 ? TEXTS.keepFree : TEXTS.keepFreePlural}`;
    // Ce que dit la poupée visée : un client la paiera-t-il (RG1), avant de la garder.
    keepButton.replaceChildren(
      el('span', undefined, `[${TEXTS.keyKeep}] ${TEXTS.keep}`),
      el('span', 'sub', sub),
      ...(hint === '' ? [] : [el('span', 'sub hint', hint)]),
    );
    keepButton.disabled = !can;
  }

  /** Bouton Peindre : pots en pastilles, recharge « +1 dans N poupées » ou « plein » ; masqué avant l'achat. */
  function updatePaint(game: Game): void {
    const owned = owns(game, PAINT_ID);
    paintButton.style.display = owned ? '' : 'none';
    if (!owned) return;
    const max = paintMax(game);
    const pots = game.paint.pots;
    const left = PAINT.rechargeDolls - game.paint.counter;
    const can = canPaint(game);
    const dry = malusRemaining(game, 'pinceau');
    const signature = `${max}|${pots}|${left}|${can ? 1 : 0}|${game.painted ? 1 : 0}|${dry}`;
    if (signature === paintSignature) return;
    paintSignature = signature;
    const dots = TEXTS.dotFull.repeat(pots) + TEXTS.dotEmpty.repeat(Math.max(0, max - pots));
    let sub: string;
    if (dry > 0) sub = malusLines(game).find((m) => m.kind === 'pinceau')?.short ?? '';
    else if (game.painted) sub = TEXTS.paintDone;
    else if (pots >= max) sub = TEXTS.paintFull;
    else
      sub = `${TEXTS.paintRechargeIn} ${left} ${left === 1 ? TEXTS.peekDollsOne : TEXTS.peekDollsMany}`;
    paintButton.replaceChildren(
      el('span', undefined, `[${TEXTS.keyPaint}] ${TEXTS.paint}`),
      el('span', 'pots', pots === 0 && !game.painted ? `${dots} ${TEXTS.paintNoPot}` : dots),
      el('span', 'sub', sub),
    );
    paintButton.disabled = !can;
  }

  /**
   * Bouton Ranger (nœud V1) : la case de la Superbe visée, ou ce qui l'en empêche pour l'instant (lecture ou secousse en cours).
   * Visible seulement si la poupée visée peut être rangée (fiche etape-09 §1.1) ; les autres refus (« Seulement une Superbe »,
   * « Pas la Grande », « Case 3 déjà pleine ») se disent quand on appuie sur E.
   */
  function updateStore(game: Game): void {
    const reason = owns(game, VITRINE_ID) ? storeRefusal(game) : 'locked';
    const shown = storeButtonShown(reason);
    storeButton.style.display = shown ? '' : 'none';
    if (!shown) return;
    const target = targetPlaced(game);
    const layer = target === null ? undefined : target.slot.doll.layer;
    const signature = `${reason ?? ''}|${layer ?? ''}`;
    if (signature === storeSignature) return;
    storeSignature = signature;
    const sub =
      reason === null
        ? `${TEXTS.layer} ${layer} · ${TEXTS.vitrineDefinitive}`
        : storeRefusalText(reason, layer) || TEXTS.vitrineStoreSub;
    storeButton.replaceChildren(
      el('span', undefined, `[${TEXTS.vitrineKey}] ${TEXTS.vitrineStore}`),
      el('span', 'sub', sub),
    );
    storeButton.disabled = !canStore(game);
  }

  /** Carte du collectionneur (C4) : ce qu'il veut, ce qu'il paie, dans combien de poupées il repart, et le bouton « Céder ». */
  function updateCollector(game: Game): void {
    const model = collectorModel(game, owns(game, COLLECTOR_ID));
    if (model !== null) lastOffer = { layer: model.layer };
    // Annonces : cession faite, ou collectionneur reparti sans rien prendre.
    if (seenCeded < 0) {
      seenCeded = game.collector.ceded;
      seenLeft = game.collector.left;
    }
    if (game.collector.ceded > seenCeded) {
      seenCeded = game.collector.ceded;
      if (lastOffer !== null) {
        spawnTip(
          cededText(formatNum(collectorGainOf(lastOffer.layer)), lastOffer.layer),
          DURATIONS.tipBuy,
        );
      }
    }
    if (game.collector.left > seenLeft) {
      seenLeft = game.collector.left;
      spawnTip(TEXTS.collectorLeft, DURATIONS.tipBuy);
    }
    const signature =
      model === null ? '' : `${model.layer}|${model.gain}|${model.leaves}|${model.canCede ? 1 : 0}`;
    if (signature === collectorSignature) return;
    collectorSignature = signature;
    setVisible(collector, model !== null);
    if (model === null) return;
    collectorTitle.textContent = model.title;
    collectorLeaves.textContent = `${TEXTS.collectorPays} ${model.gain} · ${model.leaves}`;
    collectorButton.replaceChildren(
      el('span', undefined, `[${TEXTS.collectorKey}] ${TEXTS.collectorCede} +${model.gain}`),
    );
    collectorButton.disabled = !model.canCede;
  }

  /** Les malus de maudites en cours : une ligne chacun (nom, poupées restantes), jamais la couleur seule. */
  function updateMalus(game: Game): void {
    const lines = malusLines(game);
    // Sous la carte de commande (sa hauteur change), ou sous le compteur si le carnet n'est pas acheté.
    if (lines.length > 0) {
      const top =
        order.style.display === 'none'
          ? UI_VITRINE.malusTop
          : order.getBoundingClientRect().bottom + UI_VITRINE.malusGap;
      const written = `${Math.round(top)}px`;
      if (malusPanel.style.top !== written) malusPanel.style.top = written;
    }
    const signature = lines.map((l) => l.text).join('|');
    if (signature === malusSignature) return;
    malusSignature = signature;
    setVisible(malusPanel, lines.length > 0);
    const rows = lines.map((line) => {
      const row = el('div', 'malus-row');
      setMoonText(row, line.text);
      return row;
    });
    malusPanel.replaceChildren(el('div', 'malus-title', TEXTS.curseTitle), ...rows);
  }

  /** Vitrine (V1) : l'étiquette de chaque case, le titre et les copeaux ; la case sous la poupée saisie dit « Ranger ici ». */
  function updateVitrine(game: Game): void {
    const owned = owns(game, VITRINE_ID);
    const grab = game.grab;
    const hint = owned && grab !== null ? dropHint(game) : null;
    hoverCase = hint === null ? -1 : hint.index;
    const model = vitrineModel(game);
    const signature = owned
      ? `${model.cases.map((c) => c.text).join('|')}|${model.summary}|${hint === null ? '' : hint.text}|${hoverCase}`
      : '';
    if (signature === vitrineSignature) return;
    vitrineSignature = signature;
    vitrineOwned = owned;
    if (!owned) return;
    vitrineHead.textContent = `${model.summary} · ${model.copeaux}`;
    vitrineTags.forEach((tag, i) => {
      const text = hint !== null && hoverCase === i ? hint.text : (model.cases[i]?.text ?? '');
      if (tag.textContent !== text) tag.textContent = text;
      tag.classList.toggle('full', model.cases[i]?.full === true);
      tag.classList.toggle('here', hoverCase === i);
    });
  }

  /**
   * Livrer une poupée gardée (RG3) : quand une poupée qui remplit la commande est visée ou gardée, la carte porte le bouton
   * « [C] Livrer N » (la plus chère) ; si une gardée convient, aussi « ✓ ta poupée gardée convient ».
   */
  function updateDeliver(game: Game): void {
    const best = owns(game, ORDERS_ID) ? bestDelivery(game) : null;
    const keptFits = best !== null && deliveryCandidates(game).some((c) => c.kept);
    const signature =
      best === null ? '' : `${best.placed.id}|${formatNum(best.gain)}|${keptFits ? 1 : 0}`;
    if (signature === deliverSignature) return;
    deliverSignature = signature;
    keptLine.style.display = keptFits ? '' : 'none';
    deliverButton.style.display = best === null ? 'none' : '';
    if (best === null) return;
    deliverButton.replaceChildren(
      el('span', undefined, `[${TEXTS.keyDeliver}] ${TEXTS.deliver} ${formatNum(best.gain)}`),
    );
  }

  /** Texte « Belle ou mieux » (la Superbe n'a pas de « mieux »). */
  function wantedNote(minNote: number): string {
    const name = NOTES[minNote - 1]!.name;
    return minNote >= NOTES.length ? name : `${name} ${TEXTS.orderOrBetter}`;
  }

  /**
   * Carte de commande : « Belle ou mieux ●●●○○ », « couche 3 · × 2 », « encore 9 poupées » ; commande dorée = bordure à
   * rayures ET mot « dorée » ; la poupée qui correspond fait pulser la carte (contour épais) ET marque « ✓ ». Entre deux
   * clients : « Prochain client dans N poupées ». Message « Livré » / « Le client est parti » quelques secondes.
   */
  function updateOrder(game: Game, matches: boolean, fx: JuiceFrame | undefined): void {
    const owned = owns(game, ORDERS_ID);
    order.style.display = owned ? '' : 'none';
    if (!owned) return;
    const stats = game.orders;
    if (seenOrders === null) seenOrders = { filled: stats.filled, left: stats.left };
    const noticeEnd = game.tick + ticksFor(UI_ORDER.noticeSeconds);
    if (stats.filled > seenOrders.filled) {
      // Livré : le message attend le tampon (la poupée vole vers la carte) ; sans effets, il est immédiat.
      seenOrders.filled = stats.filled;
      orderNotice = {
        kind: 'delivered',
        since: game.tick,
        from: stampsDriven ? Infinity : game.tick,
        until: stampsDriven ? Infinity : noticeEnd,
        grade: 0,
        golden: false,
      };
    }
    if (stats.left > seenOrders.left) {
      seenOrders.left = stats.left;
      orderNotice = {
        kind: 'left',
        since: game.tick,
        from: game.tick,
        until: noticeEnd,
        grade: 0,
        golden: false,
      };
    }
    // Le tampon tombe quand la poupée arrive (événement de la sensation), ou au plus tard après un délai de sûreté.
    const stamped = fx !== undefined && fx.orderStamp !== seenStamps;
    if (fx !== undefined) seenStamps = fx.orderStamp;
    if (
      orderNotice !== null &&
      orderNotice.kind === 'delivered' &&
      orderNotice.from === Infinity &&
      (stamped || game.tick - orderNotice.since > ticksFor(UI_STAMP.waitSeconds))
    ) {
      orderNotice.from = game.tick;
      orderNotice.until = noticeEnd;
      orderNotice.grade = fx === undefined ? 0 : fx.stampGrade;
      orderNotice.golden = fx === undefined ? false : fx.stampGolden;
      releaseDelivery();
    }
    if (orderNotice !== null && game.tick >= orderNotice.until) orderNotice = null;
    // Pendant le vol de la poupée, la carte garde l'ancienne commande.
    if (orderNotice !== null && orderNotice.from > game.tick) return;
    const active = stats.active;
    const next = stats.next;
    const nextKey = next === null ? '' : `${next.id}|${next.mult}`;
    const signature =
      orderNotice !== null
        ? `notice|${orderNotice.kind}|${orderNotice.from}`
        : active === null
          ? `gap|${stats.gap}|${nextKey}`
          : `${active.order.id}|${active.order.mult}|${active.remaining}|${matches ? 1 : 0}|${nextKey}`;
    if (signature === orderSignature) return;
    orderSignature = signature;
    const delivered = orderNotice !== null && orderNotice.kind === 'delivered';
    const left = orderNotice !== null && orderNotice.kind === 'left';
    order.classList.toggle(
      'golden',
      delivered
        ? order.classList.contains('golden')
        : active !== null && orderNotice === null && active.order.painted,
    );
    order.classList.toggle('match', matches && orderNotice === null);
    order.classList.toggle('delivered', delivered);
    order.classList.toggle('left', left);
    if (!delivered) order.classList.remove('bump');
    if (delivered && orderNotice !== null) {
      // La carte garde l'ancienne commande, un tampon « Livré » tombe dessus et la carte rebondit.
      const mark = el('div', 'order-stamp', TEXTS.orderDeliveredNotice);
      mark.style.setProperty('--g', String(1 + orderNotice.grade * UI_STAMP.gradeScale));
      mark.classList.toggle('gold', orderNotice.golden);
      orderIn.append(mark);
      order.classList.remove('bump');
      void order.offsetWidth; // relance l'animation de rebond
      order.classList.add('bump');
    } else if (orderNotice !== null) {
      orderIn.replaceChildren(el('div', 'order-title', TEXTS.orderLeftNotice));
    } else if (active === null) {
      orderIn.replaceChildren(
        el(
          'div',
          'order-title',
          `${TEXTS.orderNextPrefix} ${Math.max(1, stats.gap)} ${stats.gap <= 1 ? TEXTS.peekDollsOne : TEXTS.peekDollsMany}`,
        ),
        ...nextLine(next),
      );
    } else {
      const spec = active.order;
      const where =
        spec.layer >= MAX_LAYER ? TEXTS.orderHeart : `${TEXTS.orderLayer} ${spec.layer}`;
      const children = [
        el(
          'div',
          'order-title',
          `${TEXTS.iconClient} ${wantedNote(spec.minNote)} ${noteDots(spec.minNote)}`,
        ),
        el('div', 'order-sub', `${where} · ${TEXTS.orderTimes} ${times(spec.mult)}`),
        el(
          'div',
          'order-left',
          `${active.remaining <= 1 ? TEXTS.orderLeftOne : `${TEXTS.orderLeftPrefix} ${active.remaining} ${TEXTS.peekDollsMany}`}${spec.painted ? ` · ${TEXTS.orderGolden} — ${TEXTS.orderNeedsPaint}` : ''}`,
        ),
      ];
      orderIn.replaceChildren(...children, ...nextLine(next));
    }
  }

  /** « Ensuite : Très belle · couche 4 · × 2,5 » (nœud C3a) : la commande suivante, annoncée sous la carte. */
  function nextLine(
    next: { minNote: number; layer: number; mult: number; painted: boolean } | null,
  ): HTMLElement[] {
    if (next === null) return [];
    const where = next.layer >= MAX_LAYER ? TEXTS.orderHeart : `${TEXTS.orderLayer} ${next.layer}`;
    const gold = next.painted ? ` · ${TEXTS.orderGolden}` : '';
    return [
      el(
        'div',
        'order-next',
        `${TEXTS.orderThen} ${wantedNote(next.minNote)} · ${where} · ${TEXTS.orderTimes} ${times(next.mult)}${gold}`,
      ),
    ];
  }

  /**
   * Textes de l'ouverture, lancés quand la phase atteint le début de la révélation (donc plus tôt si un appui l'a
   * écourtée) ; le trésor garde sa durée : sa queue n'est jamais écourtée. Les « +N » restent jusqu'à l'arrivée de la
   * dernière pièce (événement `coinsArrived`), à une taille qui suit la valeur gagnée.
   */
  function spawnOpeningFloats(
    game: Game,
    phase: Extract<Game['phase'], { kind: 'opening' }>,
  ): void {
    const { layer, note } = phase.slot.doll;
    const content = openedContent(phase); // pièces et trésor déjà × 3 si la chaîne est peinte
    // Dans la Grande, le montant porte sa marque « × 96 » (et « × 3 » si la chaîne est peinte) ; il jaillit plus fort.
    const grandeK = phase.slot.scale === undefined ? 1 : phase.slot.scale.toNumber();
    const inGrande = isGrande(phase.slot);
    const badges: string[] = [];
    if (inGrande) badges.push(`${TEXTS.grandeMult} ${Math.round(grandeK)}`);
    if (phase.painted) badges.push(TEXTS.paintBadge);
    const mult = badges.length === 0 ? undefined : badges.join(' · ');
    const overshoot = inGrande ? GRANDE_FEEL.numberOvershoot : undefined;
    const tl = openingTimeline(content.kind);
    const rate = phase.rushed ? INPUT.rushRate : 1;
    // Ticks restants avant la fin de la révélation (la phase peut avoir déjà avancé de quelques ticks).
    const revealLeft = Math.max(0, tl.shake + tl.split + tl.reveal - phase.elapsed);
    const amountPx = amountFontPx(content, grandeK);
    // « renoncé : N » : le prix de la poupée ouverte quand ce qui sort vaut moins (jamais après une vente).
    const renounced = forgone(phase);
    const forgoneText = renounced === null ? null : `${TEXTS.forgone} ${formatNum(renounced)}`;
    if (content.kind === 'coins') {
      const arriveSeconds = (revealLeft + tl.tail) / rate / TICKS_PER_SECOND;
      if (forgoneText !== null) {
        spawnFloat(forgoneText, 0, 0, {
          forgoneTop: UI_FLOAT.forgoneTop.coins,
          holdSeconds: arriveSeconds,
        });
      }
      spawnFloat(`+${formatNum(content.amount)}`, 0, 0, {
        gain: true,
        fontPx: amountPx,
        holdSeconds: arriveSeconds,
        mult,
        overshoot,
        top: inGrande ? UI_FLOAT.grandeAmountTop : undefined,
      });
    } else if (content.kind === 'doll' && inGrande) {
      // Une poupée sort de la Grande : sa valeur (× 96) jaillit, plus grosse pour une note plus haute.
      const inner = content.doll;
      const price = formatNum(scaledSalePrice(inner.layer, inner.note, phase.slot.scale));
      const worth = GRANDE_FEEL.worth;
      const share = (inner.note - 1) / Math.max(1, NOTES.length - 1);
      spawnFloat(`${TEXTS.grandeWorth} ${price}`, 0, worth.seconds, {
        fontPx: Math.round(UI_SIZES.floatFont * lerp(worth.scaleMin, worth.scaleMax, share)),
        mult,
        overshoot,
        top: UI_FLOAT.grandeAmountTop,
      });
    } else if (content.kind === 'treasure') {
      spawnFloat(TEXTS.treasureFloat, 0, DURATIONS.treasureText, {
        hold: true,
        treasure: true,
        rare: true,
        scale: UI_FLOAT.treasureWordScale,
      });
      const arriveSeconds = (revealLeft / rate + tl.tail) / TICKS_PER_SECOND;
      // Après la queue du trésor : le moment du trésor reste intact.
      if (forgoneText !== null) {
        spawnFloat(forgoneText, Math.round(revealLeft / rate + tl.tail), 0, {
          forgoneTop: UI_FLOAT.forgoneTop.treasure,
          holdSeconds: NUMBER_HOLD.forgoneHold,
        });
      }
      spawnFloat(`+${formatNum(content.amount)}`, ticksFor(NUMBER_HOLD.treasureDelay), 0, {
        gain: true,
        treasureAmount: true,
        fontPx: amountPx,
        holdSeconds: arriveSeconds - NUMBER_HOLD.treasureDelay,
        mult,
        overshoot,
        top: inGrande ? UI_FLOAT.grandeTreasureAmountTop : undefined,
      });
    } else if (content.kind === 'trap') {
      // Mot « Piège », puis « −N » (ce qui est vraiment pris : jamais plus que l'argent possédé).
      const stay = (revealLeft + tl.tail) / rate / TICKS_PER_SECOND;
      const loss = phase.loss ?? num(0);
      spawnFloat(TEXTS.trapFloat, 0, stay + UI_FLOAT.emptyLinger, { hold: true, trapWord: true });
      spawnFloat(
        loss.gt(0) ? `${TEXTS.minus}${formatNum(loss)}` : TEXTS.trapNothing,
        ticksFor(NUMBER_HOLD.trapDelay),
        0,
        {
          loss: true,
          fontPx: amountPx,
          holdSeconds: Math.max(0, stay - NUMBER_HOLD.trapDelay),
        },
      );
      if (forgoneText !== null) {
        spawnFloat(forgoneText, ticksFor(NUMBER_HOLD.trapDelay), 0, {
          forgoneTop: UI_FLOAT.forgoneTop.trap,
          holdSeconds: Math.max(0, stay - NUMBER_HOLD.trapDelay),
        });
      }
      if (!game.seenTrap && !tipped.trap) {
        tipped.trap = true;
        spawnTip(TEXTS.trapTip, DURATIONS.tipTrap);
      }
    } else if (content.kind === 'empty') {
      const heart = isHeart(layer);
      const seconds = (revealLeft + tl.tail) / rate / TICKS_PER_SECOND + UI_FLOAT.emptyLinger;
      const word = phase.painted ? TEXTS.emptyPainted : heart ? TEXTS.emptyHeart : TEXTS.empty;
      spawnFloat(word, 0, seconds, {
        droop: true,
        quip: quips.next(note, layer) ?? undefined,
        fontPx: heart ? Math.round(UI_SIZES.floatFont * EMPTY_HEART_FX.wordScale) : undefined,
      });
      if (forgoneText !== null) {
        spawnFloat(forgoneText, 0, 0, {
          forgoneTop: UI_FLOAT.forgoneTop.empty,
          holdSeconds: seconds,
        });
      }
    }
  }

  /** Rebond et lueur du compteur, éclair plein écran : n'écrit dans le DOM que si la valeur change. */
  function applyFx(fx: JuiceFrame): void {
    const scale = fx.counterScale.toFixed(3);
    if (scale !== shown.scale) {
      shown.scale = scale;
      counter.style.transform = scale === '1.000' ? '' : `scale(${scale})`;
    }
    const glow = fx.counterGlow.toFixed(2);
    if (glow !== shown.glow) {
      shown.glow = glow;
      counter.style.setProperty('--glow', glow);
    }
    const danger = fx.counterDanger.toFixed(2);
    if (danger !== shown.danger) {
      shown.danger = danger;
      counter.style.setProperty('--danger-glow', danger);
    }
    const opacity = fx.flashOpacity.toFixed(3);
    if (opacity !== shown.flash) {
      shown.flash = opacity;
      flash.style.opacity = opacity;
    }
    if (fx.flashColor !== shown.flashColor) {
      shown.flashColor = fx.flashColor;
      flash.style.background = cssColor(fx.flashColor);
    }
  }

  /** Bulle d'aide du dernier article « façon de jouer » acheté depuis `since` achats (undefined si aucun). */
  function visiblePurchase(game: Game, since: number): string | undefined {
    for (const id of game.purchased.slice(since)) {
      const tip = nodeById(id)?.tip;
      if (tip !== undefined) return tip;
    }
    return undefined;
  }

  function update(game: Game, fx?: JuiceFrame): void {
    stampsDriven = fx !== undefined;
    // Pendant le vol des pièces, le compteur monte pièce par pièce (l'argent réel est crédité à la fin).
    const extra = fx?.moneyExtra ?? null;
    const money = formatNum(extra === null ? game.money : game.money.add(extra));
    if (money !== shown.money) {
      shown.money = money;
      counterValue.textContent = money;
    }
    // Les deux mains (la 2e avec « Deux mains ») : chaque phase lance ses textes une fois.
    const hands = [game.phase, game.phase2];
    hands.forEach((hand, i) => {
      if (hand !== lastPhase[i]) {
        lastPhase[i] = hand;
        onPhaseChange(hand);
      }
    });

    if (fx !== undefined) {
      applyFx(fx);
      for (const note of fx.shelfNotes) showShelfNote(note);
    }

    const phase = game.phase;
    hands.forEach((hand, i) => {
      if (hand.kind === 'opening' && floatsFor[i] !== hand) {
        const start = openingTimeline('doll');
        if (hand.elapsed >= start.shake + start.split) {
          floatsFor[i] = hand;
          spawnOpeningFloats(game, hand);
        }
      }
    });

    // Étiquette et panneau : visibles pour la poupée lisible (arrivée, posée, ou intérieure dès la révélation),
    // cachés dès que le choix est joué.
    const shownSlot = readableSlot(game);
    const matched = shownSlot === null ? null : matchingOrder(game, shownSlot);
    if (shownSlot !== null) {
      setInfo(
        shownSlot,
        peekedContent(game),
        game.painted,
        matched !== null,
        game.pending !== null,
        paintFactorOf(game),
      );
    }
    setVisible(label, shownSlot !== null);
    setVisible(inside, shownSlot !== null);

    // Établi vide : temps avant la prochaine poupée, ancré sur celle qui avance sur le tapis.
    const coming = game.belt.find(
      (b) => b.slot.index >= 0 && b.ticks < b.duration && b.glide === 0,
    );
    const waiting = phase.kind === 'idle' && game.table.length === 0 && coming !== undefined;
    if (waiting) {
      const text = `${TEXTS.nextIn} ${seconds(coming.duration - coming.ticks)} ${TEXTS.secondsUnit}`;
      if (text !== shown.wait) {
        shown.wait = text;
        wait.textContent = text;
      }
    }
    setVisible(wait, waiting);

    // Ordre refusé : une ouverture ou une vente s'anime déjà.
    if (game.lastRefusal !== null && game.lastRefusal.tick !== seenRefusal) {
      seenRefusal = game.lastRefusal.tick;
      spawnTip(TEXTS.oneHand, DURATIONS.tipBuy);
    }

    stampPurchases(game);
    tree.update(game);
    updateGrande(game);
    updatePeek(game, shownSlot);
    updateShake(game);
    updateKeep(game);
    updateStore(game);
    updateCollector(game);
    updateMalus(game);
    updateVitrine(game);
    updatePaint(game);
    guardOpen = guardSlots(game);
    // Ce que la poupée visée a dit une fois secouée.
    const aimed = targetPlaced(game);
    const shakeText =
      aimed === null || shownSlot === null
        ? ''
        : isShaking(game, aimed)
          ? TEXTS.shakeBusy
          : aimed.shaken === undefined
            ? ''
            : shakeLabel(aimed.shaken);
    if (shakeLine.textContent !== shakeText) shakeLine.textContent = shakeText;
    setVisible(shakeLine, shakeText !== '');
    // Maudite : bandeau ; Superbe dont la case est libre : la ligne « ▣ Vitrine : case 3 libre ».
    const curse = shownSlot === null ? null : curseLabel(shownSlot);
    setMoonText(curseLine, curse === null ? '' : curse.banner);
    setVisible(curseLine, curse !== null);
    const storeText =
      shownSlot === null
        ? null
        : storeAimLine(game, shownSlot, game.painted, owns(game, VITRINE_ID));
    if (storeLine.textContent !== (storeText ?? '')) storeLine.textContent = storeText ?? '';
    setVisible(storeLine, storeText !== null);
    // Rangement refusé (touche E, Y long, lâcher sur une case) : la raison, quelques secondes.
    if (game.lastStoreRefusal !== null && game.lastStoreRefusal.tick !== seenStoreRefusal) {
      seenStoreRefusal = game.lastStoreRefusal.tick;
      const refused = storeRefusalText(game.lastStoreRefusal.reason, shownSlot?.doll.layer);
      if (refused !== '') spawnTip(`${TEXTS.vitrineRefusalPrefix} ${refused}`, DURATIONS.tipBuy);
    }
    // Poupées gardées : ce que dit chacune (RG1) et si elle convient à la commande (RG3).
    const fitting = new Set(
      deliveryCandidates(game)
        .filter((c) => c.kept)
        .map((c) => c.placed.id),
    );
    GUARD.slots.forEach((slotAt, i) => {
      const held = game.table.find((p) => !p.emerging && p.x === slotAt.x && p.z === slotAt.z);
      guardInfoIndex[i] = held === undefined ? -1 : held.slot.index;
      guardInfoText[i] =
        held === undefined || i >= guardSlots(game)
          ? null
          : `${fitting.has(held.id) ? `${TEXTS.iconFits} ` : ''}${keepHintText(held.slot, owns(game, HURRIED_ORDERS_ID), game.orders.next)}`;
    });
    socle2Locked = !hasTwoHands(game);
    updateDeliver(game);
    updateOrder(game, matched !== null || fitting.size > 0, fx);
    if (game.grande.bought !== seenGrandeBought) {
      // Bulle d'aide unique au premier achat de la Grande.
      if (seenGrandeBought === 0) {
        const times = Math.round(GRANDE.firstPrice / GRANDE.innerDivisor);
        spawnTip(`${TEXTS.grandeTipBefore} ${times}${TEXTS.grandeTipAfter}`, DURATIONS.tipBuy);
      }
      seenGrandeBought = game.grande.bought;
    }
    if (game.purchased.length !== seenPurchases) {
      const bought = visiblePurchase(game, seenPurchases);
      seenPurchases = game.purchased.length;
      if (bought !== undefined) spawnTip(bought, DURATIONS.tipBuy);
    }

    // Aide à l'ouverture : sous la poupée du socle, jusqu'à ce que le joueur ait ouvert quelques poupées.
    const hintShown =
      game.opens < UI_HINT.maxOpenings &&
      game.phase.kind === 'idle' &&
      game.table.some((p) => atSocle(p) && !p.emerging);
    hintTag.classList.toggle('off', !hintShown);

    // Une poupée fermée laissée sur le feutre retient la suivante : une information (texte et icône), pas une alarme.
    const held = heldByFelt(game);
    beltNote.classList.toggle('off', !held);
    if (held) {
      const text = `${TEXTS.holdIcon} ${TEXTS.holdNext} : ${closedAhead(game)} ${TEXTS.holdClosed}`;
      if (text !== shown.next) {
        shown.next = text;
        beltNote.textContent = text;
      }
    }
  }

  /** Écrit la place d'un élément posé à un point d'écran normalisé : `lift` px au-dessus, centré. */
  function placeAt(node: HTMLElement, x: number, y: number, lift: number): void {
    const px = (x * 0.5 + 0.5) * window.innerWidth;
    const py = (0.5 - y * 0.5) * window.innerHeight - lift;
    node.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;
  }

  /** Les panneaux qu'une étiquette de poupée ne doit pas recouvrir (relevés une fois par image par `setArrival`). */
  let obstacles: Box[] = [];
  function collectObstacles(): void {
    const panels: [HTMLElement, boolean][] = [
      [order, order.style.display === 'none'],
      [malusPanel, malusPanel.classList.contains('off')],
      [collector, collector.classList.contains('off')],
      [label, label.classList.contains('off')],
      [inside, inside.classList.contains('off')],
    ];
    obstacles = panels
      .filter(([, hidden]) => !hidden)
      .map(([node]) => node.getBoundingClientRect());
  }

  /** Comme `placeAt`, mais l'étiquette descend sous un panneau qu'elle recouvrirait (marge `UI_ARRIVAL.panelMargin`). */
  function placeClear(node: HTMLElement, x: number, y: number, lift: number): void {
    const px = (x * 0.5 + 0.5) * window.innerWidth;
    const py = (0.5 - y * 0.5) * window.innerHeight - lift;
    const w = node.offsetWidth;
    const h = node.offsetHeight;
    const top = placeBelowObstacles(px - w / 2, py - h, w, h, obstacles, UI_ARRIVAL.panelMargin);
    node.style.transform = `translate(${px.toFixed(1)}px, ${(top + h).toFixed(1)}px) translate(-50%, -100%)`;
  }

  /** Points de note, attente et mot « tapis arrêté » suivent les poupées (L2 à L4). */
  function setArrival(frame: ArrivalFrame): void {
    const labels = frame.approaching === null ? frame.queue : [...frame.queue, frame.approaching];
    collectObstacles();
    noteTags.forEach((tag, i) => {
      const point = labels[i];
      tag.classList.toggle('off', point === undefined);
      if (point === undefined) return;
      // Maudite : « ☾ maudite » (fermée) ou « ☾ × 4 » (sortie de sa chaîne) devant les points de note.
      const curse =
        point.curse === null
          ? ''
          : point.curse === 'outer'
            ? `${TEXTS.curseMark} ${TEXTS.curseWord} `
            : `${TEXTS.curseChain} ${frDecimal(CURSE.priceFactor)} `;
      setMoonText(tag, `${curse}${noteDots(point.note)}`);
      tag.classList.toggle('cursed', point.curse !== null);
      placeClear(tag, point.x, point.y, UI_ARRIVAL.noteLift);
    });
    if (frame.approaching !== null) {
      // L3 : « Prochaine poupée dans N s » au-dessus de la poupée en approche (et de sa note).
      placeAt(wait, frame.approaching.x, frame.approaching.y, UI_ARRIVAL.waitLift);
    }
    placeAt(beltNote, frame.belt.x, frame.belt.y, UI_ARRIVAL.noteLift);
    // Vitrine : une étiquette à droite de chaque miniature, à mi-hauteur, au-delà de son ventre et de celui de la suivante (plus
    // proche de la caméra, elle la recouvre en partie) : l'étiquette ne cache jamais une miniature. Le titre est au-dessus de la 1re.
    vitrineSpots = frame.vitrine.cases;
    vitrineHead.classList.toggle('off', !vitrineOwned);
    const shelfX = (i: number, width: number): number => {
      const point = frame.vitrine.cases[i];
      if (point === undefined) return 0;
      const next = frame.vitrine.cases[i + 1];
      const right = Math.max(point.right, next === undefined ? point.right : next.right);
      // Ramenée dans l'écran quand la caméra plonge et pousse la vitrine vers le bord.
      return Math.min(
        (right * 0.5 + 0.5) * window.innerWidth + UI_VITRINE.tagGap,
        window.innerWidth - width - UI_VITRINE.edgeMargin,
      );
    };
    vitrineTags.forEach((tag, i) => {
      const point = frame.vitrine.cases[i];
      tag.classList.toggle('off', !vitrineOwned || point === undefined);
      if (point === undefined) return;
      const px = shelfX(i, tag.offsetWidth);
      const py = (0.5 - point.mid * 0.5) * window.innerHeight;
      tag.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(0, -50%)`;
    });
    {
      // Le titre à gauche de la 1re miniature, calé sur son bord gauche et à sa mi-hauteur : au-dessus il y a la carte « Dedans »,
      // à droite il n'y a pas de place aux couches profondes, en dessous la carte de la Grande.
      const first = frame.vitrine.cases[0];
      if (first !== undefined) {
        const px = (first.left * 0.5 + 0.5) * window.innerWidth - UI_VITRINE.tagGap - vitrineHead.offsetWidth;
        const py = (0.5 - first.mid * 0.5) * window.innerHeight;
        vitrineHead.style.transform = `translate(${Math.max(UI_VITRINE.edgeMargin, px).toFixed(1)}px, ${py.toFixed(1)}px) translate(0, -50%)`;
      }
    }
    placeAt(counterTag, frame.counter.x, frame.counter.y, UI_ARRIVAL.noteLift);
    placeAt(hintTag, frame.hint.x, frame.hint.y, 0);
    guardTags.forEach((tag, i) => {
      const point = frame.guards[i];
      tag.classList.toggle('off', point === undefined || i >= guardOpen);
      if (point !== undefined) placeAt(tag, point.x, point.y, UI_ARRIVAL.noteLift);
    });
    // Ce que dit la poupée gardée : au-dessus de ses points de note, donc de sa tête.
    guardInfos.forEach((tag, i) => {
      const text = guardInfoText[i] ?? null;
      const above = labels.find((label) => label.index === guardInfoIndex[i]);
      tag.classList.toggle('off', above === undefined || text === null);
      if (above === undefined || text === null) return;
      if (tag.textContent !== text) tag.textContent = text;
      placeClear(tag, above.x, above.y, UI_ARRIVAL.noteLift + UI_ARRIVAL.infoLift);
    });
    // Le 2e socle sans « Deux mains » : ovale en pointillé et mot, à la place où il apparaîtra.
    socle2Ghost.classList.toggle('off', !socle2Locked);
    socle2Tag.classList.toggle('off', !socle2Locked);
    if (socle2Locked) {
      const { x, y, halfW, halfH } = frame.socle2;
      const px = (x * 0.5 + 0.5) * window.innerWidth;
      const py = (0.5 - y * 0.5) * window.innerHeight;
      socle2Ghost.style.width = `${(halfW * window.innerWidth).toFixed(1)}px`;
      socle2Ghost.style.height = `${(halfH * window.innerHeight).toFixed(1)}px`;
      socle2Ghost.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
      socle2Tag.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }

  return {
    update,
    setArrival,
    treeInput: { isOpen: () => tree.isOpen(), dispatch: (command) => tree.command(command) },
    intercept(action: Command): boolean {
      if (action === 'buy1' || action === 'buy2' || action === 'buy3') {
        return tree.shortcutBuy(Number(action.slice(3)) - 1);
      }
      return false;
    },
    isOverCollector(px: number, py: number): boolean {
      if (collector.classList.contains('off')) return false;
      const r = collector.getBoundingClientRect();
      return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
    },
    orderAnchor(): [number, number] | null {
      if (order.style.display === 'none') return null;
      const rect = order.getBoundingClientRect();
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (width <= 0 || height <= 0) return null;
      return [
        ((rect.left + rect.width / 2) / width) * 2 - 1,
        1 - ((rect.top + rect.height / 2) / height) * 2,
      ];
    },
    dispose(): void {
      tree.dispose();
      root.remove();
    },
  };
}
