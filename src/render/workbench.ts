// L'établi vu par la souris : projection du curseur sur le feutre et choix de la poupée sous le curseur.
// Lit l'état et la caméra, ne modifie rien. Les formes viennent de data/board.ts, data/graphics.ts et data/workbench.ts.
import { Vector3, type PerspectiveCamera } from 'three';
import { dollHeight } from '../core/doll.ts';
import { isGrande, type Game } from '../core/game.ts';
import { BOARD, DOLL_PROFILE, WORKBENCH_LOOK } from '../data/board.ts';
import { GRANDE_VISUAL } from '../data/graphics.ts';
import { VITRINE_CASES, VITRINE_LOOK } from '../data/workbench.ts';

/** Zone d'affichage de la scène dans la page (pixels). */
export interface ViewRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const ground = BOARD.pedestal.height;
/** Plan horizontal que le curseur vise (à mi-hauteur d'une poupée). */
const grabY = ground + WORKBENCH_LOOK.grabPlane;
/** Rayon maximal du profil de la poupée (son ventre), en hauteur de poupée. */
export const DOLL_MAX_RADIUS = Math.max(...DOLL_PROFILE.map(([r]) => r));
const tmp = new Vector3();
const tmp2 = new Vector3();

function ndcOfPixel(rect: ViewRect, px: number, py: number): [number, number] {
  return [((px - rect.left) / rect.width) * 2 - 1, 1 - ((py - rect.top) / rect.height) * 2];
}

/** Le point du plan horizontal d'altitude `y` que le curseur vise, ou null s'il vise au-dessus de l'horizon. */
function planeAt(
  camera: PerspectiveCamera,
  rect: ViewRect,
  px: number,
  py: number,
  y: number,
): { x: number; z: number } | null {
  camera.updateMatrixWorld();
  const [nx, ny] = ndcOfPixel(rect, px, py);
  tmp.set(nx, ny, 0.5).unproject(camera);
  const origin = camera.position;
  const dy = tmp.y - origin.y;
  if (dy >= 0) return null;
  const k = (y - origin.y) / dy;
  return { x: origin.x + (tmp.x - origin.x) * k, z: origin.z + (tmp.z - origin.z) * k };
}

/** Le point du feutre (plan de saisie, à mi-hauteur d'une poupée) que le curseur vise, ou null s'il vise au-dessus de l'horizon. */
export function feltAt(
  camera: PerspectiveCamera,
  rect: ViewRect,
  px: number,
  py: number,
): { x: number; z: number } | null {
  return planeAt(camera, rect, px, py, grabY);
}

/** Le point du sol des cases de la vitrine (dessus de leur disque) que le curseur vise : il désigne la case visée. */
export function caseGroundAt(
  camera: PerspectiveCamera,
  rect: ViewRect,
  px: number,
  py: number,
): { x: number; z: number } | null {
  return planeAt(camera, rect, px, py, VITRINE_LOOK.disc);
}

/**
 * Hauteur (unités de la scène) de la miniature de la case `index` (0 à 4) : celle qui la montre à `VITRINE_LOOK.screenHeight` de la
 * hauteur de la fenêtre avec la caméra de cette image (la caméra se rapproche aux couches profondes). Repli : `VITRINE_LOOK.dollHeight`.
 */
export function vitrineDollHeight(camera: PerspectiveCamera, index: number): number {
  const c = VITRINE_CASES[index];
  if (c === undefined) return VITRINE_LOOK.dollHeight;
  camera.updateMatrixWorld();
  tmp.set(c.x, VITRINE_LOOK.disc, c.z).project(camera);
  const footY = tmp.y;
  tmp.set(c.x, VITRINE_LOOK.disc + 1, c.z).project(camera);
  const unit = Math.abs(tmp.y - footY) / 2; // part de la hauteur de la fenêtre que prend une unité de la scène
  return unit > 0 ? VITRINE_LOOK.screenHeight / unit : VITRINE_LOOK.dollHeight;
}

/** Pixels d'un point de la scène. */
function toPixel(
  camera: PerspectiveCamera,
  rect: ViewRect,
  x: number,
  y: number,
  z: number,
): { px: number; py: number } {
  tmp2.set(x, y, z).project(camera);
  return {
    px: rect.left + (tmp2.x * 0.5 + 0.5) * rect.width,
    py: rect.top + (0.5 - tmp2.y * 0.5) * rect.height,
  };
}

/**
 * La poupée posée sous le curseur : le rectangle qu'elle occupe à l'écran (pied, tête, largeur du ventre). Si plusieurs se
 * recouvrent, la plus proche de la caméra l'emporte. Une poupée qui sort de sa chaîne se vise aussi (un double-clic devient un appui retenu), mais ne se saisit pas.
 */
export function pickPlaced(
  game: Game,
  camera: PerspectiveCamera,
  rect: ViewRect,
  px: number,
  py: number,
): { id: number; x: number; z: number } | null {
  camera.updateMatrixWorld();
  let best: { id: number; x: number; z: number } | null = null;
  for (const placed of game.table) {
    const height =
      dollHeight(placed.slot.doll.layer) * (isGrande(placed.slot) ? GRANDE_VISUAL.scale : 1);
    const foot = toPixel(camera, rect, placed.x, ground, placed.z);
    const head = toPixel(camera, rect, placed.x, ground + height, placed.z);
    const side = toPixel(
      camera,
      rect,
      placed.x + DOLL_MAX_RADIUS * height,
      ground + height * 0.3,
      placed.z,
    );
    const halfWidth = Math.abs(side.px - foot.px);
    const inside =
      px >= foot.px - halfWidth &&
      px <= foot.px + halfWidth &&
      py >= Math.min(foot.py, head.py) &&
      py <= Math.max(foot.py, head.py);
    if (!inside) continue;
    if (best === null || placed.z >= best.z) best = { id: placed.id, x: placed.x, z: placed.z };
  }
  return best;
}

/**
 * La case de la vitrine (nœud V1) dont la Superbe est sous le curseur, si c'est celle que le collectionneur demande (`layer`,
 * 1 à 5) : renvoie `layer`, sinon null. Le rectangle est celui de la miniature rangée (pied, tête, largeur du ventre).
 */
export function pickCedableCase(
  camera: PerspectiveCamera,
  rect: ViewRect,
  layer: number,
  px: number,
  py: number,
): number | null {
  const c = VITRINE_CASES[layer - 1];
  if (c === undefined) return null;
  camera.updateMatrixWorld();
  const h = vitrineDollHeight(camera, layer - 1);
  const foot = toPixel(camera, rect, c.x, VITRINE_LOOK.disc, c.z);
  const head = toPixel(camera, rect, c.x, VITRINE_LOOK.disc + h, c.z);
  const side = toPixel(camera, rect, c.x + VITRINE_LOOK.radius, VITRINE_LOOK.disc, c.z);
  const halfWidth = Math.abs(side.px - foot.px);
  const inside =
    px >= foot.px - halfWidth &&
    px <= foot.px + halfWidth &&
    py >= Math.min(foot.py, head.py) &&
    py <= Math.max(foot.py, head.py);
  return inside ? layer : null;
}
