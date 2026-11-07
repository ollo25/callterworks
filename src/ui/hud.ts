// Interface HTML par-dessus le canvas : compteur, infos de la poupée posée, boutons, file, bulle d'après-vente.
// Lit l'état, ne le modifie pas (sauf par les actions qu'elle renvoie via `onAction`).
// Textes dans data/texts.ts, tailles dans data/ui.ts, durées dans data/feel.ts.
import './hud.css';
import {
  coinBounds,
  contentOdds,
  dollHeight,
  salePrice,
  treasureBounds,
  type Content,
} from '../core/doll.ts';
import {
  isRushable,
  openingTimeline,
  readableSlot,
  slotPrice,
  ticksFor,
  type Action,
  type Game,
  type Slot,
} from '../core/game.ts';
import { formatNum } from '../core/numbers.ts';
import { DELIVERY, MAX_LAYER, NOTES } from '../data/balance.ts';
import { DURATIONS, EMPTY_HEART_FX, INPUT, NUMBER_HOLD, NUMBER_POP } from '../data/feel.ts';
import type { StyleSpec } from '../data/styles/types.ts';
import { TEXTS } from '../data/texts.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { UI_BAR, UI_BUBBLE, UI_FLOAT, UI_SIZES } from '../data/ui.ts';
import { amountFontPx } from '../render/grade.ts';
import type { JuiceFrame } from '../render/juice.ts';
import { createQuipPicker, isHeart } from './quips.ts';

