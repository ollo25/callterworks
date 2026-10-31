// HUD : barre du haut (pièces, revenu/s, chaîne) et colonne d'achats à droite.
// Chaque bouton envoie une action ; l'état grisé vient de core/shop.ts (comparaison Decimal), jamais
// du texte affiché. Coûts : formatCost (arrondi au supérieur), argent : formatNum (tronqué).
import { HUD_REFRESH_PER_SECOND } from '../data/graphics.ts';
import { TASK } from '../data/task.ts';
import {
  BREAK_NOTICE,
  CHAIN_INFO,
  GRID_LABEL,
  HINT,
  MECHANISM_NAMES,
  REARM_LABEL,
  SHOP_HINTS,
  TASK_LINE,
  UNLOCK_EFFECT,
  UNLOCK_HINTS,
  UNLOCK_LABEL,
} from '../data/texts.ts';
import { cycleTicks, incomeOf, nextUnlock, passageOf } from '../core/economy.ts';
import { formatCost, formatNum } from '../core/numbers.ts';
import { previewPurchase, type Purchase, type PurchasePreview } from '../core/shop.ts';
import type { GameState } from '../core/state.ts';
import { formatSeconds, rearmTicks } from '../core/timing.ts';
import { UNLOCKS } from '../data/balance.ts';
import type { Action, ShopItem } from '../input/actions.ts';
import { frameLimitText } from '../platform/prefs.ts';

// U+00A0 (espace insécable) et U+2212 (signe moins)
const NBSP = ' ';
const MINUS = '−';

/** Achat sans effet immédiat sur le revenu (étage vide traversé, grille agrandie). */
const UNCHANGED = 'revenu inchangé : la machine reste reliée';

const ITEMS: readonly ShopItem[] = ['unlock', 'rearm', 'floor', 'grid'];

const LABELS: Record<ShopItem, string> = {
  unlock: UNLOCK_LABEL,
  rearm: REARM_LABEL,
  floor: 'Nouvel étage',
  grid: GRID_LABEL,
};

/** N'écrit dans le DOM que si le texte change. */
function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function purchaseOf(item: ShopItem, gridFloor: number): Purchase {
  return item === 'grid' ? { kind: 'grid', floor: gridFloor } : { kind: item };
}

/** Nom du prochain déblocage (« Débloquer : Levier »). */
function unlockName(state: GameState): string {
  const id = nextUnlock(state);
  return UNLOCK_LABEL.replace('{name}', id === null ? '—' : MECHANISM_NAMES[id]);
}

/** « +12 %/s », « −35 %/s », ou un montant si le revenu de départ est nul. */
function deltaText(pv: PurchasePreview): { text: string; drop: boolean } {
  const before = pv.incomeBefore;
  const after = pv.incomeAfter;
  const drop = after.lt(before);
  if (before.lte(0)) {
    return { text: `+${formatNum(after.sub(before))}/s`, drop };
  }
  const pct = Math.round(after.div(before).sub(1).toNumber() * 100);
  const sign = pct < 0 || drop ? MINUS : '+';
  return { text: `${sign}${Math.abs(pct)}${NBSP}%/s`, drop };
}

function detailText(item: ShopItem, state: GameState, gridFloor: number): string {
  if (item === 'unlock') return `Mécanismes débloqués : ${state.unlocks}/${UNLOCKS.order.length}`;
  if (item === 'rearm') {
    const a = formatSeconds(rearmTicks(state.rearmLevel));
    const b = formatSeconds(rearmTicks(state.rearmLevel + 1));
    return `Réarmement : ${a} s → ${b} s`;
  }
  if (item === 'floor') {
    return `Étages : ${state.floors.length} → ${state.floors.length + 1} (ajouté en bas)`;
  }
  const size = state.floors[gridFloor]?.size ?? 0;
  return `Étage ${gridFloor + 1} : ${size}×${size} → ${size + 1}×${size + 1}`;
}

interface Row {
  button: HTMLButtonElement;
  name: HTMLSpanElement;
  phrase: HTMLDivElement;
  cost: HTMLSpanElement;
  effect: HTMLDivElement;
  detail: HTMLDivElement;
}

export class Hud {
  private readonly top = document.createElement('div');
  private readonly coins = document.createElement('span');
  private readonly income = document.createElement('span');
  private readonly chain = document.createElement('span');
  private readonly hint = document.createElement('div');
  private readonly fps = document.createElement('button');
  private readonly follow = document.createElement('button');
  private readonly shop = document.createElement('div');
  private readonly rows = new Map<ShopItem, Row>();
  private lastRefresh = -Infinity;
  private dirty = true;
  /** Vrai tant que « Agrandir » est survolé ou a le focus : l'étage visé est surligné. */
  private gridHover = false;
  private gridWrap: HTMLElement | null = null;
  private gridButton: HTMLButtonElement | null = null;
  get gridPreview(): boolean {
    return (
      this.gridHover || (this.gridButton !== null && document.activeElement === this.gridButton)
    );
  }

