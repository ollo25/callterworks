// Plongée de la caméra vers la poupée posée, à chaque couche (fiche §R2.2). Translation seulement, aucune rotation
// du cadre : la caméra avance sur la droite qui la relie au centre de la poupée et vise un point qui s'en rapproche.
// Lit l'état du jeu, ne le modifie jamais. Réglages dans data/graphics.ts (CAMERA, CAMERA_DIVE).
import type { PerspectiveCamera } from 'three';
import { dollHeight } from '../core/doll.ts';
import {
  openingTimeline,
  owns,
  phaseTime,
  targetPlaced,
  ticksFor,
  type Game,
} from '../core/game.ts';
import { BOARD } from '../data/board.ts';
import { SOCLE } from '../data/workbench.ts';
import { CAMERA, CAMERA_DIVE } from '../data/graphics.ts';
import { VITRINE_ID } from '../data/tree.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';

export interface CameraDive {
  /** Place la caméra pour l'image à dessiner (`alpha` = fraction de tick écoulée). */
  update(game: Game, alpha: number): void;
  /** Place la caméra à une couche (réelle, ≥ 1) donnée, au socle ou à la place (cx, cz) ; sert aux mesures. */
  setLayer(layer: number, cx?: number, cz?: number): void;
}

/**
 * Facteur de distance de la caméra à cette couche (réelle, ≥ 1) quand la poupée est en (cx, cz) : `perLayer` par couche, mais
 * la plongée est d'autant plus faible que la poupée est loin du socle (voir `CAMERA_DIVE`). 1 à la couche 1. `vitrine` (0 à 1) :
 * part du réglage « avec la vitrine » (`CAMERA_DIVE.withVitrine`) : 0 sans le nœud V1, 1 avec.
 */
export function diveScale(layer: number, cx: number, cz: number, vitrine = 0): number {
  const away = Math.min(1, Math.hypot(cx - SOCLE.x, cz - SOCLE.z) / CAMERA_DIVE.offCenterRadius);
  const strength = 1 - CAMERA_DIVE.offCenterEase * away;
  const perLayer =
    CAMERA_DIVE.perLayer + (CAMERA_DIVE.withVitrine.perLayer - CAMERA_DIVE.perLayer) * vitrine;
  return perLayer ** ((layer - 1) * strength);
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

  /** Place où la poupée se joue (le socle, ou sa place sur le feutre) : la caméra plonge vers elle. */
  let at: { x: number; z: number } = { x: SOCLE.x, z: SOCLE.z };
  /** Part du réglage « avec la vitrine » (0 à 1) : monte doucement quand V1 est acheté. null avant la 1re image. */
  let vitrine: number | null = null;
  let lastTime = 0;

  function setLayer(layer: number, cx = at.x, cz = at.z): void {
    const mix = vitrine ?? 0;
    const k = diveScale(layer, cx, cz, mix);
    // Le point visé par la plongée : la poupée, décalée vers la vitrine (de plus en plus que la plongée avance).
    const ax = cx + CAMERA_DIVE.withVitrine.aimX * mix;
    const az = cz + CAMERA_DIVE.withVitrine.aimZ * mix;
    // Centre de la poupée posée de cette couche : dessus du socle + demi-hauteur.
    const cy = BOARD.pedestal.height + dollHeight(layer) / 2;
    camera.position.set(ax + (px - ax) * k, cy + (py - cy) * k, az + (pz - az) * k);
    camera.lookAt(tx + (ax - tx) * (1 - k), ty + (cy - ty) * (1 - k), tz + (az - tz) * (1 - k));
  }

  function update(game: Game, alpha: number): void {
    const time = (game.tick + alpha) / TICKS_PER_SECOND;
    const goal = owns(game, VITRINE_ID) ? 1 : 0;
    if (vitrine === null) vitrine = goal;
    else {
      const step = Math.max(0, time - lastTime) / CAMERA_DIVE.withVitrine.easeSeconds;
      vitrine = vitrine < goal ? Math.min(goal, vitrine + step) : Math.max(goal, vitrine - step);
    }
    lastTime = time;
    const phase = game.phase;
    const target = targetPlaced(game);
    let layer = rest;
    if (phase.kind === 'selling') {
      rest = layer = phase.slot.doll.layer;
      at = { x: phase.x, z: phase.z };
      returnStart = null;
    } else if (phase.kind === 'opening') {
      const d = phase.slot.doll.layer;
      rest = layer = d;
      at = { x: phase.x, z: phase.z };
      returnStart = null;
      if (phase.slot.doll.content.kind === 'doll') {
        // Dès le début de la révélation, la caméra avance vers la poupée intérieure (même progression que la phase).
        const tl = openingTimeline('doll');
        const u = (phaseTime(phase, alpha) - tl.shake - tl.split) / ticksFor(CAMERA_DIVE.inSeconds);
        layer = d + easeInOut(clamp01(u));
      }
    } else if (target !== null) {
      // Une poupée est posée : la caméra se tient à sa couche, vers sa place.
      rest = layer = target.slot.doll.layer;
      at = { x: target.x, z: target.z };
      returnStart = null;
    } else {
      // Socle vide : retour à la couche 1.
      if (returnStart === null) {
        returnStart = time;
        returnFrom = rest;
      }
      const u = clamp01((time - returnStart) / CAMERA_DIVE.outSeconds);
      layer = 1 + (returnFrom - 1) * (1 - easeInOut(u));
    }
    setLayer(layer);
  }

  return { update, setLayer };
}
