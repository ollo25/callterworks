// Poses animées d'une ouverture et calendrier des pièces : fonctions pures du temps de phase (en ticks).
// Le rendu et le détecteur d'événements lisent les mêmes fonctions, donc l'image et le son tombent au même instant.
// Réglages dans data/feel.ts.
import type { Content } from '../core/doll.ts';
import { ticksFor, type OpeningTimeline } from '../core/game.ts';
import { num, type Num } from '../core/numbers.ts';
import { MAX_LAYER } from '../data/balance.ts';
import { DOLL_CUT } from '../data/board.ts';
import {
  AMPLITUDES,
  ANTICIPATION,
  COIN_FLIGHT,
  DELIVERY_FX,
  DURATIONS,
  EMPTY_FX,
  EMPTY_HEART_FX,
  GRANDE_FEEL,
  PAINT_FX,
  PEEK_FX,
  PURCHASE_FX,
  SHELF_FX,
  TRAP_FX,
} from '../data/feel.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { clamp01, impactFor, lerp, stake } from './grade.ts';

const DEG = Math.PI / 180;

export function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u);
}

/** Ressort amorti qui part de 1 : exp(−d·s)·cos(2π·f·s), `s` en secondes. */
export function spring(seconds: number, decay: number, hz: number): number {
  return Math.exp(-decay * seconds) * Math.cos(2 * Math.PI * hz * seconds);
}

/**
 * Pause d'impact (ticks) pour ce contenu, bornée pour que la séparation garde au moins un tick. Dans la Grande, la pause est
 * la même pour tous les contenus (le joueur ne devine rien).
 */
export function hitstopTicks(content: Content, tl: OpeningTimeline, grande = false): number {
  const seconds = grande ? GRANDE_FEEL.impact.hitstop : impactFor(content).hitstop;
  return Math.max(0, Math.min(tl.split - 1, ticksFor(seconds)));
}

/** Pose de la poupée qui s'ouvre (multiplicateurs et décalages relatifs à la pose de repos). */
export interface OpeningPose {
  /** Roulis du corps (radians). */
  roll: number;
  /** Échelle du corps (1 = repos) : tassement puis étirement. */
  scaleX: number;
  scaleY: number;
  /** Moitié haute : montée (en hauteurs de poupée), bascule avant/arrière et roulis (radians). */
  lidRise: number;
  lidTilt: number;
  lidRoll: number;
  /** Échelle verticale de la moitié basse (affaissement du vide). */
  lowerScaleY: number;
}

/**
 * Pose à `t` ticks du début de l'ouverture. L'anticipation (tremblement qui grossit, tassement) dépend de la couche
 * seulement ; l'impact est le tick `tl.shake` ; la séparation attend la pause d'impact ; le vide retombe de travers.
 * `grande` : dans la Grande, tout est plus lent, plus ample et plus lourd (GRANDE_FEEL.anticipation), sans changer les durées.
 */
