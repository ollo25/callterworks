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
  DELIVERY_FX,
  DURATIONS,
  EMPTY_FX,
  EMPTY_HEART_FX,
  FLASH_FX,
  GRANDE_FEEL,
  PAINT_FX,
  PARTICLES,
  PEEK_FX,
  PURCHASE_FX,
  SHELF_FX,
  TRAP_FX,
  TREASURE_IMPACT,
  type ImpactPreset,
} from '../data/feel.ts';
import { GRANDE_VISUAL } from '../data/graphics.ts';
import type { Palette } from '../data/palette.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { VITRINE_CASES, VITRINE_LOOK } from '../data/workbench.ts';
import { createAnchors, worldAtNdc, type Anchors } from './anchors.ts';
import { createFeelEvents, type FeelEvent } from './feelEvents.ts';
import { cedeImpact, clamp01, grandeRevealPreset, impactFor, lerp } from './grade.ts';
import { vitrineDollHeight } from './workbench.ts';
import { deliveryGrade, heldBackLoss, rollingPrice } from './openingFx.ts';
import { createParticles, type BurstSpec } from './particles.ts';
import { createTreasureGlow } from './treasureGlow.ts';

/** Réglage d'accessibilité : 0 (aucun effet) à 1 (plein). */
export interface Intensity {
  /** Secousse de la caméra, poussée, affaissement et rebond du compteur. */
  shake: number;
  /** Éclair plein écran, lueurs et anneau du trésor, lueur du compteur. */
  flash: number;
}

/**
 * Un nombre à faire jaillir pour la vitrine (l'interface le pose à l'écran) : « +1 copeau » à l'arrivée d'une Superbe dans sa
 * case (`copeau`), « +N » de la cession (`cede`, `grade` 0..1 règle sa taille).
 */
export interface ShelfNote {
  readonly kind: 'copeau' | 'cede';
  readonly layer: number;
  /** Copeaux gagnés (copeau) ou rendus (cession, négatif). */
  readonly copeaux: number;
  readonly completed: boolean;
  readonly gain: Num | null;
  readonly grade: number;
}

