// Point d'entrée : crée la partie, la scène et l'interface, puis lance la boucle
// (logique à pas fixe, rendu limité par pacing).
import { advance, createClock } from './core/clock.ts';
import { createGame, owns, perform, step, type Command } from './core/game.ts';
import { COLLECTOR_ID, VITRINE_ID } from './data/tree.ts';
import { FEEL_PARAMS, MAX_QUEUED_ACTIONS, SEED_PARAM } from './data/controls.ts';
import { AUTOSAVE } from './data/save.ts';
import { pickStyle } from './data/styles/index.ts';
import {
  DEBUG_PARAM,
  FRAME_INTERVAL_TOLERANCE_MS,
  FRAME_LIMIT,
  INACTIVE_FPS,
} from './data/graphics.ts';
import { bindGameAudio } from './audio/gameAudio.ts';
import { cueLog } from './audio/index.ts';
import { bindControls } from './input/controls.ts';
import { createPadPoller } from './input/gamepad.ts';
import { createGestures } from './input/gestures.ts';
import { enqueue } from './input/queue.ts';
import { pace } from './platform/pacing.ts';
import { readSave, saveDue, saveEnabled, writeSave } from './platform/saveStore.ts';
import { TICKS_PER_SECOND } from './data/timing.ts';
import { Vector3 } from 'three';
import { createAnchors, ndcOf } from './render/anchors.ts';
import { createBoard, type ArrivalPoint } from './render/board.ts';
import { createCameraDive } from './render/cameraDive.ts';
import type { FeelEvent } from './render/feelEvents.ts';
import { createJuice, type Intensity } from './render/juice.ts';
import { createScene } from './render/scene.ts';
import { createStyleKit } from './render/styleKit.ts';
import {
  caseGroundAt,
  DOLL_MAX_RADIUS,
  feltAt,
  pickCedableCase,
  pickPlaced,
  vitrineDollHeight,
} from './render/workbench.ts';
import { WORKBENCH_LOOK } from './data/board.ts';
import { UI_HINT } from './data/ui.ts';
import { COUNTER, GUARD, SOCLE, SOCLE2, VITRINE_CASES, VITRINE_LOOK } from './data/workbench.ts';
import { createHud, type ArrivalFrame } from './ui/hud.ts';

const container = document.getElementById('app');
if (container === null) throw new Error('Élément #app introuvable');

const params = new URLSearchParams(location.search);

/** Graine de la partie : `?seed=N` rejoue la même partie, sinon tirage au hasard au lancement. */
function readSeed(): number {
  const raw = params.get(SEED_PARAM);
  if (raw !== null) {
    const value = Number(raw);
    if (Number.isInteger(value) && value >= 0 && value < 2 ** 32) return value;
    console.warn(`Paramètre ?${SEED_PARAM}=${raw} ignoré : entier de 0 à 2^32 − 1 attendu.`);
  }
  return Math.floor(Math.random() * 2 ** 32);
}

/** Le stockage du navigateur, ou null s'il est refusé (mode privé, stockage désactivé) : le jeu marche alors sans sauvegarde. */
function openStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Sauvegarde : chargée au démarrage, écrite régulièrement et à la fermeture. `?neuf` et `?seed=N` partent d'une partie neuve
// sans lire ni écraser la sauvegarde (tests dans le navigateur).
const storage = saveEnabled(params) ? openStorage() : null;
const loaded = storage === null ? null : readSave(storage);
const seed = loaded === null ? readSeed() : loaded.seed;
const game = loaded ?? createGame(seed);
// Style visuel : ?style=0..5 (essais de l'étape 2), sinon le style provisoire.
const style = pickStyle(params);
const styleKit = createStyleKit(style);
const kit = createScene(container, styleKit);
const dive = createCameraDive(kit.camera);
const anchors = createAnchors();
const board = createBoard(kit.scene, kit.camera, styleKit, anchors);

/** Intensité d'accessibilité lue dans l'adresse (?shake=0..1, ?flash=0..1) ; une valeur invalide est ignorée. */
function readIntensity(name: string): number | undefined {
  const raw = params.get(name);
  if (raw === null) return undefined;
  const value = Number(raw);
  if (raw.trim() !== '' && Number.isFinite(value) && value >= 0 && value <= 1) return value;
  console.warn(`Paramètre ?${name}=${raw} ignoré : nombre de 0 à 1 attendu.`);
  return undefined;
}
const initialIntensity: Partial<Intensity> = {};
const shakeParam = readIntensity(FEEL_PARAMS.shake);
if (shakeParam !== undefined) initialIntensity.shake = shakeParam;
const flashParam = readIntensity(FEEL_PARAMS.flash);
if (flashParam !== undefined) initialIntensity.flash = flashParam;
const juice = createJuice(kit.scene, kit.camera, style.palette, initialIntensity, anchors);
const clock = createClock();
bindGameAudio((listener) => juice.subscribe(listener));

