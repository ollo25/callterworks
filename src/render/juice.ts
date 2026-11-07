// Sensation de l'ouverture (étape 3) : lit la partie, annonce les événements (pour le son), et fait vivre tout ce qui
// n'est pas la poupée elle-même : secousse de caméra, éclats, lueur du trésor, éclair, rebond du compteur.
// Ne modifie jamais l'état du jeu (seulement la caméra, pour la secousse). Réglages : data/feel.ts.
import { Vector3, type PerspectiveCamera, type Scene } from 'three';
import { dollHeight } from '../core/doll.ts';
import { openingTimeline, phaseTime, type Game } from '../core/game.ts';
import { num, type Num } from '../core/numbers.ts';
import { MAX_LAYER } from '../data/balance.ts';
import { BOARD, DOLL_CUT } from '../data/board.ts';
import {
  ACCESS_DEFAULTS,
  AMPLITUDES,
  CAMERA_FX,
  COUNTER_FX,
  EMPTY_FX,
  EMPTY_HEART_FX,
  FLASH_FX,
  PARTICLES,
  TRAP_FX,
  TREASURE_IMPACT,
  type ImpactPreset,
} from '../data/feel.ts';
import type { Palette } from '../data/palette.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { createFeelEvents, type FeelEvent } from './feelEvents.ts';
import { clamp01, impactFor } from './grade.ts';
import { createParticles, type BurstSpec } from './particles.ts';
import { createTreasureGlow } from './treasureGlow.ts';

/** Réglage d'accessibilité : 0 (aucun effet) à 1 (plein). */
export interface Intensity {
  /** Secousse de la caméra, poussée, affaissement et rebond du compteur. */
  shake: number;
  /** Éclair plein écran, lueurs et anneau du trésor, lueur du compteur. */
  flash: number;
}

/** Ce que l'interface lit à chaque image. L'objet est réutilisé : ne pas le garder. */
export interface JuiceFrame {
  /** Échelle du compteur (1 au repos). */
  counterScale: number;
  /** Lueur du compteur, de 0 à 1. */
  counterGlow: number;
  /** Pièces déjà arrivées pendant le vol, à ajouter à l'argent affiché (null = rien). */
  moneyExtra: Num | null;
  /** Éclair plein écran : couleur et opacité (0 = aucun). */
  flashColor: number;
  flashOpacity: number;
}

export interface Juice {
  /** À appeler une fois par image, après la caméra et avant le plateau. */
  update(game: Game, alpha: number): JuiceFrame;
  /** Abonne un écouteur aux événements de sensation (voir feelEvents.ts) ; renvoie la fonction de désabonnement. */
  subscribe(listener: (event: FeelEvent) => void): () => void;
  setIntensity(partial: Partial<Intensity>): void;
  getIntensity(): Intensity;
  dispose(): void;
}

interface Shock {
  start: number;
  shake: number;
  punch: number;
  sag: number;
}

interface Flash {
  start: number;
  color: number;
  strength: number;
}

const TOP = BOARD.pedestal.height;
const MAX_SHOCKS = 8;
const MAX_FLASHES = 4;
const SUBSTEP = 0.008;

