// Point d'entrée : crée la scène et lance la boucle (logique à pas fixe, rendu limité par pacing).
import { advance, createClock } from './core/clock.ts';
import {
  DEBUG_PARAM,
  FRAME_INTERVAL_TOLERANCE_MS,
  FRAME_LIMIT,
  INACTIVE_FPS,
} from './data/graphics.ts';
import { pace } from './platform/pacing.ts';
import { createScene } from './render/scene.ts';

const container = document.getElementById('app');
if (container === null) throw new Error('Élément #app introuvable');

const kit = createScene(container);
const clock = createClock();

// Mode debug (/?debug) : expose les compteurs du rendu (appels de rendu, mémoire) aux outils de mesure.
if (new URLSearchParams(location.search).has(DEBUG_PARAM)) {
  (window as unknown as { __matriochka: unknown }).__matriochka = {
    info: kit.renderer.info,
    clock,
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
    // Aucune règle de jeu pour l'instant : la logique arrive à l'étape 1.
  });
  last = now;
  kit.render(clock.alpha);
}
requestAnimationFrame(frame);
