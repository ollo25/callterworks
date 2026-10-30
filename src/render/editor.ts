// Vue d'édition d'un étage : caméra de dessus, case survolée, aperçu de la pièce, poser / tourner /
// supprimer via core/edit.ts. Étage impair (tourné de 180° à l'affichage) : la caméra tourne aussi de
// 180°, le joueur voit donc sa grille dans le même sens que dans GameState (nord en haut de l'écran).
import * as THREE from 'three';
import { MECHANISMS, type MechanismId } from '../data/mechanisms.ts';
import {
  canPlace,
  isBuyable,
  mechanismAt,
  mirrorMechanism,
  placeMechanism,
  previewPlacement,
  removeMechanism,
  rotateMechanism,
  type EditResult,
} from '../core/edit.ts';
import type { GameState, Rotation } from '../core/state.ts';
import type { Action } from '../input/actions.ts';
import { cellPoint, floorFlipped, floorLevel, worldToCell } from './path.ts';
import type { Scene3D } from './scene.ts';
import { floorOfHit, ghostObject, setBreakMarkEdit, type TowerView } from './tower.ts';

/** Marge autour de la grille dans le cadrage de dessus, en cases. */
const FRAME_MARGIN = 0.6;
/** Largeur réservée à droite pour la colonne du HUD et du panneau d'édition (.hud-shop, .edit-panel,
 * index.html), en px. */
export const PANEL_RESERVE_PX = 350;
/** Hauteur réservée en haut pour le HUD (barre du haut ≈ 76 px + 8 px minimum d'écart + marge), en px. */
export const TOP_RESERVE_PX = 96;
/** Tout ce qui dépasse le sol de l'étage de plus de ceci (étages du dessus) est coupé. */
const CLIP_ABOVE = 1;
/** Tout ce qui est sous le sol de plus de ceci (étages du dessous) est coupé. */
const CLIP_BELOW = 0.5;
const HOVER_HEIGHT = 0.01;
const COLOR = { ok: 0x58c46a, occupied: 0xe0e0e0, refused: 0xd9534f };

const PALETTE: readonly MechanismId[] = (Object.keys(MECHANISMS) as MechanismId[]).filter(
  isBuyable,
);

interface SavedCamera {
  position: THREE.Vector3;
  target: THREE.Vector3;
  up: THREE.Vector3;
  near: number;
  far: number;
}

export class FloorEditor {
  readonly palette = PALETTE;
  /** Étage édité, null = vue 3D. */
  floor: number | null = null;
  slot = 0;
  rotation: Rotation = 0;
  /** Miroir demandé pour la prochaine pose (touche T). */
  mirror = false;
  /** Résultat de la dernière commande (affiché par l'interface). */
  lastResult: EditResult | null = null;

  private pointer: { x: number; y: number } | null = null;
  private hover: { x: number; y: number } | null = null;
  private saved: SavedCamera | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly highlight: THREE.Mesh;
  private readonly highlightMat: THREE.MeshBasicMaterial;
  private readonly ghostMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  private ghost: THREE.Group | null = null;
  private ghostKey = '';
  /** Mémo de previewRotation : recalculé seulement si la case, la pièce ou l'étage change. */
  private previewKey = '';
  private previewValue: { rotation: Rotation; mirror: boolean } = {
    rotation: 0,
    mirror: false,
  };
  /** Incrémenté à chaque modification réussie (invalide le mémo). */
  private editVersion = 0;