// Les appuis du joueur (clavier, boutons) attendent le prochain tick : la logique reste à pas fixe. C'est `act`
// (core) qui décide de leur effet : joué, retenu, écourtant la phase ou ignoré (choix), ou achat / loupe.
const requested: Command[] = [];
const request = (action: Command): void => {
  // Touches 1 à 3 sur un carrefour : l'interface demande la confirmation, le jeu n'achète pas.
  if (hud.intercept(action)) return;
  enqueue(requested, action, MAX_QUEUED_ACTIONS);
};
const hud = createHud(container, request, style);
bindControls(window, request, hud.treeInput);
const pollPad = createPadPoller(request, hud.treeInput, () => owns(game, VITRINE_ID));

// Souris : clic = sélectionner, double-clic = ouvrir, maintenir et déplacer = déplacer (src/input/gestures.ts).
const canvas = kit.renderer.domElement;
canvas.style.touchAction = 'none';
const viewRect = (): { left: number; top: number; width: number; height: number } => {
  const r = canvas.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};
const gestures = createGestures({
  pick: (px, py) => pickPlaced(game, kit.camera, viewRect(), px, py),
  toFelt: (px, py) => feltAt(kit.camera, viewRect(), px, py),
  toGround: (px, py) => caseGroundAt(kit.camera, viewRect(), px, py),
  dispatch: request,
  // Collectionneur (C4) : glisser la Superbe demandée, de sa case, sur la carte du collectionneur la cède.
  pickCedable: (px, py) => {
    const offer = game.collector.offer;
    if (offer === null || !owns(game, COLLECTOR_ID) || game.vitrine[offer.layer - 1] !== true)
      return null;
    return pickCedableCase(kit.camera, viewRect(), offer.layer, px, py);
  },
  overCollector: (px, py) => hud.isOverCollector(px, py),
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  gestures.down(e.clientX, e.clientY, e.timeStamp);
});
canvas.addEventListener('pointermove', (e) => gestures.move(e.clientX, e.clientY));
canvas.addEventListener('pointerup', (e) => {
  if (e.button === 0) gestures.up();
});
canvas.addEventListener('pointercancel', () => gestures.abort());
// Clic droit sur une poupée : la secouer (nœud R3).
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  gestures.rightClick(e.clientX, e.clientY);
});

// Mode debug (/?debug) : expose les compteurs du rendu et la partie aux outils de mesure.
// `events` garde les 200 derniers événements de sensation avec l'instant (s de jeu) où ils ont été annoncés.
const feelLog: { type: FeelEvent['type']; time: number }[] = [];
juice.subscribe((event) => {
  if (!params.has(DEBUG_PARAM)) return;
  feelLog.push({ type: event.type, time: (game.tick + clock.alpha) / TICKS_PER_SECOND });
  if (feelLog.length > 200) feelLog.shift();
});
if (params.has(DEBUG_PARAM)) {
  (window as unknown as { __matriochka: unknown }).__matriochka = {
    info: kit.renderer.info,
    camera: kit.camera,
    scene: kit.scene,
    clock,
    game,
    seed,
    juice,
    events: feelLog,
    cues: cueLog,
  };
}

const projected = new Vector3();