/** Ce que l'interface lit à chaque image. L'objet est réutilisé : ne pas le garder. */
export interface JuiceFrame {
  /** Nombres de la vitrine à faire jaillir cette image (vidé à chaque image). */
  shelfNotes: ShelfNote[];
  /** Échelle du compteur (1 au repos). */
  counterScale: number;
  /** Lueur du compteur, de 0 à 1. */
  counterGlow: number;
  /** Lueur « danger » du compteur (un disque du piège le quitte), de 0 à 1 ; le texte reste lisible (mélange borné). */
  counterDanger: number;
  /** Nombre de tampons « Livré » déclenchés depuis le début (l'interface le compare), puis sa graduation et sa dorure. */
  orderStamp: number;
  stampGrade: number;
  stampGolden: boolean;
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
  anchors: Anchors = createAnchors(),
): Juice {
  const events = createFeelEvents();
  // La 2e main (« Deux mains ») : ses propres événements, ses propres pièces en vol.
  const events2 = createFeelEvents({ hand: 2 });
  const particles = createParticles(scene);
  const glow = createTreasureGlow(scene, camera, palette.rare);
  const listeners = new Set<(event: FeelEvent) => void>();
  const intensity: Intensity = { ...ACCESS_DEFAULTS, ...initial };

  const shocks: Shock[] = [];
  const flashes: Flash[] = [];
  let counterX = 0;
  let counterV = 0;
  let counterGlow = 0;
  let counterDanger = 0;
  let lastTime = 0;
  const extraKey = ['', ''];
  const extraValue: (Num | null)[] = [null, null];
  let stamps = 0;
  let stampGrade = 0;
  let stampGolden = false;
  /** Dernier achat : le compteur roule jusqu'au vrai montant (voir `rollingPrice`). */
  let purchase: { price: Num; at: number } | null = null;

  const frame: JuiceFrame = {
    shelfNotes: [],
    counterScale: 1,
    counterGlow: 0,
    counterDanger: 0,
    orderStamp: 0,
    stampGrade: 0,
    stampGolden: false,
    moneyExtra: null,
    flashColor: palette.uiPanel,
    flashOpacity: 0,
  };

  const right = new Vector3();
  const up = new Vector3();
  const forward = new Vector3();
  const center = new Vector3();
  const cardPoint = new Vector3();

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

  /** Point d'où partent les éclats : la coupe de la poupée qui s'ouvre (la Grande est plus haute). */
  function cutY(layer: number, grande = false): number {
    return TOP + dollHeight(layer) * (grande ? GRANDE_VISUAL.scale : 1) * DOLL_CUT;
  }

  /** Nuage de poussière (`puff`) ou gerbe d'étincelles or, depuis (x, y, z), à l'instant `at` (peut être futur). */
  function dustAt(
    dust: {
      count: number;
      size: number;
      speed: number;
      rise: number;
      gravity: number;
      life: number;
    },
    x: number,
    y: number,
    z: number,
    at: number,
  ): void {
    particles.burst(
      {
        count: dust.count,
        colors: [palette.pedestal, palette.uiPanel],
        size: dust.size,
        speedMin: dust.speed * EMPTY_FX.dust.speedMinShare,
        speedMax: dust.speed,
        upward: dust.rise,
        gravity: dust.gravity,
        life: dust.life,
        shape: 'puff',
      },
      x,
      y,
      z,
      at,
    );
  }

  function sparklesAt(
    sparkles: { count: number; size: number },
    x: number,
    y: number,
    z: number,
    at: number,
  ): void {
    particles.burst(
      {
        count: sparkles.count,
        colors: [palette.gold, palette.reward, palette.uiPanel],
        size: sparkles.size,
        speedMin: PARTICLES.speedMin,
        speedMax: PARTICLES.speedMax,
        upward: PARTICLES.upward,
        gravity: PARTICLES.gravity,
        life: PARTICLES.life,
        shape: 'burst',
      },
      x,
      y,
      z,
      at,
    );
  }

  function handle(event: FeelEvent, time: number): void {
    switch (event.type) {
      case 'impact': {
        // Dans la Grande, l'impact est le même pour tous les contenus (le joueur ne devine rien) : plus ample que celui des
        // pièces ordinaires, sous celui du trésor ; la graduation par la valeur vient à la révélation.
        const preset = event.grande ? GRANDE_FEEL.impact : impactFor(event.content);
        const kind = event.content.kind;
        addShock(time, { shake: preset.shake, punch: preset.punch, sag: 0 });
        const flashColor = kind === 'coins' && !event.grande ? palette.reward : palette.uiPanel;
        addFlash(time, flashColor, preset.flash);
        const colors = event.grande
          ? [palette.reward, palette.doll, palette.uiPanel]
          : kind === 'treasure'
            ? [palette.rare, palette.reward, palette.uiPanel]
            : kind === 'coins'
              ? [palette.reward, palette.reward, palette.uiPanel]
              : [palette.doll, palette.pedestal];
        if (preset.particles > 0) {
          particles.burst(
            burstSpec(preset, colors),
            BOARD.pedestal.x,
            cutY(event.layer, event.grande),
            0,
            time,
          );
        }
        break;
      }
      case 'openStart': {
        // Grondement de la Grande : de petites secousses de plus en plus fortes pendant l'anticipation.
        if (!event.grande) break;
        const { count, from, to } = GRANDE_FEEL.rumble;
        for (let i = 0; i < count; i++) {
          const u = count > 1 ? i / (count - 1) : 1;
          addShock(time + (DURATIONS.shake * i) / count, {
            shake: lerp(from, to, u),
            punch: 0,
            sag: 0,
          });
        }
        break;
      }
      case 'reveal': {
        if (
          event.grande &&
          (event.content.kind === 'coins' ||
            event.content.kind === 'doll' ||
            event.content.kind === 'treasure')
        ) {
          // Révélation dans la Grande : secousse, éclair et éclats gradués par la valeur (jamais au-dessus du trésor, sauf
          // le trésor de la Grande lui-même).
          const preset = grandeRevealPreset(event.content, event.k);
          addShock(time, { shake: preset.shake, punch: preset.punch, sag: 0 });
          addFlash(
            time,
            event.content.kind === 'coins' ? palette.reward : palette.uiPanel,
            preset.flash,
          );
          particles.burst(
            burstSpec(
              preset,
              event.content.kind === 'treasure'
                ? [palette.rare, palette.reward, palette.uiPanel]
                : [palette.reward, palette.reward, palette.uiPanel],
            ),
            BOARD.pedestal.x,
            cutY(event.layer, true),
            0,
            time,
          );
        }
        if (event.content.kind === 'treasure') {
          particles.burst(
            burstSpec(TREASURE_IMPACT, [palette.reward, palette.rare], PARTICLES.treasureReveal),
            BOARD.pedestal.x,
            cutY(event.layer, event.grande),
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
          cutY(event.layer, event.grande),
          0,
          time,
        );
        addShock(time, { shake: TRAP_FX.popShake, punch: 0, sag: EMPTY_FX.cameraSag });
        addFlash(time, palette.danger, TRAP_FX.popFlash);
        break;
      }
      case 'trapDisc': {
        // Chaque disque qui part emporte une part de l'amende : le compteur se creuse et rougit un instant.
        counterV -= TRAP_FX.counterDip * intensity.shake;
        counterDanger = Math.max(counterDanger, TRAP_FX.dangerGlow);
        break;
      }
      case 'peek': {
        // Regarder dedans : quelques étincelles sur la cavité, rien de plus (la lentille est dans le plateau).
        particles.burst(
          {
            count: PEEK_FX.sparkles.count,
            colors: [palette.gold, palette.uiPanel],
            size: PEEK_FX.sparkles.size,
            speedMin: PARTICLES.speedMin * 0.5,
            speedMax: PARTICLES.speedMax * 0.7,
            upward: PARTICLES.upward * 0.6,
            gravity: PARTICLES.gravity * 0.4,
            life: PARTICLES.life,
            shape: 'burst',
          },
          BOARD.pedestal.x,
          cutY(event.layer, event.grande),
          0,
          time,
        );
        break;
      }
      case 'paint': {
        // Coup de pinceau : gerbe d'or, éclair or discret, petite poussée de la caméra (le balayage est dans le plateau).
        particles.burst(
          {
            count: PAINT_FX.sparkles.count,
            colors: [palette.gold, palette.reward, palette.uiPanel],
            size: PAINT_FX.sparkles.size,
            speedMin: PARTICLES.speedMin,
            speedMax: PARTICLES.speedMax,
            upward: PARTICLES.upward,
            gravity: PARTICLES.gravity,
            life: PARTICLES.life,
            shape: 'burst',
          },
          BOARD.pedestal.x,
          TOP +
            dollHeight(Math.max(1, event.layer)) * (event.grande ? GRANDE_VISUAL.scale : 1) * 0.5,
          0,
          time,
        );
        addFlash(time, palette.gold, PAINT_FX.flash);
        addShock(time, { shake: 0, punch: PAINT_FX.punch, sag: 0 });
        break;
      }
      case 'purchase': {
        counterV -= PURCHASE_FX.counterDip * intensity.shake;
        purchase = { price: event.price, at: time };
        break;
      }
      case 'orderStamp': {
        // La poupée est arrivée sur la carte : éclats à la carte (plus nombreux et plus fermes selon le multiplicateur,
        // gerbe d'or pour une commande dorée), le montant arrive au compteur.
        const grade = deliveryGrade(event.mult);
        const card = worldAtNdc(camera, anchors.order[0], anchors.order[1], cardPoint);
        particles.burst(
          {
            count: Math.round(
              lerp(DELIVERY_FX.particlesMin, DELIVERY_FX.particlesMax, grade) +
                (event.golden ? DELIVERY_FX.goldenExtra : 0),
            ),
            colors: event.golden
              ? [palette.gold, palette.reward, palette.uiPanel]
              : [palette.reward, palette.uiPanel],
            size: DELIVERY_FX.particleSize,
            speedMin: PARTICLES.speedMin,
            speedMax: PARTICLES.speedMax,
            upward: PARTICLES.upward,
            gravity: PARTICLES.gravity,
            life: PARTICLES.life,
            shape: 'burst',
          },
          card.x,
          card.y,
          0,
          time,
        );
        addShock(time, {
          shake: lerp(DELIVERY_FX.shakeMin, DELIVERY_FX.shakeMax, grade),
          punch: 0,
          sag: 0,
        });
        if (event.golden) addFlash(time, palette.gold, DELIVERY_FX.goldenFlash);
        counterV +=
          lerp(DELIVERY_FX.counterKickMin, DELIVERY_FX.counterKickMax, grade) *
          COUNTER_FX.finale *
          intensity.shake;
        counterGlow = 1;
        stamps++;
        stampGrade = grade;
        stampGolden = event.golden;
        break;
      }
      case 'emptyLand': {
        // Vide d'une chaîne peinte : des écailles d'or tombent (le pot est perdu, c'est drôle et ça se voit).
        if (event.painted) {
          particles.burst(
            {
              count: PAINT_FX.flakes.count,
              colors: [palette.gold, palette.pedestal],
              size: PAINT_FX.flakes.size,
              speedMin: PARTICLES.speedMin * 0.4,
              speedMax: PARTICLES.speedMax * 0.6,
              upward: PARTICLES.upward * 0.3,
              gravity: PARTICLES.gravity,
              life: PARTICLES.life * 1.4,
              shape: 'burst',
            },
            BOARD.pedestal.x,
            cutY(event.layer, event.grande),
            0,
            time,
          );
        }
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
          cutY(event.layer, event.grande),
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
      case 'grandeBought': {
        // Achat de la Grande : le compteur plonge, elle saute sur son socle, poussière et étincelles or à l'atterrissage.
        const buy = GRANDE_FEEL.buy;
        const { x, z } = GRANDE_VISUAL.pedestal;
        counterV -= buy.counterDip * intensity.shake;
        addShock(time, { shake: buy.shake, punch: 0, sag: 0 });
        addFlash(time, palette.gold, buy.flash);
        sparklesAt(
          buy.sparkles,
          x,
          TOP + dollHeight(1) * GRANDE_VISUAL.scale * buy.sparkleHeight,
          z,
          time,
        );
        dustAt(buy.dust, x, TOP + GRANDE_FEEL.groundLift, z, time + buy.hopSeconds);
        addShock(time + buy.hopSeconds, {
          shake: buy.shake * buy.landShakeShare,
          punch: 0,
          sag: 0,
        });
        break;
      }
      case 'grandeLand': {
        // La Grande se pose sur le socle de jeu : secousse lourde, poussière autour du socle.
        const land = GRANDE_FEEL.arrive;
        addShock(time, { shake: land.shake, punch: land.punch, sag: 0 });
        dustAt(land.dust, BOARD.pedestal.x, TOP + GRANDE_FEEL.groundLift, land.dustDepth, time);
        break;
      }
      case 'grandeTrophy': {
        // Les moitiés partent en trophée : à l'atterrissage (fin du vol), secousse, poussière et étincelles or.
        const trophy = GRANDE_FEEL.trophy;
        const x =
          GRANDE_VISUAL.pedestal.x +
          GRANDE_VISUAL.trophy.x +
          event.index * GRANDE_VISUAL.trophy.step;
        const z = GRANDE_VISUAL.pedestal.z + GRANDE_VISUAL.trophy.z;
        const landing = time + trophy.seconds;
        addShock(landing, { shake: trophy.shake, punch: 0, sag: 0 });
        dustAt(trophy.dust, x, TOP + GRANDE_FEEL.groundLift, z, landing);
        sparklesAt(trophy.sparkles, x, TOP + trophy.sparkleLift, z, landing);
        break;
      }
      case 'shelveLand': {
        // La Superbe touche sa case : petit impact (gros si c'est la 5e : la vitrine est complète), étincelles or, « +1 copeau ».
        const preset = event.completed ? SHELF_FX.complete : SHELF_FX.land;
        const spot = VITRINE_CASES[event.layer - 1];
        if (spot === undefined) break;
        addShock(time, { shake: preset.shake, punch: preset.punch, sag: 0 });
        addFlash(time, palette.gold, preset.flash);
        particles.burst(
          burstSpec(
            preset,
            event.completed
              ? [palette.gold, palette.reward, palette.uiPanel]
              : [palette.gold, palette.uiPanel],
          ),
          spot.x,
          VITRINE_LOOK.disc + vitrineDollHeight(camera, event.layer - 1) * DOLL_CUT,
          spot.z,
          time,
        );
        frame.shelfNotes.push({
          kind: 'copeau',
          layer: event.layer,
          copeaux: event.copeaux,
          completed: event.completed,
          gain: null,
          grade: 0,
        });
        break;
      }
      case 'cede': {
        // La miniature se soulève, puis éclate en pièces : impact, éclair et éclats gradués par le montant, au moment où les
        // pièces jaillissent (`liftSeconds` après l'appui). Le « +N » jaillit tout de suite (le montant est déjà versé).
        const preset = cedeImpact(event.grade);
        const spot = VITRINE_CASES[event.layer - 1];
        if (spot === undefined) break;
        const burstAt = time + SHELF_FX.cede.liftSeconds;
        addShock(burstAt, { shake: preset.shake, punch: preset.punch, sag: 0 });
        addFlash(burstAt, palette.reward, preset.flash);
        particles.burst(
          burstSpec(preset, [palette.reward, palette.gold, palette.uiPanel]),
          spot.x,
          VITRINE_LOOK.disc + vitrineDollHeight(camera, event.layer - 1) * DOLL_CUT,
          spot.z,
          burstAt,
        );
        frame.shelfNotes.push({
          kind: 'cede',
          layer: event.layer,
          copeaux: event.copeaux,
          completed: false,
          gain: event.gain,
          grade: event.grade,
        });
        break;
      }
      case 'cedeHit': {
        const kick = cedeImpact(event.grade).counterKick;
        counterV += kick * (event.last ? COUNTER_FX.finale : COUNTER_FX.hitShare) * intensity.shake;
        counterGlow = Math.max(
          counterGlow,
          event.last ? COUNTER_FX.lastHitGlow : COUNTER_FX.hitGlow,
        );
        break;
      }
      case 'coinHit': {
        const kick = (
          event.k > 1 ? grandeRevealPreset(event.content, event.k) : impactFor(event.content)
        ).counterKick;
        counterV += kick * COUNTER_FX.hitShare * intensity.shake;
        counterGlow = Math.max(
          counterGlow,
          event.last ? COUNTER_FX.lastHitGlow : COUNTER_FX.hitGlow,
        );
        break;
      }
      case 'coinsArrived': {
        const kick = (
          event.k > 1 ? grandeRevealPreset(event.content, event.k) : impactFor(event.content)
        ).counterKick;
        counterV += kick * COUNTER_FX.finale * intensity.shake;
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
    counterDanger *= Math.exp(-COUNTER_FX.glowDecay * dt);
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
      if (time < flash.start) continue; // un éclair annoncé pour plus tard (la cession) n'éclaire pas avant son heure
      const value = flash.strength * Math.exp(-FLASH_FX.decay * (time - flash.start));
      if (value > best) {
        best = value;
        frame.flashColor = flash.color;
      }
    }
    frame.flashOpacity = clamp01(best * intensity.flash);
  }

  /** Pièces déjà arrivées pendant le vol : le compteur monte pièce par pièce. */
  function coinsExtraOf(hand: 0 | 1, progress: ReturnType<typeof events.progress>): Num | null {
    const { arrived, count, amount } = progress;
    if (amount === null || arrived <= 0 || count <= 0) return null;
    const key = `${arrived}/${count}/${amount.toString()}`;
    if (key !== extraKey[hand]) {
      extraKey[hand] = key;
      extraValue[hand] =
        arrived >= count ? amount : amount.mul(num(arrived)).div(num(count)).floor();
    }
    return extraValue[hand] ?? null;
  }

  function coinsExtra(): Num | null {
    const first = coinsExtraOf(0, events.progress());
    const second = coinsExtraOf(1, events2.progress());
    return first === null ? second : second === null ? first : first.add(second);
  }

  /**
   * Ce qu'il faut ajouter à l'argent réel pour l'affichage : pièces en vol, amende du piège pas encore « emportée »
   * (le core la retire à la révélation, chaque disque qui quitte le compteur en emporte une part), prix d'un achat
   * que le compteur n'a pas fini de descendre (il roule jusqu'au vrai montant).
   */
  function moneyExtra(game: Game, time: number): Num | null {
    let total = coinsExtra();
    const hands = [
      { phase: game.phase, progress: events.progress() },
      { phase: game.phase2, progress: events2.progress() },
    ];
    for (const { phase, progress } of hands) {
      if (phase.kind === 'opening' && phase.loss !== undefined) {
        const held = heldBackLoss(phase.loss, progress.departed, progress.trapCount);
        if (held.gt(0)) total = total === null ? held : total.add(held);
      }
    }
    // Cession : le core a déjà versé le montant ; le compteur le rattrape pièce par pièce (sans jamais afficher moins que l'argent
    // d'avant la cession ni plus que le vrai montant).
    for (const flight of events.cedes()) {
      const paid = flight.gain.mul(num(flight.arrived)).div(num(flight.count)).floor();
      const held = flight.gain.sub(paid).neg();
      total = total === null ? held : total.add(held);
    }
    if (purchase !== null) {
      const rolling = rollingPrice(purchase.price, time - purchase.at);
      if (rolling.gt(0)) total = total === null ? rolling : total.add(rolling);
      else purchase = null;
    }
    return total;
  }

  function update(game: Game, alpha: number): JuiceFrame {
    const time = (game.tick + alpha) / TICKS_PER_SECOND;
    const dt = Math.min(AMPLITUDES.maxAnimStep, Math.max(0, time - lastTime));
    lastTime = time;

    frame.shelfNotes.length = 0;
    for (const detector of [events, events2]) {
      for (const event of detector.update(game, alpha)) {
        handle(event, time);
        for (const listener of listeners) listener(event);
      }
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
    frame.counterDanger = clamp01(counterDanger * intensity.flash);
    frame.orderStamp = stamps;
    frame.stampGrade = stampGrade;
    frame.stampGolden = stampGolden;
    frame.moneyExtra = moneyExtra(game, time);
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