  constructor(
    onAction: (a: Action) => void,
    /** Étage visé par « Agrandir la grille » : celui en édition, sinon le dernier. */
    private readonly gridFloor: () => number,
    /** true = vue d'édition (le conseil « cliquez sur un étage » est masqué). */
    private readonly editing: () => boolean,
    /** Limite d'images courante (0 = illimité). */
    private readonly frameLimit: () => number,
    /** true = la caméra suit la réaction. */
    private readonly following: () => boolean,
  ) {
    this.top.className = 'hud-top';
    this.coins.className = 'hud-coins';
    this.income.className = 'hud-income';
    this.chain.className = 'hud-limit';
    this.hint.className = 'hud-hint';
    this.hint.textContent = `${TASK_LINE.replace('{task}', TASK.name.toLowerCase())} · ${HINT}`;
    const line = document.createElement('div');
    line.append(this.coins, this.income, this.chain);
    this.fps.className = 'hud-fps';
    this.fps.addEventListener('click', () => {
      onAction({ type: 'cycleFrameLimit' });
      this.dirty = true;
    });
    this.follow.className = 'hud-fps';
    this.follow.addEventListener('click', () => {
      onAction({ type: 'toggleFollow' });
      this.dirty = true;
    });
    this.top.append(line, this.hint, this.fps, this.follow);

    this.shop.className = 'hud-shop';
    for (const item of ITEMS) {
      const button = document.createElement('button');
      const head = document.createElement('div');
      head.className = 'hud-row-head';
      const name = document.createElement('span');
      name.textContent = LABELS[item];
      const cost = document.createElement('span');
      cost.className = 'hud-cost';
      head.append(name, cost);
      const phrase = document.createElement('div');
      phrase.className = 'hud-phrase';
      const effect = document.createElement('div');
      effect.className = 'hud-effect';
      const detail = document.createElement('div');
      detail.className = 'hud-detail';
      button.append(head, phrase, effect, detail);
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-disabled') === 'true') return;
        onAction({ type: 'buy', item });
        this.dirty = true;
      });
      // Bouton grisé = aria-disabled (et non disabled) : il garde le focus clavier et le survol.
      const wrap = document.createElement('div');
      if (item === 'grid') {
        this.gridWrap = wrap;
        this.gridButton = button;
        wrap.addEventListener('pointerenter', () => (this.gridHover = true));
        wrap.addEventListener('pointerleave', () => (this.gridHover = false));
      }
      this.rows.set(item, { button, name, phrase, cost, effect, detail });
      wrap.appendChild(button);
      this.shop.appendChild(wrap);
    }
    document.body.append(this.top, this.shop);
  }

  /** À appeler à chaque image ; réécrit le DOM HUD_REFRESH_PER_SECOND fois par seconde au plus. */
  update(state: GameState, now: number): void {
    if (!this.dirty && now - this.lastRefresh < 1000 / HUD_REFRESH_PER_SECOND) return;
    this.dirty = false;
    this.lastRefresh = now;

    const passage = passageOf(state);
    const cycle = cycleTicks(passage, rearmTicks(state.rearmLevel));
    const placed = state.floors.reduce((n, f) => n + f.mechanisms.length, 0);
    this.coins.textContent = `Pièces : ${formatNum(state.coins)}`;
    this.income.textContent = `${formatNum(incomeOf(state, passage))}/s`;
    this.chain.textContent =
      passage.broken !== null || cycle === null || passage.taskTick === null
        ? BREAK_NOTICE.replace('{n}', String((passage.broken?.floor ?? 0) + 1))
        : CHAIN_INFO.replace('{chain}', formatSeconds(passage.taskTick))
            .replace('{cycle}', formatSeconds(cycle))
            .replace('{n}', String(passage.length))
            .replace('{total}', String(placed));
    this.hint.hidden = this.editing();
    this.fps.textContent = `Images : ${frameLimitText(this.frameLimit())} (F)`;
    this.follow.textContent = `Caméra : ${this.following() ? 'suit la réaction' : 'libre'} (C)`;

    const gridFloor = this.gridFloor();
    this.gridHover = this.gridWrap?.matches(':hover') ?? false;
    for (const [item, row] of this.rows) {
      const pv = previewPurchase(state, purchaseOf(item, gridFloor));
      const maxed = pv.result === 'maxed' || pv.result === 'noFloor';
      row.button.setAttribute('aria-disabled', pv.result !== 'ok' ? 'true' : 'false');
      row.button.classList.toggle('maxed', maxed);
      const unlockId = nextUnlock(state);
      setText(
        row.name,
        item === 'grid'
          ? GRID_LABEL.replace('{n}', String(gridFloor + 1))
          : item === 'unlock'
            ? unlockName(state)
            : LABELS[item],
      );
      setText(
        row.phrase,
        item === 'unlock'
          ? ((unlockId !== null ? UNLOCK_HINTS[unlockId] : undefined) ?? 'Tout est débloqué')
          : SHOP_HINTS[item].replace('{n}', String(gridFloor + 1)),
      );
      setText(row.cost, maxed ? '—' : formatCost(pv.cost));
      setText(
        row.detail,
        maxed
          ? item === 'grid' || item === 'floor'
            ? `Étage ${gridFloor + 1} : taille maximale`
            : 'Maximum atteint'
          : detailText(item, state, gridFloor),
      );
      if (maxed) {
        setText(row.effect, '');
        continue;
      }
      const { text, drop } = deltaText(pv);
      setText(
        row.effect,
        item === 'unlock' ? UNLOCK_EFFECT : pv.incomeAfter.eq(pv.incomeBefore) ? UNCHANGED : text,
      );
      row.effect.classList.toggle('drop', drop);
    }
  }
}