export interface Hud {
  /** `fx` = ce que la sensation a calculé pour cette image (compteur, éclair) ; sans lui, l'interface reste au repos. */
  update(game: Game, fx?: JuiceFrame): void;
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

function noteDots(note: number): string {
  return TEXTS.dotFull.repeat(note) + TEXTS.dotEmpty.repeat(NOTES.length - note);
}

export function createHud(
  container: HTMLElement,
  onAction: (action: Action) => void,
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
    '--fs-treasure': `${UI_SIZES.treasureFont}px`,
    '--fs-bubble': `${UI_SIZES.bubbleFont}px`,
    '--fs-wait': `${UI_SIZES.waitFont}px`,
    '--button-width': `${UI_SIZES.buttonWidth}px`,
    '--button-height': `${UI_SIZES.buttonHeight}px`,
    '--bar-width': `${UI_BAR.width}px`,
    '--bar-height': `${UI_BAR.height}px`,
    '--label-fade': `${DURATIONS.labelFade}s`,
    '--reward': cssColor(PALETTE.reward),
    '--rare': cssColor(PALETTE.rare),
    '--fs-quip': `${UI_SIZES.quipFont}px`,
    '--float-top': `${UI_FLOAT.top}%`,
    '--treasure-top': `${UI_FLOAT.treasureTop}%`,
    '--treasure-amount-top': `${UI_FLOAT.treasureAmountTop}%`,
  };
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);

  const flash = el('div', 'flash');
  const counter = el('div', 'counter panel');
  const counterValue = el('span');
  counter.append(`${TEXTS.counter} : `, counterValue);

  const label = el('div', 'label panel fade off');
  const noteLine = el('div', 'note');
  const layerLine = el('div', 'layer');
  label.append(noteLine, layerLine);

  const wait = el('div', 'wait panel fade off');

  const inside = el('div', 'inside panel fade off');
  const list = el('ul');
  inside.append(el('h2', undefined, TEXTS.inside), list);

  const queue = el('div', 'queue panel');
  const queueText = el('div');
  const bar = el('div', 'bar');
  const fill = el('div', 'fill');
  bar.append(fill);
  const nextText = el('div');
  queue.append(queueText, bar, nextText);

  const actions = el('div', 'actions');
  const sellButton = el('button');
  const openButton = el('button');
  for (const [button, action] of [
    [sellButton, 'sell'],
    [openButton, 'open'],
  ] as const) {
    button.type = 'button';
    button.tabIndex = -1; // jamais focalisé : Espace ne doit pas cliquer deux fois
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', () => onAction(action));
  }
  actions.append(sellButton, openButton);

  root.append(flash, counter, label, wait, inside, queue, actions);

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
  ${pop.peakAt}% { opacity: 1; transform: translate(-50%, ${rise(pop.peakAt)}) scale(calc(var(--s) * ${pop.overshoot})); }
  ${pop.settleAt}% { opacity: 1; transform: translate(-50%, ${rise(pop.settleAt)}) scale(var(--s)); }
  100% { opacity: 0; transform: translate(-50%, -${UI_FLOAT.risePx}px) scale(var(--s)); }
}
@keyframes hud-pop {
  0% { opacity: 0; transform: translate(-50%, 0) scale(calc(var(--s) * ${pop.startScale})); }
  ${(pop.peakAt / pop.settleAt) * 100}% { opacity: 1; transform: translate(-50%, ${rise(pop.peakAt)}) scale(calc(var(--s) * ${pop.overshoot})); }
  100% { opacity: 1; transform: translate(-50%, ${rise(pop.settleAt)}) scale(var(--s)); }
}
@keyframes hud-out {
  0% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes hud-hold {
  0% { opacity: 0; transform: translate(-50%, 0) scale(calc(var(--s) * ${pop.startScale})); }
  ${pop.peakAt}% { opacity: 1; transform: translate(-50%, 0) scale(calc(var(--s) * ${pop.overshoot})); }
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
    flash: '',
    flashColor: -1,
  };
  let buttonSignature = '';
  let lastPhase: Game['phase'] | null = null;
  /** Ouverture dont les textes qui jaillissent (« +N », « Vide », « TRÉSOR ») ont déjà été lancés. */
  let floatsFor: Game['phase'] | null = null;
  /** Phrases du vide : tournent dans l'ordre, une ouverture vide sur deux ou trois (voir quips.ts). */
  const quips = createQuipPicker();

  function setVisible(node: HTMLElement, visible: boolean): void {
    node.classList.toggle('off', !visible);
  }

  /** Remplit l'étiquette et le panneau « Dedans » pour cette poupée (seulement si elle change). */
  function setInfo(slot: Slot): void {
    const key = `${slot.index}:${slot.doll.layer}`;
    if (key === shown.slotKey) return;
    shown.slotKey = key;
    const { layer, note } = slot.doll;
    noteLine.textContent = `${NOTES[note - 1]!.name} ${noteDots(note)}`;
    layerLine.textContent =
      layer >= MAX_LAYER ? TEXTS.layerCore : `${TEXTS.layer} ${layer} / ${MAX_LAYER}`;
    const odds = contentOdds(layer);
    const lines: string[] = [];
    if (odds.doll > 0) {
      const name = layer === MAX_LAYER - 1 ? TEXTS.heartRow : TEXTS.dollRow;
      const low = formatNum(salePrice(layer + 1, 1));
      const high = formatNum(salePrice(layer + 1, NOTES.length));
      lines.push(
        `${TEXTS.iconDoll} ${name} — ${percent(odds.doll)} — ${TEXTS.worth} ${low} ${TEXTS.to} ${high}`,
      );
    }
    if (odds.treasure > 0) {
      const t = treasureBounds();
      lines.push(
        `${TEXTS.iconTreasure} ${TEXTS.treasureRow} — ${percent(odds.treasure)} — ${formatNum(t.min)} ${TEXTS.to} ${formatNum(t.max)}`,
      );
    }
    const coins = coinBounds(layer);
    lines.push(
      `${TEXTS.iconCoins} ${TEXTS.coinsRow} — ${percent(odds.coins)} — ${formatNum(coins.min)} ${TEXTS.to} ${formatNum(coins.max)}`,
    );
    lines.push(`${TEXTS.iconEmpty} ${TEXTS.emptyRow} — ${percent(odds.empty)}`);
    list.replaceChildren(...lines.map((text) => el('li', undefined, text)));
  }

  /**
   * Boutons (fiche §R2.1). `slot` = poupée lisible (fenêtre de lecture ou choix) : boutons normaux avec son prix ;
   * `held` = appui retenu (bouton enfoncé, sous-titre « retenu »). Sans poupée lisible : « » plus vite » si
   * un appui peut écourter la phase, sinon « … » grisé (queue du trésor, socle vide).
   */
  function setButtons(slot: Slot | null, held: Action | null, rushable: boolean): void {
    const price = slot === null ? '' : formatNum(slotPrice(slot));
    const mode = slot !== null ? 'read' : rushable ? 'rush' : 'busy';
    const signature = `${mode}|${price}|${held ?? ''}`;
    if (signature === buttonSignature) return;
    buttonSignature = signature;
    if (mode === 'read') {
      sellButton.replaceChildren(
        el('span', undefined, `[${TEXTS.keySell}] ${TEXTS.sell} ${price}`),
        el('span', 'sub', held === 'sell' ? TEXTS.held : ''),
      );
      openButton.replaceChildren(
        el('span', undefined, `[${TEXTS.keyOpen}] ${TEXTS.open}`),
        el('span', 'sub', held === 'open' ? TEXTS.held : `${TEXTS.giveUp} ${price}`),
      );
    } else if (mode === 'rush') {
      for (const button of [sellButton, openButton]) {
        button.replaceChildren(el('span', undefined, TEXTS.rush), el('span', 'sub', TEXTS.rushSub));
      }
    } else {
      for (const button of [sellButton, openButton]) {
        button.replaceChildren(el('span', undefined, TEXTS.busy));
      }
    }
    sellButton.classList.toggle('held', mode === 'read' && held === 'sell');
    openButton.classList.toggle('held', mode === 'read' && held === 'open');
    sellButton.disabled = mode === 'busy';
    openButton.disabled = mode === 'busy';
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
    const node = el('div', classes.join(' '), text);
    if (options.quip !== undefined) node.append(el('div', 'quip', options.quip));
    node.style.setProperty('--s', String(options.scale ?? 1));
    if (options.fontPx !== undefined) node.style.fontSize = `${options.fontPx}px`;
    const delay = delayTicks / TICKS_PER_SECOND;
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
  function spawnBubble(content: Content): void {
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
      const price = formatNum(salePrice(inner.layer, inner.note));
      text = `${TEXTS.bubbleInside} ${TEXTS.bubbleDollArticle} ${NOTES[inner.note - 1]!.name} (${price})`;
    } else if (content.kind === 'coins') {
      text = `${TEXTS.bubbleInside} ${formatNum(content.amount)} ${TEXTS.bubbleCoins}`;
    } else if (content.kind === 'treasure') {
      text = `${TEXTS.bubbleInside} ${TEXTS.treasureFloat} ${formatNum(content.amount)}`;
    } else {
      text = `${TEXTS.bubbleInside} ${TEXTS.bubbleEmpty}`;
    }
    bubble.append(el('span', undefined, text));
    bubble.style.animationDuration = `${DURATIONS.saleReveal}s`;
    bubble.addEventListener('animationend', () => bubble.remove());
    root.append(bubble);
  }

  function onPhaseChange(game: Game): void {
    const phase = game.phase;
    if (phase.kind === 'selling') {
      spawnFloat(`+${formatNum(phase.gain)}`, 0, DURATIONS.floatText, { gain: true });
      spawnBubble(phase.slot.doll.content);
    }
  }

  /**
   * Textes de l'ouverture, lancés quand la phase atteint le début de la révélation (donc plus tôt si un appui l'a
   * écourtée) ; le trésor garde sa durée : sa queue n'est jamais écourtée. Les « +N » restent jusqu'à l'arrivée de la
   * dernière pièce (événement `coinsArrived`), à une taille qui suit la valeur gagnée.
   */
  function spawnOpeningFloats(phase: Extract<Game['phase'], { kind: 'opening' }>): void {
    const { content, layer, note } = phase.slot.doll;
    const tl = openingTimeline(content.kind);
    const rate = phase.rushed ? INPUT.rushRate : 1;
    // Ticks restants avant la fin de la révélation (la phase peut avoir déjà avancé de quelques ticks).
    const revealLeft = Math.max(0, tl.shake + tl.split + tl.reveal - phase.elapsed);
    const amountPx = amountFontPx(content);
    if (content.kind === 'coins') {
      const arriveSeconds = (revealLeft + tl.tail) / rate / TICKS_PER_SECOND;
      spawnFloat(`+${formatNum(content.amount)}`, 0, 0, {
        gain: true,
        fontPx: amountPx,
        holdSeconds: arriveSeconds,
      });
    } else if (content.kind === 'treasure') {
      spawnFloat(TEXTS.treasureFloat, 0, DURATIONS.treasureText, {
        hold: true,
        treasure: true,
        rare: true,
        scale: UI_FLOAT.treasureWordScale,
      });
      const arriveSeconds = (revealLeft / rate + tl.tail) / TICKS_PER_SECOND;
      spawnFloat(`+${formatNum(content.amount)}`, ticksFor(NUMBER_HOLD.treasureDelay), 0, {
        gain: true,
        treasureAmount: true,
        fontPx: amountPx,
        holdSeconds: arriveSeconds - NUMBER_HOLD.treasureDelay,
      });
    } else if (content.kind === 'empty') {
      const heart = isHeart(layer);
      const seconds = (revealLeft + tl.tail) / rate / TICKS_PER_SECOND + UI_FLOAT.emptyLinger;
      spawnFloat(heart ? TEXTS.emptyHeart : TEXTS.empty, 0, seconds, {
        droop: true,
        quip: quips.next(note, layer) ?? undefined,
        fontPx: heart ? Math.round(UI_SIZES.floatFont * EMPTY_HEART_FX.wordScale) : undefined,
      });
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

  function update(game: Game, fx?: JuiceFrame): void {
    // Pendant le vol des pièces, le compteur monte pièce par pièce (l'argent réel est crédité à la fin).
    const extra = fx?.moneyExtra ?? null;
    const money = formatNum(extra === null ? game.money : game.money.add(extra));
    if (money !== shown.money) {
      shown.money = money;
      counterValue.textContent = money;
    }
    if (game.phase !== lastPhase) {
      lastPhase = game.phase;
      onPhaseChange(game);
    }

    if (fx !== undefined) applyFx(fx);

    const phase = game.phase;
    if (phase.kind === 'opening' && floatsFor !== phase) {
      const start = openingTimeline('doll');
      if (phase.elapsed >= start.shake + start.split) {
        floatsFor = phase;
        spawnOpeningFloats(phase);
      }
    }

    // Étiquette et panneau : visibles pour la poupée lisible (arrivée, posée, ou intérieure dès la révélation),
    // cachés dès que le choix est joué.
    const shownSlot = readableSlot(game);
    if (shownSlot !== null) setInfo(shownSlot);
    setVisible(label, shownSlot !== null);
    setVisible(inside, shownSlot !== null);

    // Socle vide : temps avant la prochaine poupée (le tapis tourne, la file est vide).
    const interval = ticksFor(DELIVERY.intervalSeconds);
    const toBelt = interval - game.beltTicks;
    if (phase.kind === 'idle') {
      const text = `${TEXTS.nextIn} ${seconds(toBelt + ticksFor(DURATIONS.deliver))} ${TEXTS.secondsUnit}`;
      if (text !== shown.wait) {
        shown.wait = text;
        wait.textContent = text;
      }
    }
    setVisible(wait, phase.kind === 'idle');

    setButtons(shownSlot, game.pending, isRushable(phase));

    const full = game.queue.length >= DELIVERY.queueSize;
    const queueLabel = full
      ? TEXTS.queueFull
      : `${TEXTS.queue} ${game.queue.length}/${DELIVERY.queueSize}`;
    if (queueLabel !== shown.queue) {
      shown.queue = queueLabel;
      queueText.textContent = queueLabel;
    }
    const nextLabel = full ? '' : `${TEXTS.nextShort} : ${seconds(toBelt)} ${TEXTS.secondsUnit}`;
    if (nextLabel !== shown.next) {
      shown.next = nextLabel;
      nextText.textContent = nextLabel;
    }
    const width = Math.round((full ? 0 : game.beltTicks / interval) * UI_BAR.width);
    if (width !== shown.fill) {
      shown.fill = width;
      fill.style.width = `${width}px`;
    }
  }

  return {
    update,
    dispose(): void {
      root.remove();
    },
  };
}