export function openingPose(
  content: Content,
  layer: number,
  t: number,
  tl: OpeningTimeline,
  grande = false,
): OpeningPose {
  const gravity = stake(layer);
  const shakeU = clamp01(t / tl.shake);
  const heavy = GRANDE_FEEL.anticipation;

  // Anticipation : roulis qui grossit, tassement (progressif), puis étirement amorti au relâchement.
  const rollAmp = AMPLITUDES.shakeRollDegrees * DEG * gravity * (grande ? heavy.rollMult : 1);
  const rollStart = grande ? heavy.rollStart : ANTICIPATION.rollStart;
  const growth = rollStart + (1 - rollStart) * shakeU;
  const oscillations = grande ? heavy.oscillations : AMPLITUDES.shakeOscillations;
  const roll = t < tl.shake ? Math.sin(shakeU * Math.PI * 2 * oscillations) * rollAmp * growth : 0;
  let scaleY: number;
  let scaleX: number;
  if (t < tl.shake) {
    const squash =
      ANTICIPATION.squash * (grande ? heavy.squashMult : 1) * gravity * shakeU * shakeU;
    scaleY = 1 - squash;
    scaleX = 1 + squash * ANTICIPATION.squashWidth;
  } else {
    const seconds = (t - tl.shake) / TICKS_PER_SECOND;
    const stretch =
      ANTICIPATION.releaseStretch *
      (grande ? heavy.releaseStretchMult : 1) *
      gravity *
      spring(
        seconds,
        ANTICIPATION.releaseDecay * (grande ? heavy.releaseDecayMult : 1),
        ANTICIPATION.releaseHz,
      );
    scaleY = 1 + stretch;
    scaleX = 1 - stretch * ANTICIPATION.squashWidth;
  }

  // Séparation (après la pause d'impact) : la moitié haute monte et bascule.
  const hold = hitstopTicks(content, tl, grande);
  const splitU = easeOut(clamp01((t - tl.shake - hold) / Math.max(1, tl.split - hold)));
  const riseMax =
    content.kind === 'empty' ? AMPLITUDES.splitRise * EMPTY_FX.riseShare : AMPLITUDES.splitRise;
  let lidRise = splitU * riseMax;
  let lidTilt = -splitU * AMPLITUDES.splitTiltDegrees * DEG;
  let lidRoll = 0;
  let lowerScaleY = 1;

  // Vide : après la séparation, la moitié haute retombe de travers puis oscille ; la moitié basse s'affaisse.
  if (content.kind === 'empty') {
    const sinceReveal = (t - tl.shake - tl.split) / TICKS_PER_SECOND;
    if (sinceReveal > 0) {
      const back = clamp01(sinceReveal / EMPTY_FX.dropSeconds);
      lidRise *= 1 - back * back;
      lidTilt *= 1 - back * back;
      const landed = sinceReveal - EMPTY_FX.dropSeconds;
      // Au cœur, la même chute en plus marquée (oscillation et affaissement plus grands).
      const heart = layer >= MAX_LAYER;
      const wobble = EMPTY_FX.wobbleDegrees * (heart ? EMPTY_HEART_FX.wobble : 1);
      const sag = EMPTY_FX.sag * (heart ? EMPTY_HEART_FX.sag : 1);
      if (landed > 0) {
        lidRoll =
          wobble *
          DEG *
          Math.exp(-EMPTY_FX.wobbleDecay * landed) *
          Math.sin(2 * Math.PI * EMPTY_FX.wobbleHz * landed);
        lowerScaleY = 1 - sag * spring(landed, EMPTY_FX.sagDecay, EMPTY_FX.sagHz);
      }
    }
  }
  return { roll, scaleX, scaleY, lidRise, lidTilt, lidRoll, lowerScaleY };
}

/**
 * Calendrier du disque `i` (sur `count`) du piège, en ticks depuis le début de la révélation : il part du compteur à
 * `depart` et arrive sur la poupée à `arrive` ; le dernier arrive à la fin de l'ouverture (révélation + queue).
 */
export function trapDiscTimes(
  i: number,
  count: number,
  tl: OpeningTimeline,
): { depart: number; arrive: number } {
  const total = tl.reveal + tl.tail;
  const spread = total * TRAP_FX.staggerShare;
  const depart = count > 1 ? (spread * i) / (count - 1) : 0;
  return { depart, arrive: depart + (total - spread) };
}

/** Calendrier d'une pièce, en ticks depuis le début de la révélation. */
export interface CoinTimes {
  /** Vague (0 pour les pièces, 0 ou 1 pour le trésor). */
  wave: number;
  /** Début du jaillissement et début du vol vers le compteur. */
  burstStart: number;
  flightStart: number;
  /** Arrivée au compteur. */
  arrive: number;
}

export function waveCount(content: Content): number {
  return content.kind === 'treasure' ? AMPLITUDES.treasureWaves : 1;
}

/**
 * Calendrier de la pièce `i` sur `count`. Dans chaque vague les départs sont étalés (les pièces arrivent une à une) ;
 * la dernière pièce de la dernière vague arrive exactement à la fin de la queue (`reveal + tail`).
 */
