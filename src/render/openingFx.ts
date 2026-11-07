// Poses animées d'une ouverture et calendrier des pièces : fonctions pures du temps de phase (en ticks).
// Le rendu et le détecteur d'événements lisent les mêmes fonctions, donc l'image et le son tombent au même instant.
// Réglages dans data/feel.ts.
import type { Content } from '../core/doll.ts';
import { ticksFor, type OpeningTimeline } from '../core/game.ts';
import { MAX_LAYER } from '../data/balance.ts';
import {
  AMPLITUDES,
  ANTICIPATION,
  COIN_FLIGHT,
  DURATIONS,
  EMPTY_FX,
  EMPTY_HEART_FX,
  TRAP_FX,
} from '../data/feel.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { clamp01, impactFor, stake } from './grade.ts';

const DEG = Math.PI / 180;

export function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u);
}

/** Ressort amorti qui part de 1 : exp(−d·s)·cos(2π·f·s), `s` en secondes. */
export function spring(seconds: number, decay: number, hz: number): number {
  return Math.exp(-decay * seconds) * Math.cos(2 * Math.PI * hz * seconds);
}

/** Pause d'impact (ticks) pour ce contenu, bornée pour que la séparation garde au moins un tick. */
export function hitstopTicks(content: Content, tl: OpeningTimeline): number {
  return Math.max(0, Math.min(tl.split - 1, ticksFor(impactFor(content).hitstop)));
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
 */
export function openingPose(
  content: Content,
  layer: number,
  t: number,
  tl: OpeningTimeline,
): OpeningPose {
  const gravity = stake(layer);
  const shakeU = clamp01(t / tl.shake);

  // Anticipation : roulis qui grossit, tassement (progressif), puis étirement amorti au relâchement.
  const rollAmp = AMPLITUDES.shakeRollDegrees * DEG * gravity;
  const growth = ANTICIPATION.rollStart + (1 - ANTICIPATION.rollStart) * shakeU;
  const roll =
    t < tl.shake
      ? Math.sin(shakeU * Math.PI * 2 * AMPLITUDES.shakeOscillations) * rollAmp * growth
      : 0;
  let scaleY: number;
  let scaleX: number;
  if (t < tl.shake) {
    const squash = ANTICIPATION.squash * gravity * shakeU * shakeU;
    scaleY = 1 - squash;
    scaleX = 1 + squash * ANTICIPATION.squashWidth;
  } else {
    const seconds = (t - tl.shake) / TICKS_PER_SECOND;
    const stretch =
      ANTICIPATION.releaseStretch *
      gravity *
      spring(seconds, ANTICIPATION.releaseDecay, ANTICIPATION.releaseHz);
    scaleY = 1 + stretch;
    scaleX = 1 - stretch * ANTICIPATION.squashWidth;
  }

  // Séparation (après la pause d'impact) : la moitié haute monte et bascule.
  const hold = hitstopTicks(content, tl);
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