/** Ancres de l'arrivée (notes, attente, tapis arrêté) projetées à l'écran avec la caméra de cette image. */
function arrivalFrame(): ArrivalFrame {
  kit.camera.updateMatrixWorld();
  const { arrival } = board;
  const at = (p: ArrivalPoint) => ({
    ...ndcOf(kit.camera, p, projected),
    note: p.note,
    index: p.index,
    curse: p.curse,
  });
  // Le 2e socle : son centre et le rayon de son ovale à l'écran (un point à droite, un point devant).
  const socle2Y = WORKBENCH_LOOK.feltThickness;
  const socle2Centre = ndcOf(kit.camera, { x: SOCLE2.x, y: socle2Y, z: SOCLE2.z }, projected);
  const socle2Right = ndcOf(
    kit.camera,
    { x: SOCLE2.x + SOCLE2.radius, y: socle2Y, z: SOCLE2.z },
    projected,
  );
  const socle2Front = ndcOf(
    kit.camera,
    { x: SOCLE2.x, y: socle2Y, z: SOCLE2.z + SOCLE2.radius },
    projected,
  );
  return {
    socle2: {
      x: socle2Centre.x,
      y: socle2Centre.y,
      halfW: Math.abs(socle2Right.x - socle2Centre.x),
      halfH: Math.abs(socle2Front.y - socle2Centre.y),
    },
    queue: arrival.queue.map(at),
    approaching: arrival.approaching === null ? null : at(arrival.approaching),
    belt: ndcOf(kit.camera, arrival.beltEntrance, projected),
    hint: ndcOf(
      kit.camera,
      {
        x: SOCLE.x,
        y: WORKBENCH_LOOK.counterThickness,
        z: SOCLE.z + SOCLE.radius + UI_HINT.frontOffset,
      },
      projected,
    ),
    counter: ndcOf(
      kit.camera,
      { x: COUNTER.x, y: WORKBENCH_LOOK.counterThickness, z: COUNTER.z + COUNTER.depth / 2 },
      projected,
    ),
    vitrine: {
      // Pour chaque case : le pied de la miniature, le bord droit de son ventre, sa mi-hauteur et le haut de sa tête.
      cases: VITRINE_CASES.map((c, i) => {
        const h = vitrineDollHeight(kit.camera, i);
        const foot = ndcOf(kit.camera, { x: c.x, y: VITRINE_LOOK.disc, z: c.z }, projected);
        // Bord droit de la case : le plus large du ventre de la miniature et du disque de la case.
        const belly = ndcOf(
          kit.camera,
          { x: c.x + Math.max(DOLL_MAX_RADIUS * h, VITRINE_LOOK.radius), y: VITRINE_LOOK.disc, z: c.z },
          projected,
        );
        const mid = ndcOf(kit.camera, { x: c.x, y: VITRINE_LOOK.disc + h * 0.5, z: c.z }, projected);
        const top = ndcOf(kit.camera, { x: c.x, y: VITRINE_LOOK.disc + h, z: c.z }, projected);
        return {
          x: foot.x,
          y: foot.y,
          left: 2 * foot.x - belly.x,
          right: belly.x,
          mid: mid.y,
          top: top.y,
        };
      }),
      head: ndcOf(
        kit.camera,
        {
          x: VITRINE_CASES[0]!.x,
          y: VITRINE_LOOK.disc + vitrineDollHeight(kit.camera, 0),
          z: VITRINE_CASES[0]!.z - VITRINE_LOOK.radius,
        },
        projected,
      ),
    },
    guards: GUARD.slots.map((slot) =>
      ndcOf(
        kit.camera,
        { x: slot.x, y: WORKBENCH_LOOK.feltThickness, z: slot.z + GUARD.radius },
        projected,
      ),
    ),
  };
}

// Écriture de la sauvegarde : toutes les AUTOSAVE.intervalSeconds s si la partie a avancé, tout de suite après un achat, et
// quand l'onglet est caché ou fermé. Aucune écriture à chaque image (règle d'or 7).
let lastSaveMs = performance.now();
let savedTick = game.tick;
let savedPurchases = game.purchased.length;
function saveNow(): void {
  if (storage === null || game.tick === savedTick) return;
  if (writeSave(storage, game)) savedTick = game.tick;
  // Même si l'écriture échoue (quota), on ne réessaie pas à chaque image : prochain essai à l'échéance suivante.
  savedPurchases = game.purchased.length;
  lastSaveMs = performance.now();
}
if (storage !== null) {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
  });
  window.addEventListener('pagehide', saveNow);
}

/** Intervalle minimal entre deux images (ms) : fenêtre sans focus = INACTIVE_FPS, sinon la limite. */
function minFrameInterval(): number {
  const fps = document.hasFocus() ? FRAME_LIMIT : INACTIVE_FPS;
  return fps > 0 ? 1000 / fps : 0;
}

let nextDue = 0;
/** Instant (ms) du dernier temps pris en compte par la logique. */
let last = performance.now();

function frame(now: number): void {
  requestAnimationFrame(frame);
  // Onglet caché : ni rendu ni tick ; `last` reste en place (le temps est borné au retour).
  if (document.hidden) return;
  const pacing = pace(now, nextDue, minFrameInterval(), FRAME_INTERVAL_TOLERANCE_MS);
  nextDue = pacing.nextDue;
  if (!pacing.draw) return;
  pollPad();
  advance(clock, (now - last) / 1000, () => {
    for (const command of requested.splice(0)) perform(game, command);
    step(game);
  });
  last = now;
  if (
    storage !== null &&
    (game.purchased.length !== savedPurchases ||
      saveDue(now, lastSaveMs, AUTOSAVE.intervalSeconds * 1000, game.tick, savedTick))
  ) {
    saveNow();
  }
  dive.update(game, clock.alpha); // avant le plateau : le vol des pièces vise le compteur à travers la caméra
  const fx = juice.update(game, clock.alpha); // secousse de caméra, éclats, lueur, événements de sensation
  if (game.phase.kind === 'selling') {
    const aim = hud.orderAnchor(); // la poupée livrée vise la vraie position de la carte
    if (aim !== null) anchors.order = aim;
  }
  board.update(game, clock.alpha);
  hud.setArrival(arrivalFrame());
  hud.update(game, fx);
  kit.render(clock.alpha);
}
requestAnimationFrame(frame);