export function coinTimes(
  content: Content,
  i: number,
  count: number,
  tl: OpeningTimeline,
): CoinTimes {
  const waves = waveCount(content);
  const gap = waves > 1 ? ticksFor(DURATIONS.treasureWaveGap) : 0;
  const perWave = Math.ceil(count / waves);
  const wave = Math.min(waves - 1, Math.floor(i / perWave));
  const inWave = i - wave * perWave;
  const waveSize = Math.min(perWave, count - wave * perWave);
  const flightSpan = tl.tail - (waves - 1) * gap;
  const spread = flightSpan * COIN_FLIGHT.staggerShare;
  const offset = waveSize > 1 ? (spread * inWave) / (waveSize - 1) : 0;
  const burstStart = wave * gap;
  const flightStart = burstStart + tl.reveal + offset;
  return { wave, burstStart, flightStart, arrive: flightStart + (flightSpan - spread) };
}

// ---------------------------------------------------------------------------------------------------------------
// Étape 4 : fonctions pures de la sensation des nouveautés (piège, loupe, commande livrée, peinture, achat).
// ---------------------------------------------------------------------------------------------------------------

/** « Boing » du ressort du piège à `since` ticks de la révélation : `grow` (0..1) sort, `wobble` oscille ensuite. */
export function trapBoing(since: number, tl: OpeningTimeline): { grow: number; wobble: number } {
  const riseTicks = Math.max(1, tl.reveal * TRAP_FX.riseShare);
  const grow = easeOut(clamp01(since / riseTicks));
  if (since < riseTicks) return { grow, wobble: 0 };
  const seconds = (since - riseTicks) / TICKS_PER_SECOND;
  const wobble =
    TRAP_FX.boingOvershoot *
    Math.exp(-TRAP_FX.boingDecay * seconds) *
    Math.sin(2 * Math.PI * TRAP_FX.boingHz * seconds);
  return { grow, wobble };
}

/**
 * Part de l'amende encore affichée au compteur : le core retire tout à la révélation, mais chaque disque qui quitte
 * le compteur « emporte » sa part. À l'arrivée du dernier disque il ne reste rien (jamais de reste d'arrondi).
 */
export function heldBackLoss(loss: Num, departed: number, count: number): Num {
  if (count <= 0 || departed >= count || !loss.gt(0)) return num(0);
  return loss
    .mul(num(count - departed))
    .div(num(count))
    .floor();
}

/** Prix d'un achat encore affiché au compteur, `age` secondes après l'achat : le compteur roule jusqu'au vrai montant. */
export function rollingPrice(price: Num, age: number): Num {
  const left = 1 - clamp01(age / PURCHASE_FX.rollSeconds);
  if (left <= 0) return num(0);
  const step = Math.ceil(left * PURCHASE_FX.rollSteps) / PURCHASE_FX.rollSteps;
  return price.mul(num(step)).floor();
}

/** Rayon de la silhouette de la poupée (hauteur normalisée 0..1, profil par défaut), par interpolation. */
export function profileRadius(profile: readonly (readonly [number, number])[], y: number): number {
  const target = clamp01(y);
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1]!;
    const [r1, y1] = profile[i]!;
    if (target <= y1) return y1 === y0 ? r1 : r0 + ((r1 - r0) * (target - y0)) / (y1 - y0);
  }
  return profile.at(-1)![0];
}

/** Opacité de la moitié haute d'une poupée regardée : de 1 (opaque) à `PEEK_FX.ghostOpacity`. */
export function peekOpacity(age: number): number {
  return lerp(1, PEEK_FX.ghostOpacity, clamp01(age / PEEK_FX.ghostSeconds));
}

/** Lentille de la loupe `age` secondes après l'appui : échelle (avec dépassement), balayage latéral, opacité. */
export function lensPose(age: number): {
  visible: boolean;
  scale: number;
  sweep: number;
  opacity: number;
} {
  if (age < 0 || age >= PEEK_FX.lensSeconds)
    return { visible: false, scale: 0, sweep: 0, opacity: 0 };
  const u = clamp01(age / PEEK_FX.lensIn);
  // Arrivée : de 0 au dépassement, puis retour à 1 (même ressort amorti que le reste).
  const scale =
    u < 1
      ? easeOut(u) * PEEK_FX.lensOvershoot
      : 1 + (PEEK_FX.lensOvershoot - 1) * spring(age - PEEK_FX.lensIn, 14, 2.5);
  const out = clamp01((PEEK_FX.lensSeconds - age) / (PEEK_FX.lensSeconds * 0.35));
  return {
    visible: true,
    scale,
    sweep: Math.sin(2 * Math.PI * PEEK_FX.lensSweepHz * age) * PEEK_FX.lensSweep,
    opacity: PEEK_FX.lensOpacity * out,
  };
}

