import { TICKS_PER_SECOND } from './data/balance.ts';
import {
  DEBUG_TICK_AVERAGE_SAMPLES,
  FOLLOW,
  FRAME_INTERVAL_TOLERANCE_MS,
  INACTIVE_FPS,
  MAX_FRAME_SECONDS,
} from './data/graphics.ts';
import { levelOfUses, passageOf } from './core/economy.ts';
import { num } from './core/numbers.ts';
import { createInitialState } from './core/state.ts';
import { catchUp } from './core/offline.ts';
import { buy } from './core/shop.ts';
import { createSim, invalidateMachine, tick } from './core/tick.ts';
import { FIXED_MACHINES } from './sim/machines.ts';
import { Sfx } from './audio/sfx.ts';
import { bindMouseKeyboard, type Action } from './input/actions.ts';
import { pace } from './platform/pacing.ts';
import { loadFrameLimit, nextFrameLimit, saveFrameLimit } from './platform/prefs.ts';
import { createScene, frameTower } from './render/scene.ts';
import { FloorEditor } from './render/editor.ts';
import { FloorPreview } from './render/floorPreview.ts';
import { buildTower, disposeTower } from './render/tower.ts';
import { applyEvents, poseKey, PoseTracker } from './render/animation.ts';
import { LinkOverlay } from './render/links.ts';
import { CameraFollow } from './render/follow.ts';
import * as THREE from 'three';
import { TASK } from './data/task.ts';
import { MECHANISMS, type MechanismId } from './data/mechanisms.ts';
import { GRID_MAX_SIZE } from './data/balance.ts';
import { mechanismTicks, rearmTicks } from './core/timing.ts';
import type { PlacedMechanism, Rotation } from './core/state.ts';
import { EditPanel } from './ui/editPanel.ts';
import { Hud, purchaseOf } from './ui/hud.ts';

const DT = 1 / TICKS_PER_SECOND;

// ---------- Debug (?debug : compteur d'images. Rechargez la page pour changer.) ----------

const params = new URLSearchParams(window.location.search);
const DEBUG = params.has('debug');

// ---------- Démarrage ----------

// ?clean : cache l'interface (captures animées) ; ?follow : la caméra suit la réaction dès le départ.
if (params.has('clean')) document.body.classList.add('clean');
const app = document.querySelector<HTMLDivElement>('#app');
if (app === null) throw new Error('#app introuvable');

const state = createInitialState();
// ?machine=N : machine fixe N de sim/machines.ts (captures, essais).
const fixedMachine = FIXED_MACHINES[Number(params.get('machine') ?? -1)];
if (fixedMachine !== undefined) {
  state.floors = fixedMachine.floors.map((f) => ({
    size: f.size,
    mechanisms: f.mechanisms.map((m) => ({ ...m, uses: 0 })),
  }));
}
// ?coins=N : pièces de départ (essais).
const coins = Number(params.get('coins'));
if (params.has('coins') && Number.isFinite(coins)) state.coins = num(coins);
// ?fill : 3 étages 6×6 pleins de mécanismes (mesure des appels de rendu, sans chaîne valide).
if (params.has('fill')) {
  const ids = (Object.keys(MECHANISMS) as MechanismId[]).filter((id) => MECHANISMS[id].available);
  state.floors = Array.from({ length: 3 }, () => ({
    size: GRID_MAX_SIZE,
    mechanisms: Array.from({ length: GRID_MAX_SIZE * GRID_MAX_SIZE }, (_, i) => ({
      id: ids[i % ids.length] as MechanismId,
      x: i % GRID_MAX_SIZE,
      y: Math.floor(i / GRID_MAX_SIZE),
      rotation: (i % 4) as Rotation,
      mirror: i % 3 === 0,
      uses: 0,
    })),
  }));
}
const sim = createSim();

const s = createScene(app);
let broken = passageOf(state).broken;
let towerVersion = 0;
let tower = buildTower(state.floors, broken);
s.scene.add(tower.group);

/** Calendrier des animations de la tour courante (durées de core/timing.ts). */
/** Mécanismes posés par clé (pour le niveau affiché), reconstruits avec la tour. */
let mechanisms = new Map<string, PlacedMechanism>();
function indexMechanisms(): void {
  mechanisms = new Map();
  state.floors.forEach((floor, f) => {
    for (const m of floor.mechanisms) mechanisms.set(poseKey(f, m.x, m.y), m);
  });
}