export function createJuice(
  scene: Scene,
  camera: PerspectiveCamera,
  palette: Palette,
  initial: Partial<Intensity> = {},
): Juice {
  const events = createFeelEvents();
  const particles = createParticles(scene);
  const glow = createTreasureGlow(scene, camera, palette.rare);
  const listeners = new Set<(event: FeelEvent) => void>();
  const intensity: Intensity = { ...ACCESS_DEFAULTS, ...initial };

  const shocks: Shock[] = [];
  const flashes: Flash[] = [];
  let counterX = 0;
  let counterV = 0;
  let counterGlow = 0;
  let lastTime = 0;
  let extraKey = '';
  let extraValue: Num | null = null;

  const frame: JuiceFrame = {
    counterScale: 1,
    counterGlow: 0,
    moneyExtra: null,
    flashColor: palette.uiPanel,
    flashOpacity: 0,
  };

  const right = new Vector3();
  const up = new Vector3();
  const forward = new Vector3();
  const center = new Vector3();

  function addShock(time: number, shock: Omit<Shock, 'start'>): void {
    if (shock.shake <= 0 && shock.punch <= 0 && shock.sag <= 0) return;
    if (shocks.length >= MAX_SHOCKS) shocks.shift();
    shocks.push({ start: time, ...shock });
  }

  function addFlash(time: number, color: number, strength: number): void {
    if (strength <= 0) return;
    if (flashes.length >= MAX_FLASHES) flashes.shift();
    flashes.push({ start: time, color, strength });
  }

  function burstSpec(
    preset: ImpactPreset,
    colors: readonly number[],
    count = preset.particles,
  ): BurstSpec {
    return {
      count,
      colors,
      size: preset.particleSize,
      speedMin: PARTICLES.speedMin,
      speedMax: PARTICLES.speedMax,
      upward: PARTICLES.upward,
      gravity: PARTICLES.gravity,
      life: PARTICLES.life,
      shape: 'burst',
    };
  }

  /** Point d'où partent les éclats : la coupe de la poupée qui s'ouvre. */
  function cutY(layer: number): number {
    return TOP + dollHeight(layer) * DOLL_CUT;
  }

  function handle(event: FeelEvent, time: number): void {
    switch (event.type) {
      case 'impact': {
        const preset = impactFor(event.content);
        const kind = event.content.kind;
        addShock(time, { shake: preset.shake, punch: preset.punch, sag: 0 });
        const flashColor = kind === 'coins' ? palette.reward : palette.uiPanel;
        addFlash(time, flashColor, preset.flash);
        const colors =
          kind === 'treasure'
            ? [palette.rare, palette.reward, palette.uiPanel]
            : kind === 'coins'
              ? [palette.reward, palette.reward, palette.uiPanel]
              : [palette.doll, palette.pedestal];
        if (preset.particles > 0) {
          particles.burst(burstSpec(preset, colors), BOARD.pedestal.x, cutY(event.layer), 0, time);
        }
        break;
      }
      case 'reveal': {
        if (event.content.kind === 'treasure') {
          particles.burst(
            burstSpec(TREASURE_IMPACT, [palette.reward, palette.rare], PARTICLES.treasureReveal),
            BOARD.pedestal.x,
            cutY(event.layer),
            0,
            time,
          );
        } else if (event.content.kind === 'empty') {
          addShock(time, { shake: 0, punch: 0, sag: EMPTY_FX.cameraSag });
        }
        break;
      }
      case 'trap': {
        // Le piège jaillit : petit nuage de la couleur « danger » et léger affaissement de la caméra (sobre).
        const puff = TRAP_FX.puff;
        particles.burst(
          {
            count: puff.count,
            colors: [palette.danger, palette.uiPanel],
            size: puff.size,
            speedMin: puff.speed * EMPTY_FX.dust.speedMinShare,
            speedMax: puff.speed,
            upward: puff.rise,
            gravity: puff.gravity,
            life: puff.life,
            shape: 'puff',
          },
          BOARD.pedestal.x,
          cutY(event.layer),
          0,
          time,
        );
        addShock(time, { shake: 0, punch: 0, sag: EMPTY_FX.cameraSag });
        break;
      }
      case 'emptyLand': {
        // Au cœur (la dernière couche), même geste en plus marqué : nuage plus gros, caméra qui s'affaisse davantage.
        const heart = event.layer >= MAX_LAYER;
        const dust = EMPTY_FX.dust;
        particles.burst(
          {
            count: Math.round(dust.count * (heart ? EMPTY_HEART_FX.dustCount : 1)),
            colors: [palette.pedestal, palette.uiPanel],
            size: dust.size * (heart ? EMPTY_HEART_FX.dustSize : 1),
            speedMin: dust.speed * dust.speedMinShare,
            speedMax: dust.speed,
            upward: dust.rise,
            gravity: dust.gravity,
            life: dust.life * (heart ? EMPTY_HEART_FX.dustLife : 1),
            shape: 'puff',
          },
          BOARD.pedestal.x,
          cutY(event.layer),
          0,
          time,
        );
        addShock(time, {
          shake: 0,
          punch: 0,
          sag: EMPTY_FX.cameraSag * (heart ? EMPTY_HEART_FX.cameraSag : 1),
        });
        break;
      }
      case 'coinHit': {
        const kick = impactFor(event.content).counterKick;
        counterV += kick * COUNTER_FX.hitShare * intensity.shake;
        counterGlow = Math.max(
          counterGlow,
          event.last ? COUNTER_FX.lastHitGlow : COUNTER_FX.hitGlow,
        );
        break;
      }
      case 'coinsArrived': {
        counterV += impactFor(event.content).counterKick * COUNTER_FX.finale * intensity.shake;
        counterGlow = 1;
        break;
      }
      default:
        break;
    }
  }

  function integrateCounter(dt: number): void {
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      counterV += (-COUNTER_FX.stiffness * counterX - COUNTER_FX.damping * counterV) * h;
      counterX += counterV * h;
    }
    counterX = Math.min(COUNTER_FX.maxScale - 1, Math.max(COUNTER_FX.minOffset, counterX));
    counterGlow *= Math.exp(-COUNTER_FX.glowDecay * dt);
  }

  function applyCamera(time: number): void {
    while (shocks.length > 0 && time - shocks[0]!.start > CAMERA_FX.forgetAfter) shocks.shift();
    if (shocks.length === 0 || intensity.shake <= 0) return;
    let dx = 0;
    let dy = 0;
    let dz = 0;
    for (const shock of shocks) {
      const age = time - shock.start;
      if (age < 0) continue;
      const wave = Math.exp(-CAMERA_FX.shakeDecay * age);
      dx += shock.shake * wave * Math.sin(2 * Math.PI * CAMERA_FX.shakeHzX * age);
      dy +=
        shock.shake *
        wave *
        Math.sin(2 * Math.PI * CAMERA_FX.shakeHzY * age + CAMERA_FX.shakePhaseY);
      dz += shock.punch * Math.exp(-CAMERA_FX.punchDecay * age);
      dy -= shock.sag * Math.exp(-CAMERA_FX.sagDecay * age);
    }
    // L'amplitude est ramenée à la distance de référence : même secousse à l'écran à toutes les couches.
    center.set(BOARD.pedestal.x, TOP, 0);
    const scale =
      (camera.position.distanceTo(center) / CAMERA_FX.referenceDistance) * intensity.shake;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    camera.position
      .addScaledVector(right, dx * scale)
      .addScaledVector(up, dy * scale)
      .addScaledVector(forward, dz * scale);
  }

  function updateFlash(time: number): void {
    while (flashes.length > 0 && time - flashes[0]!.start > CAMERA_FX.forgetAfter) flashes.shift();
    let best = 0;
    for (const flash of flashes) {
      const value = flash.strength * Math.exp(-FLASH_FX.decay * Math.max(0, time - flash.start));
      if (value > best) {
        best = value;
        frame.flashColor = flash.color;
      }
    }
    frame.flashOpacity = clamp01(best * intensity.flash);
  }

  function moneyExtra(): Num | null {
    const { arrived, count, amount } = events.progress();
    if (amount === null || arrived <= 0 || count <= 0) return null;
    const key = `${arrived}/${count}/${amount.toString()}`;
    if (key !== extraKey) {
      extraKey = key;
      extraValue = arrived >= count ? amount : amount.mul(num(arrived)).div(num(count)).floor();
    }
    return extraValue;
  }

  function update(game: Game, alpha: number): JuiceFrame {
    const time = (game.tick + alpha) / TICKS_PER_SECOND;
    const dt = Math.min(AMPLITUDES.maxAnimStep, Math.max(0, time - lastTime));
    lastTime = time;

    for (const event of events.update(game, alpha)) {
      handle(event, time);
      for (const listener of listeners) listener(event);
    }

    // Lueur du trésor (et lueur discrète du cœur pendant le tremblement) : fonction du temps de phase.
    const phase = game.phase;
    if (phase.kind === 'opening') {
      const { layer, content } = phase.slot.doll;
      glow.update(
        layer,
        content,
        phaseTime(phase, alpha),
        openingTimeline(content.kind),
        time,
        intensity.flash,
      );
    } else {
      glow.hide();
    }

    integrateCounter(dt);
    applyCamera(time);
    updateFlash(time);
    particles.update(time);

    frame.counterScale = 1 + counterX;
    frame.counterGlow = clamp01(counterGlow * intensity.flash);
    frame.moneyExtra = moneyExtra();
    return frame;
  }

  return {
    update,
    subscribe(listener): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setIntensity(partial): void {
      if (partial.shake !== undefined) intensity.shake = clamp01(partial.shake);
      if (partial.flash !== undefined) intensity.flash = clamp01(partial.flash);
    },
    getIntensity: () => ({ ...intensity }),
    dispose(): void {
      particles.dispose();
      glow.dispose();
      listeners.clear();
    },
  };
}
