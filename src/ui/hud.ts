// HUD (étape 10) : barre du haut (pièces, revenu/s, limite) et colonne d'achats à droite.
// Chaque bouton envoie une action ; l'état grisé vient de core/shop.ts (comparaison Decimal), jamais
// du texte affiché. Coûts : formatCost (arrondi au supérieur), argent : formatNum (tronqué).
import { BONUS_FLASH_MS, HUD_REFRESH_PER_SECOND } from '../data/graphics.ts';
import { BONUS_BALLS_MAX, RING_CAPACITY_BALLS_PER_SECOND } from '../data/balance.ts';
import { BONUS_COUNTER, BONUS_RULE, GRID_LABEL, SHOP_HINTS } from '../data/texts.ts';
import {
  incomePerSecond,
  liftCapacity,
  pieceCapacity,
  throughput,
  type ThroughputLimit,
} from '../core/economy.ts';
import type { Kinematics } from '../core/motion.ts';
import { formatCost, formatNum } from '../core/numbers.ts';
import { previewPurchase, type Purchase, type PurchasePreview } from '../core/shop.ts';
import type { GameState } from '../core/state.ts';
import type { Action, ShopItem } from '../input/actions.ts';
import { frameLimitText } from '../platform/prefs.ts';

// U+00A0 (espace insécable) et U+2212 (signe moins)
const NBSP = ' ';
const MINUS = '−';

const ITEMS: readonly ShopItem[] = ['ball', 'lift', 'floor', 'grid', 'ring'];

const LABELS: Record<ShopItem, string> = {
  ball: 'Acheter une bille',
  lift: 'Améliorer l’ascenseur',
  floor: 'Nouvel étage',
  grid: GRID_LABEL,
  ring: 'Capacité de l’anneau',
};

const LIMITS: Record<ThroughputLimit, string> = {
  balls: 'nombre de billes',
  lift: 'ascenseur saturé',
  capacity: 'anneau saturé',
};

/** Libellé de la limite : 'capacity' n'est pas un blocage (débordement), donc sans « Limite : ». */
function limitText(limit: ThroughputLimit): string {
  return limit === 'capacity' ? 'Anneau saturé : surplus sans bonus' : `Limite : ${LIMITS[limit]}`;
}

/** Ce qui fait baisser le revenu, jusqu'à ce que le joueur construise. */
const DROP_REASON: Partial<Record<ShopItem, string>> = {
  floor: 'tant que l’étage est vide',
  grid: 'tant que le circuit n’est pas reprolongé jusqu’à l’entrée',
};

