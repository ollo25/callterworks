// HUD (étape 10) : barre du haut (pièces, revenu/s, limite) et colonne d'achats à droite.
// Chaque bouton envoie une action ; l'état grisé vient de core/shop.ts (comparaison Decimal), jamais
// du texte affiché. Coûts : formatCost (arrondi au supérieur), argent : formatNum (tronqué).
import { HUD_REFRESH_PER_SECOND } from '../data/graphics.ts';
import { RING_CAPACITY_BALLS_PER_SECOND } from '../data/balance.ts';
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
  grid: 'Agrandir la grille',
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
  private lastRefresh = -Infinity;
  private dirty = true;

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
      'Cliquez sur un étage pour le modifier · Distributeur ou Espace : lâcher une bille · M : son';
    const line = document.createElement('div');
    line.append(this.coins, this.income, this.limit);
    this.fps.className = 'hud-fps';
    this.fps.addEventListener('click', () => {
      onAction({ type: 'cycleFrameLimit' });
      this.dirty = true;
    });
    this.top.append(line, this.hint, this.fps);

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
      const effect = document.createElement('div');
      effect.className = 'hud-effect';
      const detail = document.createElement('div');
      detail.className = 'hud-detail';
      button.append(head, effect, detail);
      button.addEventListener('click', () => {
        onAction({ type: 'buy', item });
        this.dirty = true;
      });
      this.rows.set(item, { button, cost, effect, detail });
      this.shop.appendChild(button);
    }
    document.body.append(this.top, this.shop);
  }

  /** À appeler à chaque image ; réécrit le DOM HUD_REFRESH_PER_SECOND fois par seconde au plus. */
  update(state: GameState, now: number): void {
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
    for (const [item, row] of this.rows) {
      const pv = previewPurchase(state, purchaseOf(item, gridFloor), k);
      const maxed = pv.result === 'maxed' || pv.result === 'noFloor';
      row.button.disabled = pv.result !== 'ok';
      row.button.classList.toggle('maxed', maxed);
      row.cost.textContent = maxed ? '—' : formatCost(pv.cost);
      row.detail.textContent = maxed
        ? `Étage ${gridFloor + 1} : taille maximale`
        : detailText(item, state, gridFloor);
      if (maxed) {
        row.effect.textContent = '';
        continue;
      }
      const { text, drop } = deltaText(pv);
      const reason = drop ? DROP_REASON[item] : undefined;
      const unchanged = pv.incomeAfter.eq(pv.incomeBefore);
      row.effect.textContent =
        reason !== undefined
          ? `${text} ${reason}`
          : unchanged
            ? `${text} (${pv.limitAfter === 'capacity' ? 'anneau saturé : surplus sans bonus' : `limite : ${LIMITS[pv.limitAfter]}`})`
            : text;
      row.effect.classList.toggle('drop', drop);
    }
  }
}
