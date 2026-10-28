// Étiquettes DOM posées sur la tour (étape 17) : revenu de chaque étage, base au collecteur, badge
// « Ascenseur saturé ». Texte réécrit à HUD_REFRESH_PER_SECOND ; position recalculée à chaque image
// (la caméra tourne). Les valeurs viennent de core/economy.ts.
import { HUD_REFRESH_PER_SECOND } from '../data/graphics.ts';
import { incomeByFloor, throughput } from '../core/economy.ts';
import type { Kinematics } from '../core/motion.ts';
import { formatNum } from '../core/numbers.ts';
import type { GameState } from '../core/state.ts';

/** Projette un point monde en pixels écran ; null s'il est derrière la caméra. */
export type Projector = (x: number, y: number, z: number, out: { x: number; y: number }) => boolean;

/** Points d'ancrage monde, fournis par la tour courante. */
export interface LabelAnchors {
  /** Un point par étage (côté ouest de la dalle). */
  floors: readonly { x: number; y: number; z: number }[];
  collector: { x: number; y: number; z: number };
  /** Sommet de la colonne d'ascenseur. */
  liftTop: { x: number; y: number; z: number };
}

/** Marge (px) entre un badge et la bande réservée au panneau. */
const LABEL_MARGIN = 12;

// U+2212 (signe moins)
const MINUS = '−';

function makeLabel(className: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = className;
  el.hidden = true;
  document.body.appendChild(el);
  return el;
}

export class FloorLabels {
  private readonly floorEls: HTMLDivElement[] = [];
  private readonly baseEl = makeLabel('tower-label tower-base');
  private readonly liftEl = makeLabel('tower-label tower-lift-full');
  private readonly point = { x: 0, y: 0 };
  private lastRefresh = -Infinity;
  private liftFull = false;
  /** Largeur du badge d'ascenseur, mesurée une fois. */
  private liftWidth = 0;
  /** Dernière position écrite par étiquette. */
  private readonly placed = new WeakMap<HTMLElement, { x: number; y: number }>();

  constructor(
    private readonly kinematics: Kinematics,
    private readonly project: Projector,
    /** true = vue d'édition : étiquettes masquées. */
    private readonly editing: () => boolean,
    /** Largeur (px) réservée à droite pour le panneau d'achats : le badge n'y entre pas. */
    private readonly rightReserve: number,
  ) {
    this.liftEl.textContent = 'Ascenseur saturé';
  }

  /** Vrai quand l'ascenseur limite le débit (règle de core/economy.ts). */
  get liftSaturated(): boolean {
    return this.liftFull;
  }

  update(state: GameState, anchors: LabelAnchors, now: number): void {
    if (now - this.lastRefresh >= 1000 / HUD_REFRESH_PER_SECOND) {
      this.lastRefresh = now;
      const incomes = incomeByFloor(state, this.kinematics);
      while (this.floorEls.length < state.floors.length) {
        this.floorEls.push(makeLabel('tower-label tower-income'));
      }
      for (let i = 0; i < this.floorEls.length; i++) {
        const el = this.floorEls[i];
        const gain = incomes.floors[i];
        if (el === undefined || gain === undefined) continue;
        const sign = gain.lt(0) ? MINUS : '+';
        el.textContent = `${sign}${formatNum(gain.abs())}/s`;
        el.classList.toggle('zero', gain.eq(0));
      }
      this.baseEl.textContent = `Base ${formatNum(incomes.base)}/s`;
      this.liftFull = throughput(state, this.kinematics).limit === 'lift';
    }
    const show = !this.editing();
    for (let i = 0; i < this.floorEls.length; i++) {
      const el = this.floorEls[i];
      const anchor = anchors.floors[i];
      if (el === undefined) continue;
      this.place(el, show && i < state.floors.length && anchor !== undefined, anchor);
    }
    this.place(this.baseEl, show && state.floors.length > 0, anchors.collector);
    this.place(this.liftEl, show && this.liftFull, anchors.liftTop, this.rightReserve);
  }

  /** `reserve` : bande de droite interdite (le bord droit de l'étiquette reste à gauche, avec marge). */
  private place(
    el: HTMLDivElement,
    visible: boolean,
    at?: { x: number; y: number; z: number },
    reserve = 0,
  ): void {
    if (!visible || at === undefined || !this.project(at.x, at.y, at.z, this.point)) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    if (el.hidden) el.hidden = false;
    let x = this.point.x;
    if (reserve > 0) {
      // Largeur mesurée une fois (le texte du badge ne change pas) : pas de lecture de mise en page par image.
      if (this.liftWidth === 0) this.liftWidth = el.offsetWidth;
      x = Math.min(x, window.innerWidth - reserve - this.liftWidth / 2 - LABEL_MARGIN);
    }
    // Style réécrit seulement si la position (en px entiers) a changé.
    const px = Math.round(x);
    const py = Math.round(this.point.y);
    if (this.placed.get(el)?.x === px && this.placed.get(el)?.y === py) return;
    this.placed.set(el, { x: px, y: py });
    el.style.transform = `translate(${px}px, ${py}px)`;
  }
}
