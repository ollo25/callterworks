import { TICKS_PER_SECOND } from './data/balance.ts';
import {
  DEBUG_TICK_AVERAGE_SAMPLES,
  FRAME_INTERVAL_TOLERANCE_MS,
  INACTIVE_FPS,
  MAX_FRAME_SECONDS,
} from './data/graphics.ts';
import { passageOf } from './core/economy.ts';
import { createInitialState } from './core/state.ts';
import { catchUp } from './core/offline.ts';
import { buy } from './core/shop.ts';
import { createSim, invalidateMachine, tick } from './core/tick.ts';
import { Sfx } from './audio/sfx.ts';
import { bindMouseKeyboard, type Action } from './input/actions.ts';
import { pace } from './platform/pacing.ts';
import { loadFrameLimit, nextFrameLimit, saveFrameLimit } from './platform/prefs.ts';
import { createScene, frameTower } from './render/scene.ts';
import { FloorEditor } from './render/editor.ts';
import { FloorPreview } from './render/floorPreview.ts';
import {
  boxKey,
  buildTower,
  disposeTower,
  flashMechanism,
  lightLamp,
  updateFlashes,
} from './render/tower.ts';
import { EditPanel } from './ui/editPanel.ts';
import { Hud, purchaseOf } from './ui/hud.ts';

const DT = 1 / TICKS_PER_SECOND;

// ---------- Debug (?debug : compteur d'images. Rechargez la page pour changer.) ----------

const params = new URLSearchParams(window.location.search);
const DEBUG = params.has('debug');

// ---------- Démarrage ----------

const app = document.querySelector<HTMLDivElement>('#app');
if (app === null) throw new Error('#app introuvable');

const state = createInitialState();
const sim = createSim();

const s = createScene(app);
let tower = buildTower(state.floors, passageOf(state).broken);
s.scene.add(tower.group);
frameTower(s, tower.top, tower.bottom, tower.width);

/** Après une modification d'étage : machine recompilée, tour redessinée. */
function rebuildTower(): void {
  invalidateMachine(sim);
  s.scene.remove(tower.group);
  disposeTower(tower);
  tower = buildTower(state.floors, passageOf(state).broken);
  s.scene.add(tower.group);
}

const sfx = new Sfx();
/** Limite d'images choisie (0 = illimité), enregistrée hors sauvegarde de partie. */
let frameLimit = loadFrameLimit();

const editor = new FloorEditor(s, state, () => tower, rebuildTower);

/** Étage visé par « Agrandir la grille » : celui en édition, sinon le dernier. */
function gridFloor(): number {
  return editor.floor ?? state.floors.length - 1;
}

function onAction(action: Action): void {
  if (action.type === 'cycleFrameLimit') {
    frameLimit = nextFrameLimit(frameLimit);
    saveFrameLimit(frameLimit);
    return;
  }
  if (action.type === 'toggleMute') {
    sfx.toggleMute();
    return;
  }
  if (action.type !== 'buy') {
    editor.handle(action);
    return;
  }
  if (buy(state, purchaseOf(action.item, gridFloor())) !== 'ok') return;
  rebuildTower();
  if (action.item === 'floor' && editor.floor === null) {
    frameTower(s, tower.top, tower.bottom, tower.width);
  }
}

const floorPreview = new FloorPreview(s.scene);
const panel = new EditPanel(editor, onAction);
const hud = new Hud(
  onAction,
  gridFloor,
  () => editor.floor !== null,
  () => frameLimit,
);
bindMouseKeyboard(s.renderer.domElement, { onAction, onPointer: (p) => editor.setPointer(p) });

let fpsEl: HTMLDivElement | null = null;
if (DEBUG) {
  fpsEl = document.createElement('div');
  fpsEl.className = 'debug-fps';
  document.body.appendChild(fpsEl);
}
/** Temps moyen d'un tick (ms), moyenne glissante exponentielle sur DEBUG_TICK_AVERAGE_SAMPLES ticks. */
let tickMs = 0;
let fpsFrames = 0;
let fpsSince = performance.now();

let acc = 0;
/** Instant du dernier temps pris en compte (ticks ou rattrapage) ; `nextDue` : échéance de la prochaine image (platform/pacing.ts). */
let last = performance.now();
let nextDue = 0;
/** Passages payés déjà transmis au son. */
let heardCompleted = sim.events.completed;

/** Intervalle minimal entre deux images (ms) : fenêtre sans focus = INACTIVE_FPS, sinon la limite. */
function minFrameInterval(): number {
  const fps = document.hasFocus() ? frameLimit : INACTIVE_FPS;
  return fps > 0 ? 1000 / fps : 0;
}

function frame(now: number): void {
  // Onglet caché : ni rendu ni tick ; `last` reste en place, le temps écoulé est crédité au retour.
  if (document.hidden) {
    requestAnimationFrame(frame);
    return;
  }
  const pacing = pace(now, nextDue, minFrameInterval(), FRAME_INTERVAL_TOLERANCE_MS);
  nextDue = pacing.nextDue;
  if (!pacing.draw) {
    requestAnimationFrame(frame);
    return;
  }
  // Les ticks couvrent au plus MAX_FRAME_SECONDS ; le reste est crédité par l'économie (catchUp).
  const behind = Math.max(0, (now - last) / 1000);
  const ticked = Math.min(behind, MAX_FRAME_SECONDS);
  catchUp(state, behind - ticked);
  acc += ticked;
  last = now;
  while (acc >= DT) {
    if (DEBUG) {
      const t0 = performance.now();
      tick(state, sim);
      tickMs += (performance.now() - t0 - tickMs) / DEBUG_TICK_AVERAGE_SAMPLES;
    } else {
      tick(state, sim);
    }
    acc -= DT;
  }
  // Mécanismes déclenchés depuis la dernière image : éclairage et son.
  const fired = sim.events.fired;
  for (const e of fired) flashMechanism(tower, boxKey(e.floor, e.x, e.y), now);
  sfx.play('fire', fired.length, now);
  fired.length = 0;
  if (sim.events.completed > heardCompleted) lightLamp(tower, now);
  sfx.play('cash', sim.events.completed - heardCompleted, now);
  heardCompleted = sim.events.completed;
  updateFlashes(tower, now);
  editor.update();
  panel.update(state);
  hud.update(state, now);
  const previewed = hud.gridPreview ? gridFloor() : null;
  floorPreview.update(previewed, previewed === null ? 0 : (state.floors[previewed]?.size ?? 0));
  s.render();

  if (fpsEl !== null) {
    fpsFrames++;
    if (now - fpsSince >= 500) {
      const fps = (fpsFrames * 1000) / (now - fpsSince);
      fpsEl.textContent = `${fps.toFixed(0)} i/s · tick ${tickMs.toFixed(2)} ms`;
      fpsFrames = 0;
      fpsSince = now;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
