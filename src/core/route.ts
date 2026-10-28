// Compilation d'un étage : suit la bille de l'entrée à la sortie (fonction pure, sans économie).
// Repère : x de 0 à size−1 d'ouest en est, y de 0 à size−1 du nord au sud.
// Entrée : la bille entre dans (mid, size−1) par son côté S. Sortie : elle quitte (mid, 0) par son côté N.
import { PIECES, type Dir, type PieceEffect, type PieceId } from '../data/pieces.ts';
import type { Floor, PlacedPiece, Rotation } from './state.ts';

export interface RouteStep {
  x: number;
  y: number;
  pieceId: PieceId;
  effects: readonly PieceEffect[];
  /** Pièce réversible traversée de sa sortie vers son entrée (la flèche affichée doit être inversée). */
  reversed: boolean;
}

export interface Route {
  /** true seulement si la bille quitte la case de sortie par le côté N. */
  complete: boolean;
  /** Cases traversées, dans l'ordre. Longueur du trajet = steps.length. */
  steps: RouteStep[];
  /** Circuit cassé : où la bille quitte la piste. null si complete. */
  fall: RouteFall | null;
}

/** Bord de cassure : la bille n'a pas pu entrer dans la case (x, y) (parfois hors grille) par le côté
 * `side`. Sans aucune case parcourue : case d'entrée, côté S. */
export interface RouteFall {
  x: number;
  y: number;
  side: Dir;
}

/** Quart de tour horaire : N → E → S → W → N. */
const CLOCKWISE_NEXT: Record<Dir, Dir> = { N: 'E', E: 'S', S: 'W', W: 'N' };

export const OPPOSITE: Record<Dir, Dir> = { N: 'S', E: 'W', S: 'N', W: 'E' };

export const DELTA: Record<Dir, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export function rotateDir(dir: Dir, rotation: Rotation): Dir {
  let d = dir;
  for (let i = 0; i < rotation; i++) d = CLOCKWISE_NEXT[d];
  return d;
}

/** Côté par lequel la bille ressort si elle arrive par `arrival`, ou null si la pièce ne l'accepte pas. */
export function exitSide(placed: PlacedPiece, arrival: Dir): Dir | null {
  const piece = PIECES[placed.pieceId];
  if (piece.exit === null) return null;
  const entry = rotateDir(piece.entry, placed.rotation);
  const exit = rotateDir(piece.exit, placed.rotation);
  if (arrival === entry) return exit;
  if (piece.reversible && arrival === exit) return entry;
  return null;
}

/** `start` : départ ailleurs qu'à l'entrée de l'étage (ex. : tester si une pièce mène à la sortie). */
export function compileFloor(floor: Floor, start?: { x: number; y: number; arrival: Dir }): Route {
  const { size } = floor;
  const mid = Math.floor(size / 2);
  const byCell = new Map<string, PlacedPiece>();
  for (const p of floor.pieces) byCell.set(`${p.x},${p.y}`, p);

  const steps: RouteStep[] = [];
  const visited = new Set<string>();
  let x = start?.x ?? mid;
  let y = start?.y ?? size - 1;
  let arrival: Dir = start?.arrival ?? 'S';

  for (;;) {
    const key = `${x},${y}`;
    const placed = byCell.get(key);
    const broken = (): Route => ({ complete: false, steps, fall: { x, y, side: arrival } });
    if (placed === undefined || visited.has(key)) return broken();
    const piece = PIECES[placed.pieceId];
    if (!piece.placeable) return broken();
    const out = exitSide(placed, arrival);
    if (out === null) return broken();

    visited.add(key);
    steps.push({
      x,
      y,
      pieceId: placed.pieceId,
      effects: piece.effects,
      reversed: arrival !== rotateDir(piece.entry, placed.rotation),
    });

    if (x === mid && y === 0 && out === 'N') return { complete: true, steps, fall: null };
    const nx = x + DELTA[out].dx;
    const ny = y + DELTA[out].dy;
    x = nx;
    y = ny;
    arrival = OPPOSITE[out];
    // Sortie de la grille ailleurs qu'à la sortie de l'étage : la case est comptée, puis la bille tombe
    // au bord de la grille (case hors grille dans `fall`).
    if (nx < 0 || nx >= size || ny < 0 || ny >= size) return broken();
  }
}