  constructor(
    private readonly s: Scene3D,
    private readonly state: GameState,
    private readonly tower: () => TowerView,
    /** Appelé après toute modification réussie d'un étage. */
    private readonly onChange: () => void,
  ) {
    this.highlightMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.highlight = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      this.highlightMat,
    );
    this.highlight.visible = false;
    s.scene.add(this.highlight);
  }

  get selected(): MechanismId | undefined {
    return this.palette[this.slot];
  }

  /** Case survolée (vue d'édition). */
  get hovered(): { x: number; y: number } | null {
    return this.hover;
  }

  setPointer(ndc: { x: number; y: number } | null): void {
    this.pointer = ndc;
  }

  handle(action: Action): void {
    if (this.floor === null) {
      if (action.type === 'select') this.trySelectFloor();
      return;
    }
    const f = this.floor;
    const cell = this.hover;
    let result: EditResult | null = null;
    switch (action.type) {
      case 'exitEdit':
        this.exit();
        return;
      case 'selectMechanism':
        if (action.slot < this.palette.length) this.slot = action.slot;
        return;
      case 'select': {
        const id = this.selected;
        if (cell !== null && id !== undefined) {
          result = placeMechanism(this.state, f, cell.x, cell.y, id, this.rotation, this.mirror);
        }
        break;
      }
      case 'rotate': {
        const floor = this.state.floors[f];
        if (
          cell !== null &&
          floor !== undefined &&
          mechanismAt(floor, cell.x, cell.y) !== undefined
        ) {
          result = rotateMechanism(this.state, f, cell.x, cell.y);
        } else {
          this.rotation = ((this.rotation + 1) % 4) as Rotation;
        }
        break;
      }
      case 'mirror': {
        const floor = this.state.floors[f];
        if (
          cell !== null &&
          floor !== undefined &&
          mechanismAt(floor, cell.x, cell.y) !== undefined
        ) {
          result = mirrorMechanism(this.state, f, cell.x, cell.y);
        } else {
          this.mirror = !this.mirror;
        }
        break;
      }
      case 'remove':
        if (cell !== null) result = removeMechanism(this.state, f, cell.x, cell.y);
        break;
    }
    if (result === null) return;
    this.lastResult = result;
    if (result === 'ok') {
      this.editVersion++;
      this.onChange();
    }
  }

  /** À appeler à chaque image : caméra (suit le redimensionnement), case survolée, aperçu. */
  update(): void {
    const f = this.floor;
    const floor = f === null ? undefined : this.state.floors[f];
    if (f === null || floor === undefined) {
      this.highlight.visible = false;
      if (this.ghost !== null) this.ghost.visible = false;
      return;
    }
    this.placeCamera(f, floor.size);
    this.hover = this.cellUnderPointer(f, floor.size);
    const cell = this.hover;
    if (cell === null) {
      this.highlight.visible = false;
      if (this.ghost !== null) this.ghost.visible = false;
      return;
    }
    const p = cellPoint(f, floor.size, cell.x, cell.y);
    const occupied = mechanismAt(floor, cell.x, cell.y) !== undefined;
    const id = this.selected;
    const can = id === undefined ? 'notPlaceable' : canPlace(this.state, f, cell.x, cell.y, id);
    this.highlightMat.color.setHex(
      occupied ? COLOR.occupied : can === 'ok' ? COLOR.ok : COLOR.refused,
    );
    this.highlight.position.set(p.x, p.y + HOVER_HEIGHT, p.z);
    this.highlight.visible = true;

    const ghost =
      id === undefined || occupied ? null : this.ghostFor(id, f, this.previewFor(id, f, cell));
    if (this.ghost !== null) this.ghost.visible = false;
    if (ghost !== null) {
      ghost.position.set(p.x, p.y, p.z);
      ghost.visible = true;
    }
  }

  private previewFor(
    id: MechanismId,
    f: number,
    cell: { x: number; y: number },
  ): { rotation: Rotation; mirror: boolean } {
    const key = `${f}/${cell.x},${cell.y}/${id}/${this.rotation}/${this.mirror}/${this.editVersion}`;
    if (key !== this.previewKey) {
      this.previewKey = key;
      this.previewValue = previewPlacement(
        this.state,
        f,
        cell.x,
        cell.y,
        id,
        this.rotation,
        this.mirror,
      );
    }
    return this.previewValue;
  }

  private ghostFor(
    id: MechanismId,
    f: number,
    { rotation, mirror }: { rotation: Rotation; mirror: boolean },
  ): THREE.Group {
    const key = `${id}/${rotation}/${mirror}/${floorFlipped(f)}`;
    if (this.ghost === null || this.ghostKey !== key) {
      if (this.ghost !== null) this.s.scene.remove(this.ghost);
      this.ghost = ghostObject(id, rotation, f, this.ghostMat, mirror);
      this.ghostKey = key;
      this.s.scene.add(this.ghost);
    }
    return this.ghost;
  }

  private trySelectFloor(): void {
    if (this.pointer === null) return;
    this.raycaster.setFromCamera(new THREE.Vector2(this.pointer.x, this.pointer.y), this.s.camera);
    for (const hit of this.raycaster.intersectObject(this.tower().group, true)) {
      const f = floorOfHit(hit);
      if (f !== null) {
        this.enter(f);
        return;
      }
    }
  }

  private enter(f: number): void {
    const { camera, controls } = this.s;
    this.saved = {
      position: camera.position.clone(),
      target: controls.target.clone(),
      up: camera.up.clone(),
      near: camera.near,
      far: camera.far,
    };
    controls.enabled = false;
    this.floor = f;
    this.lastResult = null;
    setBreakMarkEdit(true);
  }

  exit(): void {
    const { camera, controls } = this.s;
    const saved = this.saved;
    if (saved !== null) {
      camera.position.copy(saved.position);
      camera.up.copy(saved.up);
      camera.near = saved.near;
      camera.far = saved.far;
      camera.updateProjectionMatrix();
      controls.target.copy(saved.target);
    }
    this.saved = null;
    this.floor = null;
    setBreakMarkEdit(false);
    this.hover = null;
    this.lastResult = null;
    controls.enabled = true;
    controls.update();
  }

  private placeCamera(f: number, size: number): void {
    const { camera } = this.s;
    const level = floorLevel(f);
    const half = size / 2 + FRAME_MARGIN;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const el = this.s.renderer.domElement;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    // La grille tient dans la hauteur et dans la largeur laissée libre par la colonne de droite.
    const freeW = Math.max(w / 2, w - PANEL_RESERVE_PX);
    const freeH = Math.max(h / 2, h - TOP_RESERVE_PX);
    const d = Math.max((half * h) / (tan * freeH), (half * h) / (tan * freeW));
    // Décalage de la caméra vers la droite de l'écran : la grille se centre dans la zone libre.
    const shift = (((w - freeW) / 2) * 2 * d * tan) / h;
    // Idem vers le bas : la grille laisse la place du HUD en haut.
    const shiftV = (((h - freeH) / 2) * 2 * d * tan) / h;
    const right = floorFlipped(f) ? -1 : 1;
    // Nord de la grille (−y local) en haut de l'écran : −z monde, ou +z si l'étage est tourné.
    camera.up.set(0, 0, -right);
    camera.position.set(right * shift, level + d, -right * shiftV);
    camera.lookAt(right * shift, level, -right * shiftV);
    const near = d - CLIP_ABOVE;
    const far = d + CLIP_BELOW;
    if (camera.near !== near || camera.far !== far) {
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
  }

  private cellUnderPointer(f: number, size: number): { x: number; y: number } | null {
    if (this.pointer === null) return null;
    this.raycaster.setFromCamera(new THREE.Vector2(this.pointer.x, this.pointer.y), this.s.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorLevel(f));
    const hit = this.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    return hit === null ? null : worldToCell(f, size, hit.x, hit.z);
  }
}