function makeTracker(): PoseTracker {
  indexMechanisms();
  const t = new PoseTracker({
    rearmTicks: rearmTicks(state.rearmLevel),
    lampLitTicks: TASK.litTicks,
    lampRampTicks: TASK.rampTicks,
  });
  state.floors.forEach((floor, f) => {
    for (const m of floor.mechanisms) t.register(poseKey(f, m.x, m.y), mechanismTicks(m.id));
  });
  return t;
}
let tracker = makeTracker();
const follow = new CameraFollow(s);
if (params.has('follow')) follow.enabled = true;
const activeKeys: string[] = [];
const goal = new THREE.Vector3();
frameTower(s, tower.top, tower.bottom, tower.width);
// ?cam=x,y,z,tx,ty,tz : place la caméra (captures et essais).
const cam = (params.get('cam') ?? '').split(',').map(Number);
if (cam.length === 6 && cam.every(Number.isFinite)) {
  s.camera.position.set(cam[0] as number, cam[1] as number, cam[2] as number);
  s.controls.target.set(cam[3] as number, cam[4] as number, cam[5] as number);
  s.controls.update();
}

/** Après une modification d'étage : machine recompilée, tour redessinée. */
function rebuildTower(): void {
  invalidateMachine(sim);
  s.scene.remove(tower.group);
  disposeTower(tower);
  broken = passageOf(state).broken;
  towerVersion++;
  tower = buildTower(state.floors, broken);
  s.scene.add(tower.group);
  tracker = makeTracker();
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
  if (action.type === 'toggleFollow') {
    follow.toggle();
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
const links = new LinkOverlay(s.scene);
const panel = new EditPanel(editor, onAction, () => broken);
const hud = new Hud(
  onAction,
  gridFloor,
  () => editor.floor !== null,
  () => frameLimit,
  () => follow.enabled,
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
let lastFrame = performance.now();
/** Instant du dernier temps pris en compte (ticks ou rattrapage) ; `nextDue` : échéance de la prochaine image (platform/pacing.ts). */
let last = performance.now();
let nextDue = 0;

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
  // Événements de tick depuis la dernière image : calendrier des animations et sons.
  const { fired, reached } = sim.events;
  applyEvents(tracker, fired, reached);
  for (const e of fired) sfx.play(e.id, 1, now);
  if (reached.length > 0) sfx.play('lampe', reached.length, now);
  fired.length = 0;
  reached.length = 0;
  // Instant continu des animations : ticks simulés + fraction du tick en cours (interpolation).
  const T = sim.now + acc / DT;
  const { instances } = tower;
  for (let i = 0; i < instances.count; i++)
    instances.setPose(i, tracker.pose(instances.keyAt(i), T));
  for (let i = 0; i < instances.count; i++) {
    const m = mechanisms.get(instances.keyAt(i));
    if (m !== undefined) instances.setLevel(i, levelOfUses(m.uses));
  }
  instances.flush();
  tower.lamp.setLevel(tracker.lamp(T));
  // Caméra qui suit : centre des mécanismes en mouvement.
  if (follow.enabled && editor.floor === null) {
    tracker.active(T, activeKeys);
    goal.set(0, 0, 0);
    let n = 0;
    for (const key of activeKeys) {
      const p = tower.positions.get(key);
      if (p !== undefined) {
        goal.add(p);
        n++;
      }
    }
    follow.update(
      Math.min(FOLLOW.maxDt, (now - lastFrame) / 1000),
      n > 0 ? goal.divideScalar(n) : null,
    );
  }
  lastFrame = now;
  editor.update();
  links.update(state.floors, editor.floor, towerVersion);
  panel.update(state);
  hud.update(state, now);
  const previewed = hud.gridPreview ? gridFloor() : null;
  floorPreview.update(previewed, previewed === null ? 0 : (state.floors[previewed]?.size ?? 0));
  s.render();

  if (fpsEl !== null) {
    fpsFrames++;
    if (now - fpsSince >= 500) {
      const fps = (fpsFrames * 1000) / (now - fpsSince);
      fpsEl.textContent = `${fps.toFixed(0)} i/s · tick ${tickMs.toFixed(2)} ms · ${s.renderer.info.render.calls} appels`;
      fpsFrames = 0;
      fpsSince = now;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
