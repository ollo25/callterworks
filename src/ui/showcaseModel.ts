// Ce que dit l'interface de la vitrine (V1), du collectionneur (C4), des maudites (A4), des copeaux et de la commande suivante
// (C3a) : des phrases calculées pour l'état de la partie, sans DOM (testables). Règle d'or 8 : chaque état est écrit en mots.
import {
  collectorGain,
  copeauxFromCoins,
  fullCases,
  SUPERBE_NOTE,
  VITRINE_CASES,
  vitrineCopeaux,
} from '../core/collection.ts';
import { vitrineCaseAt } from '../core/bench.ts';
import { isGrande, malusRemaining, type Game, type Slot, type StoreRefusal } from '../core/game.ts';
import { formatNum } from '../core/numbers.ts';
import { CURSE, VITRINE } from '../data/balance.ts';
import { frDecimal, TEXTS } from '../data/texts.ts';

/** Le mot « copeau » accordé au nombre (0 et 1 : singulier). */
export function copeauWord(n: number): string {
  return n <= 1 ? TEXTS.copeauxOne : TEXTS.copeauxWord;
}

export interface CaseLabel {
  readonly layer: number;
  readonly full: boolean;
  /** « Couche 3 · Superbe » (vide) ou « ✓ Couche 3 » (pleine : court, pour ne pas cacher la miniature ; les copeaux sont dans le titre). */
  readonly text: string;
}

export interface VitrineModel {
  readonly cases: readonly CaseLabel[];
  /** « Vitrine 2/5 », ou « Vitrine 5/5 · +3 copeaux » quand elle est pleine. */
  readonly summary: string;
  /** « +2 copeaux au recul » (les copeaux de la vitrine seuls). */
  readonly copeaux: string;
  readonly full: boolean;
}

export function vitrineModel(game: Game): VitrineModel {
  const total = VITRINE_CASES;
  const count = fullCases(game.vitrine);
  const full = count === total;
  const cases = Array.from({ length: total }, (_, k): CaseLabel => {
    const layer = k + 1;
    const isFull = game.vitrine[k] === true;
    return {
      layer,
      full: isFull,
      text: isFull
        ? `✓ ${TEXTS.layer} ${layer}`
        : `${TEXTS.layer} ${layer} · ${TEXTS.vitrineEmpty}`,
    };
  });
  const b = vitrineCopeaux(game.vitrine);
  return {
    cases,
    summary: full
      ? `${TEXTS.vitrineTitle} ${count}/${total} · +${VITRINE.fullBonus} ${TEXTS.copeauxWord}`
      : `${TEXTS.vitrineTitle} ${count}/${total}`,
    copeaux: `+${b} ${copeauWord(b)} ${TEXTS.copeauxAtRecul}`,
    full,
  };
}

/**
 * Le bouton « [E] Ranger » est visible si la poupée visée peut être rangée (fiche etape-09 §1.1) : aucun refus, ou un refus qui
 * passe tout seul (lecture en cours, secousse en cours). Les autres refus se disent quand on appuie sur E.
 */
export function storeButtonShown(reason: StoreRefusal | null): boolean {
  return reason === null || reason === 'tooSoon' || reason === 'busy';
}

/** Le refus d'un rangement en mots (« Seulement une Superbe », « Case 2 déjà pleine »), ou '' s'il n'y a rien à dire. */
export function storeRefusalText(reason: StoreRefusal, layer?: number): string {
  if (reason === 'caseFull' && layer !== undefined) return `Case ${layer} déjà pleine`;
  return TEXTS.vitrineRefusals[reason];
}

/**
 * La ligne ajoutée sur une Superbe visée dont la case est libre : « ▣ Vitrine : case 3 libre · +1 copeau au recul (définitif) »,
 * et « (la peinture ne compte pas) » si elle est peinte. null pour toute autre poupée, ou sans V1.
 */
export function storeAimLine(
  game: Game,
  slot: Slot,
  painted: boolean,
  hasVitrine: boolean,
): string | null {
  if (!hasVitrine || isGrande(slot) || slot.doll.note !== SUPERBE_NOTE) return null;
  const layer = slot.doll.layer;
  if (game.vitrine[layer - 1] === true) return null;
  const base = `${TEXTS.vitrineAim} ${layer} ${TEXTS.vitrineAimFree}`;
  return painted ? `${base} ${TEXTS.vitrinePaintNote}` : base;
}

export interface CollectorModel {
  /** « Le collectionneur veut ta Superbe de couche 3 ». */
  readonly title: string;
  /** « 512 » : ce qu'il paie. */
  readonly gain: string;
  /** « repart dans 8 poupées ». */
  readonly leaves: string;
  /** Vrai si la case demandée est pleine (la touche D et le bouton marchent). */
  readonly canCede: boolean;
  readonly layer: number;
}

export function collectorModel(game: Game, owned: boolean): CollectorModel | null {
  const offer = game.collector.offer;
  if (!owned || offer === null) return null;
  const n = offer.remaining;
  return {
    title: `${TEXTS.collectorWants} ${offer.layer}`,
    gain: formatNum(collectorGain(offer.layer)),
    leaves: `${TEXTS.collectorLeaves} ${n} ${n === 1 ? TEXTS.peekDollsOne : TEXTS.peekDollsMany}`,
    canCede: game.vitrine[offer.layer - 1] === true,
    layer: offer.layer,
  };
}