/** N'écrit dans le DOM que si le texte change. */
function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function purchaseOf(item: ShopItem, gridFloor: number): Purchase {
  return item === 'grid' ? { kind: 'grid', floor: gridFloor } : { kind: item };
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
  switch (item) {
    case 'ball':
      return `Billes : ${state.balls} → ${state.balls + 1}`;
    case 'lift': {
      const a = formatNum(liftCapacity(state.liftLevel));
      const b = formatNum(liftCapacity(state.liftLevel + 1));
      return `Ascenseur : ${a} → ${b} billes/s`;
    }
    case 'floor':
      return `Étages : ${state.floors.length} → ${state.floors.length + 1} (ajouté en bas)`;
    case 'grid': {
      const size = state.floors[gridFloor]?.size ?? 0;
      return `Étage ${gridFloor + 1} : ${size}×${size} → ${size + 1}×${size + 1}`;
    }
    case 'ring': {
      const a = pieceCapacity(state, 'anneau', RING_CAPACITY_BALLS_PER_SECOND);
      const b = pieceCapacity(
        { ...state, ringLevel: state.ringLevel + 1 },
        'anneau',
        RING_CAPACITY_BALLS_PER_SECOND,
      );
      return `Anneau : ${formatNum(a)} → ${formatNum(b)} billes/s`;
    }
  }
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
  private readonly limit = document.createElement('span');
  private readonly hint = document.createElement('div');
  private readonly fps = document.createElement('button');
  private readonly shop = document.createElement('div');
  private readonly rows = new Map<ShopItem, Row>();
  private readonly bonus = document.createElement('span');
  private lastRefresh = -Infinity;
  private dirty = true;
  private bonusText = '';
  private flashUntil = 0;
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
    private readonly kinematics: Kinematics,
    /** Étage visé par « Agrandir la grille » : celui en édition, sinon le dernier. */
    private readonly gridFloor: () => number,
    /** true = vue d'édition (le conseil « cliquez sur un étage » est masqué). */
    private readonly editing: () => boolean,
    /** Limite d'images courante (0 = illimité). */
    private readonly frameLimit: () => number,
  ) {
    this.top.className = 'hud-top';
    this.coins.className = 'hud-coins';
    this.income.className = 'hud-income';
    this.limit.className = 'hud-limit';
    this.hint.className = 'hud-hint';
    this.hint.textContent =
      'Cliquez sur un étage pour le modifier · Clic sur le distributeur : bille bonus · M : son';
    const line = document.createElement('div');
    line.append(this.coins, this.income, this.limit);
    const bonusLine = document.createElement('div');
    bonusLine.className = 'hud-bonus-line';
    this.bonus.className = 'hud-bonus';
    const rule = document.createElement('span');
    rule.textContent = BONUS_RULE.replace('{max}', String(BONUS_BALLS_MAX));
    bonusLine.append(this.bonus, rule);
    this.fps.className = 'hud-fps';
    this.fps.addEventListener('click', () => {
      onAction({ type: 'cycleFrameLimit' });
      this.dirty = true;
    });
    this.top.append(line, bonusLine, this.hint, this.fps);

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

  /** Compteur « Billes bonus : n/max » : le DOM n'est touché que si le texte ou le clignotement change. */
  private updateBonus(n: number, now: number): void {
    const text = BONUS_COUNTER.replace('{n}', String(n)).replace('{max}', String(BONUS_BALLS_MAX));
    if (text !== this.bonusText) {
      this.bonusText = text;
      this.bonus.textContent = text;
    }
    const on = now < this.flashUntil;
    if (on !== this.bonus.classList.contains('flash')) this.bonus.classList.toggle('flash', on);
  }

  /** Espace refusé (limite atteinte) : le compteur clignote brièvement. */
  flashBonus(now: number): void {
    this.flashUntil = now + BONUS_FLASH_MS;
  }

  /** À appeler à chaque image ; réécrit le DOM HUD_REFRESH_PER_SECOND fois par seconde au plus. */
  update(state: GameState, now: number, bonusInPlay = 0): void {
    this.updateBonus(bonusInPlay, now);
    if (!this.dirty && now - this.lastRefresh < 1000 / HUD_REFRESH_PER_SECOND) return;
    this.dirty = false;
    this.lastRefresh = now;
    const k = this.kinematics;

    this.coins.textContent = `Pièces : ${formatNum(state.coins)}`;
    this.income.textContent = `${formatNum(incomePerSecond(state, k))}/s`;
    this.limit.textContent = limitText(throughput(state, k).limit);
    this.hint.hidden = this.editing();
    this.fps.textContent = `Images : ${frameLimitText(this.frameLimit())} (F)`;

    const gridFloor = this.gridFloor();
    this.gridHover = this.gridWrap?.matches(':hover') ?? false;
    for (const [item, row] of this.rows) {
      const pv = previewPurchase(state, purchaseOf(item, gridFloor), k);
      const maxed = pv.result === 'maxed' || pv.result === 'noFloor';
      row.button.setAttribute('aria-disabled', pv.result !== 'ok' ? 'true' : 'false');
      row.button.classList.toggle('maxed', maxed);
      setText(
        row.name,
        item === 'grid' ? GRID_LABEL.replace('{n}', String(gridFloor + 1)) : LABELS[item],
      );
      setText(row.phrase, SHOP_HINTS[item].replace('{n}', String(gridFloor + 1)));
      setText(row.cost, maxed ? '—' : formatCost(pv.cost));
      setText(
        row.detail,
        maxed ? `Étage ${gridFloor + 1} : taille maximale` : detailText(item, state, gridFloor),
      );
      if (maxed) {
        setText(row.effect, '');
        continue;
      }
      const { text, drop } = deltaText(pv);
      const reason = drop ? DROP_REASON[item] : undefined;
      const unchanged = pv.incomeAfter.eq(pv.incomeBefore);
      setText(
        row.effect,
        reason !== undefined
          ? `${text} ${reason}`
          : unchanged
            ? `${text} (${pv.limitAfter === 'capacity' ? 'anneau saturé : surplus sans bonus' : `limite : ${LIMITS[pv.limitAfter]}`})`
            : text,
      );
      row.effect.classList.toggle('drop', drop);
    }
  }
}