/** Pose de la poupée livrée à une commande, `p` = avancement de la vente (0..1) : trajet, arc, rotation, échelle. */
export function deliveryPose(p: number): {
  travel: number;
  arc: number;
  spin: number;
  scale: number;
} {
  const u = clamp01(p);
  const travel = u ** DELIVERY_FX.flightPower;
  return {
    travel,
    arc: 4 * u * (1 - u),
    spin: travel * DELIVERY_FX.spinTurns * Math.PI * 2,
    scale: lerp(1, DELIVERY_FX.endScale, travel),
  };
}

/** Graduation d'une commande livrée : 0 (multiplicateur 1) à 1 (`DELIVERY_FX.multMax`). */
export function deliveryGrade(mult: number): number {
  return clamp01((mult - 1) / Math.max(1e-9, DELIVERY_FX.multMax - 1));
}

/** Pinceau d'or `age` secondes après la peinture : moitiés déjà dorées, position de l'anneau (0 haut → 1 bas), brillance. */
export function paintLook(age: number): {
  sweeping: boolean;
  upper: boolean;
  lower: boolean;
  ring: number;
  glint: number;
} {
  const u = clamp01(age / PAINT_FX.sweepSeconds);
  const ring = u * PAINT_FX.sweepSpan;
  // La coupe est à la hauteur DOLL_CUT (depuis le pied) : l'anneau la passe quand il est descendu sous cette hauteur.
  const lower = u >= 1 || 1 - ring <= DOLL_CUT;
  const glint =
    age < 0
      ? 0
      : PAINT_FX.glintStrength *
        clamp01(1 - (age - PAINT_FX.sweepSeconds * 0.5) / PAINT_FX.glintSeconds);
  return { sweeping: age >= 0 && u < 1, upper: u >= PAINT_FX.upperAt, lower, ring, glint };
}

