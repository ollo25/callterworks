import { GRID_MAX_SIZE, TICKS_PER_SECOND } from './data/balance.ts';
import {
  DEBUG_LOAD_BALLS,
  DEBUG_TICK_AVERAGE_SAMPLES,
  FRAME_INTERVAL_TOLERANCE_MS,
  INACTIVE_FPS,
  MAX_FRAME_SECONDS,
} from './data/graphics.ts';
import type { Dir } from './data/pieces.ts';
import { DEFAULT_KINEMATICS, type Kinematics } from './core/motion.ts';
import { compileFloor, rotateDir } from './core/route.ts';
import {
  createInitialState,
  type Floor,
  type GameState,
  type PlacedPiece,
  type Rotation,
} from './core/state.ts';
import { catchUp } from './core/offline.ts';
import { buy } from './core/shop.ts';
import {
  bonusInPlay,
  createSim,
  dropBall,
  invalidateRoutes,
  tick,
  type SimBall,
} from './core/tick.ts';
import { Sfx } from './audio/sfx.ts';
import { bindMouseKeyboard, type Action } from './input/actions.ts';
import { pace } from './platform/pacing.ts';
import { loadFrameLimit, nextFrameLimit, saveFrameLimit } from './platform/prefs.ts';
import { LAYOUTS } from './sim/layouts.ts';
import { BallsView } from './render/balls.ts';
import { ValueEffects } from './render/effects.ts';
import { buildTowerPath, floorLevel, slabCenterX } from './render/path.ts';
import { createScene, frameTower, projectToScreen } from './render/scene.ts';
import { FloorEditor, PANEL_RESERVE_PX } from './render/editor.ts';
import { FloorPreview } from './render/floorPreview.ts';
import { buildTower, disposeTower } from './render/tower.ts';
import { EditPanel } from './ui/editPanel.ts';
import { Floaters } from './ui/floaters.ts';
import { FloorLabels, type LabelAnchors } from './ui/floorLabels.ts';
import { Hud, purchaseOf } from './ui/hud.ts';

const DT = 1 / TICKS_PER_SECOND;

// ---------- Debug (?debug : compteur d'images ; ?balls=N : tour de test avec N billes ; ?layout=N ;
// ?speed=X : roulement en cases/s ; ?g=X : gravité en cases/s² ; touche B : +5 000 billes. Rechargez la page pour changer.) ----------

const params = new URLSearchParams(window.location.search);
const DEBUG = params.has('debug') || params.has('balls');
const DEBUG_BALLS = Math.max(0, Math.floor(Number(params.get('balls') ?? 0)) || 0);
const DEBUG_FLOORS = 4;
/** ?layout=N : pose sur l'étage de départ la disposition N de sim/layouts.ts. */
const DEBUG_LAYOUT = LAYOUTS[Number(params.get('layout') ?? -1)];

/** Nombre > 0 lu dans l'URL ; sinon la valeur par défaut. */
function positiveParam(name: string, fallback: number): number {
  const value = Number(params.get(name));
  if (params.has(name) && Number.isFinite(value) && value > 0) return value;
  if (params.has(name)) console.warn(`[debug] ?${name}= ignoré : nombre > 0 attendu`);
  return fallback;
}

/** ?speed=X et ?g=X : réglage à l'œil, sans toucher à src/data/. */
const KINEMATICS: Kinematics = {
  rollSpeed: positiveParam('speed', DEFAULT_KINEMATICS.rollSpeed),
  gravity: positiveParam('g', DEFAULT_KINEMATICS.gravity),
};
if (params.has('speed') || params.has('g')) {
  console.info(
    `[debug] roulement ${KINEMATICS.rollSpeed} cases/s, gravité ${KINEMATICS.gravity} cases/s²`,
  );
}

function sideToward(a: { x: number; y: number }, b: { x: number; y: number }): Dir {
  if (b.x > a.x) return 'E';
  if (b.x < a.x) return 'W';
  return b.y > a.y ? 'S' : 'N';
}

