// Plongée de la caméra vers la poupée posée, à chaque couche (fiche §R2.2). Translation seulement, aucune rotation
// du cadre : la caméra avance sur la droite qui la relie au centre de la poupée et vise un point qui s'en rapproche.
// Lit l'état du jeu, ne le modifie jamais. Réglages dans data/graphics.ts (CAMERA, CAMERA_DIVE).
import type { PerspectiveCamera } from 'three';
import { dollHeight } from '../core/doll.ts';
import { openingTimeline, phaseTime, ticksFor, type Game } from '../core/game.ts';
import { BOARD } from '../data/board.ts';
import { CAMERA, CAMERA_DIVE } from '../data/graphics.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';

export interface CameraDive {
  /** Place la caméra pour l'image à dessiner (`alpha` = fraction de tick écoulée). */
  update(game: Game, alpha: number): void;
  /** Place la caméra à une couche (réelle, ≥ 1) donnée ; sert aux mesures. */
  setLayer(layer: number): void;
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

/** Accélération puis ralentissement. */
function easeInOut(u: number): number {
  return u * u * (3 - 2 * u);
}

export function createCameraDive(camera: PerspectiveCamera): CameraDive {
  const [px, py, pz] = CAMERA.position;
  const [tx, ty, tz] = CAMERA.target;

  /** Couche d'arrivée de la caméra en dehors d'un mouvement : celle de la dernière poupée posée. */
  let rest = 1;
  /** Retour à la couche 1 : instant de départ (s de jeu) et couche de départ ; null si pas de retour en cours. */
  let returnStart: number | null = null;
  let returnFrom = 1;

  function setLayer(layer: number): void {
    const k = CAMERA_DIVE.perLayer ** (layer - 1);
    // Centre de la poupée posée de cette couche : dessus du socle + demi-hauteur.
    const cx = BOARD.pedestal.x;
    const cy = BOARD.pedestal.height + dollHeight(layer) / 2;
    camera.position.set(cx + (px - cx) * k, cy + (py - cy) * k, 0 + (pz - 0) * k);
    camera.lookAt(tx + (cx - tx) * (1 - k), ty + (cy - ty) * (1 - k), tz + (0 - tz) * (1 - k));
  }

  function update(game: Game, alpha: number): void {
    const time = (game.tick + alpha) / TICKS_PER_SECOND;
    const phase = game.phase;
    let layer = rest;
    switch (phase.kind) {
      case 'choice':
        rest = layer = phase.slot.doll.layer;
        returnStart = null;
        break;
      case 'selling':
        rest = layer = phase.slot.doll.layer;
        returnStart = null;
        break;
      case 'opening': {
        const d = phase.slot.doll.layer;
        rest = layer = d;
        returnStart = null;
        if (phase.slot.doll.content.kind === 'doll') {
          // Dès le début de la révélation, la caméra avance vers la poupée intérieure (même progression que la phase).
          const tl = openingTimeline('doll');
          const u =
            (phaseTime(phase, alpha) - tl.shake - tl.split) / ticksFor(CAMERA_DIVE.inSeconds);
          layer = d + easeInOut(clamp01(u));
        }
        break;
      }
      case 'arriving':
      case 'idle': {
        // Livraison suivante ou socle vide : retour à la couche 1.
        if (returnStart === null) {
          returnStart = time;
          returnFrom = rest;
        }
        const u = clamp01((time - returnStart) / CAMERA_DIVE.outSeconds);
        layer = 1 + (returnFrom - 1) * (1 - easeInOut(u));
        break;
      }
    }
    setLayer(layer);
  }

  return { update, setLayer };
}