// ---------------------------------------------------------------------------------------------------------------
// Étape 9, corrections du critique : fonctions pures du rangement en vitrine et de la cession au collectionneur. Le rendu
// et le détecteur d'événements lisent les mêmes, donc l'image, le son et le nombre qui jaillit tombent au même instant.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Pose de la poupée rangée, `age` secondes après le rangement : `flight` (0..1) avancement du glissé, `travel` sa version
 * freinée par la courbe (0 = d'où elle part, 1 = dans la case), `arc` la hauteur du saut (hauteurs de miniature), `squash`
 * l'écrasement à l'arrivée (part de la hauteur, positif = écrasé) et `ring` la pulsation de l'anneau de la case.
 */
export function shelvePose(age: number): {
  flight: number;
  travel: number;
  arc: number;
  squash: number;
  ring: number;
} {
  const fx = SHELF_FX;
  const flight = clamp01(age / fx.glideSeconds);
  const since = age - fx.glideSeconds;
  const settled = since > GRANDE_FEEL.settled / fx.landDecay;
  return {
    flight,
    travel: flight ** fx.easePower,
    arc: 4 * flight * (1 - flight) * fx.arc,
    squash: since > 0 && !settled ? fx.landSquash * spring(since, fx.landDecay, fx.landHz) : 0,
    ring:
      since > 0 && !settled ? fx.ringPulse * Math.exp(-fx.ringPulseDecay * since) : 0,
  };
}

/** Durée (s) pendant laquelle une poupée rangée bouge encore (glissé et ressort d'arrivée) ; au-delà, elle est posée. */
export function shelveSeconds(): number {
  return SHELF_FX.glideSeconds + GRANDE_FEEL.settled / SHELF_FX.landDecay;
}

/**
 * Miniature cédée, `age` secondes après la cession : elle se soulève et enfle (`lift` en hauteurs de miniature, `scale`), puis
 * rétrécit jusqu'à disparaître quand les pièces jaillissent ; `visible` faux ensuite.
 */
export function cedeLift(age: number): { visible: boolean; lift: number; scale: number } {
  const c = SHELF_FX.cede;
  if (age < 0 || age >= c.liftSeconds + c.vanishSeconds) return { visible: false, lift: 0, scale: 0 };
  const u = easeOut(clamp01(age / c.liftSeconds));
  const vanish = clamp01((age - c.liftSeconds) / c.vanishSeconds);
  return { visible: true, lift: u * c.lift, scale: lerp(1, c.liftScale, u) * (1 - vanish) };
}

/**
 * Calendrier de la pièce `i` sur `count` d'une cession, en secondes depuis la cession : jaillit à `burstStart`, part vers le
 * compteur à `flightStart` (départs étalés sur `staggerSeconds`), arrive à `arrive`.
 */
export function cedeCoinTimes(
  i: number,
  count: number,
): { burstStart: number; flightStart: number; arrive: number } {
  const c = SHELF_FX.cede;
  const burstStart = c.liftSeconds;
  const offset = count > 1 ? (c.staggerSeconds * i) / (count - 1) : 0;
  const flightStart = burstStart + c.burstSeconds + offset;
  return { burstStart, flightStart, arrive: flightStart + c.flightSeconds };
}

/** Durée totale (s) d'une cession : de la pression sur « Céder » à l'arrivée de la dernière pièce. */
export function cedeSeconds(): number {
  const c = SHELF_FX.cede;
  return c.liftSeconds + c.burstSeconds + c.staggerSeconds + c.flightSeconds;
}

// ---------------------------------------------------------------------------------------------------------------
// Étape 5 : fonctions pures de la sensation de la Grande (achat, arrivée sur le socle de jeu, trophée).
// ---------------------------------------------------------------------------------------------------------------

/** Courbe lente au départ, rapide au milieu, freinée à l'arrivée (cubique). */
export function easeInOut(u: number): number {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Saut de la Grande achetée sur son socle, `age` secondes après l'achat : hauteur en hauteurs de poupée (0 hors saut). */
export function buyHop(age: number): number {
  const u = age / GRANDE_FEEL.buy.hopSeconds;
  if (u <= 0 || u >= 1) return 0;
  return 4 * u * (1 - u) * GRANDE_FEEL.buy.hop;
}

/** Glissement de la Grande du socle de droite au socle de jeu, `p` = avancement de l'arrivée (0..1). */
export function grandeArrivePose(p: number): { travel: number; arc: number; roll: number } {
  const u = clamp01(p);
  return {
    travel: easeInOut(u),
    arc: 4 * u * (1 - u) * GRANDE_FEEL.arrive.arc,
    roll: Math.sin(u * Math.PI * 2) * GRANDE_FEEL.arrive.rollDegrees * DEG,
  };
}

/** Tassement de la Grande posée (part de la hauteur, négatif = étirement), `age` secondes après l'atterrissage. */
export function grandeLandSquash(age: number): number {
  const { landSquash, landDecay, landHz } = GRANDE_FEEL.arrive;
  if (age < 0 || age > GRANDE_FEEL.settled / landDecay) return 0;
  return landSquash * spring(age, landDecay, landHz);
}

/** Trophée, `age` secondes après la fin de la chaîne : avancement du vol (0..1), arc, échelle, ouverture et tassement. */
export function trophyPose(age: number): {
  flight: number;
  arc: number;
  scale: number;
  open: number;
  squash: number;
} {
  const t = GRANDE_FEEL.trophy;
  const flight = clamp01(age / t.seconds);
  const moved = easeOut(flight);
  return {
    flight,
    arc: 4 * flight * (1 - flight) * t.arc,
    scale: lerp(t.startScale, 1, moved),
    open: moved,
    squash:
      age > t.seconds && age - t.seconds < GRANDE_FEEL.settled / t.landDecay
        ? t.landSquash * spring(age - t.seconds, t.landDecay, t.landHz)
        : 0,
  };
}