/** Pièce (rail ou virage) et rotation qui relient les côtés a et b. */
function connector(a: Dir, b: Dir): Pick<PlacedPiece, 'pieceId' | 'rotation'> {
  const rotations: Rotation[] = [0, 1, 2, 3];
  for (const pieceId of ['rail', 'virage'] as const) {
    const [base1, base2]: [Dir, Dir] = pieceId === 'rail' ? ['S', 'N'] : ['S', 'E'];
    for (const rotation of rotations) {
      const s1 = rotateDir(base1, rotation);
      const s2 = rotateDir(base2, rotation);
      if ((s1 === a && s2 === b) || (s1 === b && s2 === a)) return { pieceId, rotation };
    }
  }
  throw new Error(`aucune pièce entre ${a} et ${b}`);
}

/** Étage en serpentin (taille paire) : entrée (mid, size−1) côté S, sortie (mid, 0) côté N. */
function snakeFloor(size: number): Floor {
  const mid = Math.floor(size / 2);
  const cells: { x: number; y: number }[] = [];
  for (let row = size - 1, k = 0; row >= 0; row--, k++) {
    const goWest = k % 2 === 0;
    const from = row === size - 1 ? mid : goWest ? size - 1 : 0;
    const to = row === 0 ? mid : goWest ? 0 : size - 1;
    for (let x = from; goWest ? x >= to : x <= to; x += goWest ? -1 : 1) cells.push({ x, y: row });
  }
  const pieces = cells.map((cell, i) => {
    const prev = cells[i - 1];
    const next = cells[i + 1];
    const a = prev === undefined ? 'S' : sideToward(cell, prev);
    const b = next === undefined ? 'N' : sideToward(cell, next);
    return { ...cell, ...connector(a, b) };
  });
  const floor = { size, pieces };
  if (!compileFloor(floor).complete) console.warn('[debug] étage serpentin incomplet');
  return floor;
}

function setupDebugTower(state: GameState, balls: number): void {
  const size = GRID_MAX_SIZE % 2 === 0 ? GRID_MAX_SIZE : GRID_MAX_SIZE - 1;
  state.floors = Array.from({ length: DEBUG_FLOORS }, () => snakeFloor(size));
  state.balls = balls;
}

/** Répartit les billes le long du trajet pour une image lisible (debug seulement). */
function spreadBalls(list: SimBall[], length: number): void {
  const n = list.length;
  list.forEach((ball, i) => {
    ball.distance = (i * length) / n;
    ball.nextCell = Math.ceil(ball.distance);
  });
}

// ---------- Démarrage ----------

const app = document.querySelector<HTMLDivElement>('#app');
if (app === null) throw new Error('#app introuvable');

const state = createInitialState();
if (DEBUG_LAYOUT !== undefined && state.floors[0] !== undefined) {
  state.floors[0].pieces = [...DEBUG_LAYOUT.pieces];
}
if (DEBUG_BALLS > 0) setupDebugTower(state, DEBUG_BALLS);
const sim = createSim(state, KINEMATICS);
let path = buildTowerPath(state.floors);
if (DEBUG_BALLS > 0) spreadBalls(sim.balls, path.length);

const s = createScene(app);
let tower = buildTower(state.floors, path);
s.scene.add(tower.group);
const balls = new BallsView();
s.scene.add(balls.mesh);
frameTower(s, path.dispenser.y, path.collector.y, tower.width);

/** Points où l'interface pose ses étiquettes (revenu de chaque étage, collecteur, haut de l'ascenseur). */
function labelAnchors(): LabelAnchors {
  return {
    floors: state.floors.map((floor, f) => ({
      x: slabCenterX(f, floor.size) - floor.size / 2 - 0.2,
      y: floorLevel(f) + 0.2,
      z: 0,
    })),
    collector: { x: path.collector.x, y: path.collector.y - 0.3, z: path.collector.z },
    liftTop: { x: tower.liftBase.x, y: tower.liftBase.y + tower.liftHeight + 0.3, z: 0 },
  };
}
let anchors = labelAnchors();

/** Après une modification d'étage : trajet recompilé (les billes gardent leur position), tour redessinée. */
function rebuildTower(): void {
  invalidateRoutes(sim);
  s.scene.remove(tower.group);
  disposeTower(tower);
  path = buildTowerPath(state.floors);
  tower = buildTower(state.floors, path);
  s.scene.add(tower.group);
  anchors = labelAnchors();
}

