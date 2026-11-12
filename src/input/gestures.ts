// Souris -> commandes (fiche arbre-de-competences.md §2.3) : clic = sélectionner, double-clic = ouvrir, maintenir et déplacer
// = déplacer (après `dragThresholdPx`), lâcher = poser (le core décide : comptoir = vendre, hors de l'établi = retour),
// clic droit = sélectionner et secouer (le core refuse sans le nœud R3).
// Machine à états pure : le navigateur lui donne des positions en pixels et des instants ; la projection sur le feutre et le
// choix de la poupée sous le curseur sont fournis (ils dépendent de la caméra, donc du rendu).
import type { Command } from '../core/game.ts';
import { GESTURES } from '../data/workbench.ts';

/** Point du feutre (coordonnées de la scène). */
export interface FeltPoint {
  readonly x: number;
  readonly z: number;
}

export interface GestureEnv {
  /** La poupée posée sous le curseur (pixels), avec sa place sur le feutre, ou null. */
  pick(px: number, py: number): { id: number; x: number; z: number } | null;
  /** Le point du feutre sous le curseur, ou null si le curseur ne vise pas le plan du feutre. */
  toFelt(px: number, py: number): FeltPoint | null;
  dispatch(command: Command): void;
}

export interface Gestures {
  down(px: number, py: number, timeMs: number): void;
  move(px: number, py: number): void;
  up(): void;
  /** Clic droit sur une poupée : elle est sélectionnée puis secouée (geste de 0,6 s, voir `SHAKE`). Rien si le curseur n'en vise aucune. */
  rightClick(px: number, py: number): void;
  /** Le navigateur a perdu le pointeur : le déplacement est annulé. */
  abort(): void;
}

/** Point lointain hors du feutre, envoyé quand le curseur ne vise pas le plan du feutre (le geste sera annulé au lâcher). */
const FAR: FeltPoint = { x: 1e6, z: 1e6 };

export function createGestures(env: GestureEnv): Gestures {
  let lastClick: { id: number; time: number } | null = null;
  let press: {
    id: number;
    px: number;
    py: number;
    /** Écart entre le centre de la poupée et le point saisi : la poupée ne saute pas sous le curseur. */
    offX: number;
    offZ: number;
    dragging: boolean;
    /** Le 2e clic d'un double-clic a ouvert : il ne démarre pas de déplacement. */
    opened: boolean;
  } | null = null;

  const aim = (px: number, py: number, offX: number, offZ: number): void => {
    const p = env.toFelt(px, py) ?? FAR;
    env.dispatch({ kind: 'move', x: p.x + offX, z: p.z + offZ });
  };

  return {
    down(px, py, timeMs) {
      const hit = env.pick(px, py);
      if (hit === null) {
        press = null;
        lastClick = null;
        return;
      }
      env.dispatch({ kind: 'select', id: hit.id });
      const felt = env.toFelt(px, py);
      const double =
        lastClick !== null &&
        lastClick.id === hit.id &&
        timeMs - lastClick.time <= GESTURES.doubleClickMs;
      if (double) {
        env.dispatch('open');
        lastClick = null;
      }
      press = {
        id: hit.id,
        px,
        py,
        offX: felt === null ? 0 : hit.x - felt.x,
        offZ: felt === null ? 0 : hit.z - felt.z,
        dragging: false,
        opened: double,
      };
      if (!double) lastClick = { id: hit.id, time: timeMs };
    },
    move(px, py) {
      if (press === null) return;
      if (!press.dragging) {
        const moved = Math.hypot(px - press.px, py - press.py);
        if (press.opened || moved <= GESTURES.dragThresholdPx) return;
        press.dragging = true;
        lastClick = null;
        env.dispatch({ kind: 'grab', id: press.id });
      }
      aim(px, py, press.offX, press.offZ);
    },
    up() {
      if (press !== null && press.dragging) env.dispatch('drop');
      press = null;
    },
    rightClick(px, py) {
      const hit = env.pick(px, py);
      if (hit === null) return;
      env.dispatch({ kind: 'select', id: hit.id });
      env.dispatch('shake');
    },
    abort() {
      if (press !== null && press.dragging) env.dispatch('cancel');
      press = null;
    },
  };
}