/** Message après une cession : « Cédée : +512 · case 3 vide ». */
export function cededText(gain: string, layer: number): string {
  return `${TEXTS.collectorCeded} +${gain} · ${TEXTS.collectorCase} ${layer} ${TEXTS.collectorCaseEmpty}`;
}

export interface MalusLine {
  readonly kind: 'loupe' | 'pinceau' | 'clients';
  /** « ☾ loupe aveugle : encore 6 poupées ». */
  readonly text: string;
  /** « ☾ aveugle : 6 » : la version courte, écrite sur le bouton de l'outil touché. */
  readonly short: string;
}

/** Les malus de maudites en cours, dans l'ordre de `CURSE.malusOrder` (nom et poupées restantes). */
export function malusLines(game: Game): MalusLine[] {
  const out: MalusLine[] = [];
  for (const kind of CURSE.malusOrder) {
    const n = malusRemaining(game, kind);
    if (n <= 0) continue;
    out.push({
      kind,
      text: `${TEXTS.curseMark} ${TEXTS.curseMalus[kind]} : ${TEXTS.curseActive} ${n} ${n === 1 ? TEXTS.peekDollsOne : TEXTS.peekDollsMany}`,
      short: `${TEXTS.curseMark} ${TEXTS.curseShort[kind]} : ${n}`,
    });
  }
  return out;
}

export interface CurseLabel {
  /** Mot court posé au-dessus de la poupée : « maudite » (fermée) ou « × 4 » (sortie d'une chaîne maudite). */
  readonly tag: string;
  /** Bandeau de l'étiquette de la poupée. */
  readonly banner: string;
}

/**
 * Ce qu'écrit l'interface sur une poupée maudite : la maudite fermée dit son malus avant qu'on l'ouvre (« ☾ maudite · dedans :
 * prix × 4 · l'ouvrir : pinceau sec (8 poupées) · vendue fermée : prix × 0,5 »), une poupée de sa chaîne « ☾ × 4 ».
 */
export function curseLabel(slot: Slot): CurseLabel | null {
  const curse = slot.curse;
  if (curse === undefined) return null;
  if (!curse.outer) {
    const times = `${TEXTS.curseChain} ${frDecimal(CURSE.priceFactor)}`;
    return {
      tag: times,
      banner: `${TEXTS.curseMark} ${TEXTS.curseChainBanner} ${frDecimal(CURSE.priceFactor)}`,
    };
  }
  return {
    tag: `${TEXTS.curseMark} ${TEXTS.curseWord}`,
    banner:
      `${TEXTS.curseMark} ${TEXTS.curseWord} · ${TEXTS.curseInside} ${frDecimal(CURSE.priceFactor)}` +
      ` · ${TEXTS.curseOpen} ${TEXTS.curseMalus[curse.malus]} (${CURSE.malusDolls} ${TEXTS.curseDolls})` +
      ` · ${TEXTS.curseSold} ${frDecimal(CURSE.sellFactor)}`,
  };
}

/**
 * La carte « P★ » : « Au recul : 8 copeaux (4 pièces gagnées · 4 vitrine) » puis la phrase sur ce que les copeaux achèteront.
 * Aucun bouton : les copeaux sont seulement comptés.
 */
export function copeauxLines(game: Game): string[] {
  const a = copeauxFromCoins(game.earnedThisWorld);
  const b = vitrineCopeaux(game.vitrine);
  const n = a + b;
  return [
    `${TEXTS.copeauxLine} ${n} ${copeauWord(n)} (${a} ${TEXTS.copeauxFromCoins} · ${b} ${TEXTS.copeauxFromVitrine})`,
    TEXTS.copeauxSoon,
  ];
}

/**
 * Pendant qu'on glisse une poupée au-dessus de la vitrine : la case sous le pointeur (le point du sol que vise le curseur) et ce
 * que dit son étiquette : « ▸ Ranger ici » si c'est la case de la poupée, « ▸ Ranger en case 3 » si elle ira dans la sienne, ou
 * la raison du refus. null hors de la vitrine.
 */
export function dropHint(
  game: Game,
): { readonly index: number; readonly ok: boolean; readonly text: string } | null {
  const grab = game.grab;
  if (grab === null) return null;
  const pointed = vitrineCaseAt({ x: grab.groundX, z: grab.groundZ });
  if (pointed < 0) return null;
  const placed = game.table.find((p) => p.id === grab.id);
  if (placed === undefined) return null;
  const layer = placed.slot.doll.layer;
  const reason: StoreRefusal | null = isGrande(placed.slot)
    ? 'grande'
    : placed.slot.doll.note !== SUPERBE_NOTE
      ? 'notSuperbe'
      : game.vitrine[layer - 1] === true
        ? 'caseFull'
        : null;
  const here = pointed === layer - 1 ? TEXTS.vitrineHere : `${TEXTS.vitrineHereElse} ${layer}`;
  return {
    index: pointed,
    ok: reason === null,
    text: reason === null ? here : storeRefusalText(reason, layer),
  };
}