const sfx = new Sfx();
/** Limite d'images choisie (0 = illimité), enregistrée hors sauvegarde de partie. */
let frameLimit = loadFrameLimit();

function drop(): void {
  if (dropBall(sim)) sfx.play('drop');
  else hud.flashBonus(performance.now());
}

const editor = new FloorEditor(s, state, () => tower, rebuildTower, drop);

/** Étage visé par « Agrandir la grille » : celui en édition, sinon le dernier. */
function gridFloor(): number {
  return editor.floor ?? state.floors.length - 1;
}

function onAction(action: Action): void {
  if (action.type === 'debugAddBalls') {
    if (!DEBUG) return;
    // Vraies billes, mises directement en circulation (réparties sur le trajet) : syncOwned
    // (core/tick.ts) les compte dans state.balls et n'en recrée pas. createSim ne lit que state.balls.
    state.balls += DEBUG_LOAD_BALLS;
    const added = createSim({ ...state, balls: DEBUG_LOAD_BALLS }, KINEMATICS).balls;
    spreadBalls(added, path.length);
    sim.balls.push(...added);
    return;
  }
  if (action.type === 'drop') {
    drop();
    return;
  }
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
  // Bille et ascenseur : lus par tick à chaque pas ; le reste change le trajet ou les capacités.
  if (action.item === 'ball' || action.item === 'lift') return;
  rebuildTower();
  if (action.item === 'floor' && editor.floor === null) {
    frameTower(s, path.dispenser.y, path.collector.y, tower.width);
  }
}

const floorPreview = new FloorPreview(s.scene);
const panel = new EditPanel(editor, onAction);
const hud = new Hud(
  onAction,
  KINEMATICS,
  gridFloor,
  () => editor.floor !== null,
  () => frameLimit,
);
const project = (x: number, y: number, z: number, out: { x: number; y: number }): boolean =>
  projectToScreen(s, x, y, z, out);
const effects = new ValueEffects(new Floaters(), project);
const labels = new FloorLabels(KINEMATICS, project, () => editor.floor !== null, PANEL_RESERVE_PX);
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
/** Compteurs d'événements déjà transmis au son. */
const heard = { ...sim.events };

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
  catchUp(state, behind - ticked, KINEMATICS);
  acc += ticked;
  last = now;
  while (acc >= DT) {
    balls.snapshot(sim);
    if (DEBUG) {
      const t0 = performance.now();
      tick(state, sim);
      tickMs += (performance.now() - t0 - tickMs) / DEBUG_TICK_AVERAGE_SAMPLES;
    } else {
      tick(state, sim);
    }
    acc -= DT;
  }
  sfx.play('hit', sim.events.hits - heard.hits, now);
  sfx.play('landing', sim.events.landings - heard.landings, now);
  sfx.play('cash', sim.events.cashed - heard.cashed, now);
  Object.assign(heard, sim.events);
  balls.update(sim, path, acc / DT, tower.liftBase, tower.liftHeight, now / 1000);
  editor.update();
  panel.update(state);
  hud.update(state, now, bonusInPlay(sim));
  const previewed = hud.gridPreview ? gridFloor() : null;
  floorPreview.update(previewed, previewed === null ? 0 : (state.floors[previewed]?.size ?? 0));
  s.render();
  // Après le rendu : la caméra (amortie) a bougé pendant s.render(), les étiquettes suivent la même image.
  effects.update(sim, path, now / 1000, editor.floor === null);
  labels.update(state, anchors, now);

  if (fpsEl !== null) {
    fpsFrames++;
    if (now - fpsSince >= 500) {
      const fps = (fpsFrames * 1000) / (now - fpsSince);
      const total = sim.balls.length + sim.liftQueue.length;
      fpsEl.textContent = `${fps.toFixed(0)} i/s · ${total} en jeu (${sim.balls.length} en mouvement) · ${balls.shown} affichées · tick ${tickMs.toFixed(2)} ms`;
      fpsFrames = 0;
      fpsSince = now;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
