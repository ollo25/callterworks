// Point d'entrée : crée la partie, la scène et l'interface, puis lance la boucle
// (logique à pas fixe, rendu limité par pacing).
import { advance, createClock } from './core/clock.ts';
import { act, createGame, step, type Action } from './core/game.ts';
import { SEED_PARAM } from './data/controls.ts';
import {
  DEBUG_PARAM,
  FRAME_INTERVAL_TOLERANCE_MS,
  FRAME_LIMIT,
  INACTIVE_FPS,
} from './data/graphics.ts';
import { bindControls } from './input/controls.ts';
import { pace } from './platform/pacing.ts';
import { createBoard } from './render/board.ts';
import { createScene } from './render/scene.ts';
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
const kit = createScene(container);
const board = createBoard(kit.scene, kit.camera);
const clock = createClock();

// Les actions du joueur (clavier, boutons) attendent le prochain tick : la logique reste à pas fixe.
let pendingAction: Action | null = null;
const request = (action: Action): void => {
  // Hors phase de choix, l'action est perdue tout de suite (rien n'est mémorisé pour plus tard).
  if (game.phase.kind === 'choice') pendingAction = action;
};
bindControls(window, request);
const hud = createHud(container, request);

// Mode debug (/?debug) : expose les compteurs du rendu et la partie aux outils de mesure.
if (params.has(DEBUG_PARAM)) {
  (window as unknown as { __matriochka: unknown }).__matriochka = {
    info: kit.renderer.info,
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
    if (pendingAction !== null) {
      act(game, pendingAction); // sans effet pendant une animation : rien n'est mémorisé
      pendingAction = null;
    }
    step(game);
  });
  last = now;
  board.update(game, clock.alpha);
  hud.update(game);
  kit.render(clock.alpha);
}
requestAnimationFrame(frame);
