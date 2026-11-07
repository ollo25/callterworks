// Point d'entrée : crée la partie, la scène et l'interface, puis lance la boucle
// (logique à pas fixe, rendu limité par pacing).
import { advance, createClock } from './core/clock.ts';
import { act, createGame, step, type Action } from './core/game.ts';
import { MAX_QUEUED_ACTIONS, SEED_PARAM } from './data/controls.ts';
import { pickStyle } from './data/styles/index.ts';
import {
  DEBUG_PARAM,
  FRAME_INTERVAL_TOLERANCE_MS,
  FRAME_LIMIT,
  INACTIVE_FPS,
} from './data/graphics.ts';
import { bindControls } from './input/controls.ts';
import { pace } from './platform/pacing.ts';
import { createBoard } from './render/board.ts';
import { createCameraDive } from './render/cameraDive.ts';
import { createScene } from './render/scene.ts';
import { createStyleKit } from './render/styleKit.ts';
import { createHud } from './ui/hud.ts';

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

const seed = readSeed();
const game = createGame(seed);
// Style visuel : ?style=1..4 (étape 2, comparaison), sinon le gris de l'étape 1.
const style = pickStyle(params);
const styleKit = createStyleKit(style);
const kit = createScene(container, styleKit);
const dive = createCameraDive(kit.camera);
const board = createBoard(kit.scene, kit.camera, styleKit);
const clock = createClock();

// Les appuis du joueur (clavier, boutons) attendent le prochain tick : la logique reste à pas fixe. C'est `act`
// (core) qui décide de leur effet : joué, retenu, écourtant la phase ou ignoré.
const requested: Action[] = [];
const request = (action: Action): void => {
  if (requested.length < MAX_QUEUED_ACTIONS) requested.push(action);
};
bindControls(window, request);
const hud = createHud(container, request, style);

// Mode debug (/?debug) : expose les compteurs du rendu et la partie aux outils de mesure.
if (params.has(DEBUG_PARAM)) {
  (window as unknown as { __matriochka: unknown }).__matriochka = {
    info: kit.renderer.info,
    camera: kit.camera,
    clock,
    game,
    seed,
  };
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
  advance(clock, (now - last) / 1000, () => {
    for (const action of requested.splice(0)) act(game, action);
    step(game);
  });
  last = now;
  dive.update(game, clock.alpha); // avant le plateau : le vol des pièces vise le compteur à travers la caméra
  board.update(game, clock.alpha);
  hud.update(game);
  kit.render(clock.alpha);
}
requestAnimationFrame(frame);
