// Lueur du trésor : halo, rayons qui tournent et anneau d'impact, derrière la poupée. C'est le seul endroit du jeu qui
// utilise la couleur « rare » (réservée) ; au cœur, une lueur discrète monte pendant le tremblement quel que soit le
// contenu (le trésor est possible, et le joueur le voit), puis s'éteint si le cœur est vide ou ne donne que des pièces.
// Tout se calcule depuis le temps de phase : aucun état, aucun appel de rendu hors trésor et tremblement du cœur.
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import type { Content } from '../core/doll.ts';
import type { OpeningTimeline } from '../core/game.ts';
import { dollHeight } from '../core/doll.ts';
import { MAX_LAYER } from '../data/balance.ts';
import { BOARD } from '../data/board.ts';
import { ANTICIPATION, TREASURE_FX } from '../data/feel.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { clamp01 } from './grade.ts';
import { easeOut } from './openingFx.ts';

const SEGMENTS = 48;

export interface TreasureGlow {
  /** Place la lueur pour l'ouverture en cours ; `flash` = réglage d'accessibilité (0 = aucune lueur). */
  update(
    layer: number,
    content: Content,
    t: number,
    tl: OpeningTimeline,
    time: number,
    flash: number,
  ): void;
  hide(): void;
  dispose(): void;
}

/** Disque dont l'opacité va de `centerAlpha` au centre à 0 au bord (couleurs de sommet : blanc + alpha). */
function haloGeometry(): BufferGeometry {
  const positions: number[] = [0, 0, 0];
  const colors: number[] = [1, 1, 1, 1];
  for (let i = 0; i <= SEGMENTS; i++) {
    const a = (i / SEGMENTS) * Math.PI * 2;
    positions.push(Math.cos(a), Math.sin(a), 0);
    colors.push(1, 1, 1, 0);
  }
  const indices: number[] = [];
  for (let i = 1; i <= SEGMENTS; i++) indices.push(0, i, i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}

/** Éventail de rayons (un secteur sur deux), opaques au centre et transparents à la pointe. */
function raysGeometry(rays: number): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const width = Math.PI / rays;
  for (let r = 0; r < rays; r++) {
    const a = (r / rays) * Math.PI * 2;
    positions.push(0, 0, 0, Math.cos(a - width / 2), Math.sin(a - width / 2), 0);
    positions.push(Math.cos(a + width / 2), Math.sin(a + width / 2), 0);
    colors.push(1, 1, 1, 0.9, 1, 1, 1, 0, 1, 1, 1, 0);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  return geometry;
}

export function createTreasureGlow(
  scene: Scene,
  camera: PerspectiveCamera,
  rareColor: number,
): TreasureGlow {
  const group = new Group();
  group.visible = false;
  scene.add(group);

  const halo = haloGeometry();
  const rays = raysGeometry(TREASURE_FX.rays);
  const ring = new RingGeometry(0.9, 1, 64);
  const geometries = [halo, rays, ring];

  const make = (vertexColors: boolean): MeshBasicMaterial =>
    new MeshBasicMaterial({
      color: rareColor,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: DoubleSide,
      vertexColors,
    });
  const haloMaterial = make(true);
  const raysMaterial = make(true);
  const ringMaterial = make(false);
  const materials = [haloMaterial, raysMaterial, ringMaterial];

  const haloMesh = new Mesh(halo, haloMaterial);
  const raysMesh = new Mesh(rays, raysMaterial);
  const ringMesh = new Mesh(ring, ringMaterial);
  haloMesh.renderOrder = 1;
  raysMesh.renderOrder = 2;
  ringMesh.renderOrder = 3;
  group.add(haloMesh, raysMesh, ringMesh);

  const forward = new Vector3();

  function update(
    layer: number,
    content: Content,
    t: number,
    tl: OpeningTimeline,
    time: number,
    flash: number,
  ): void {
    const heart = layer === MAX_LAYER;
    const treasure = content.kind === 'treasure';
    let haloOpacity = 0;
    let raysOpacity = 0;
    let ringOpacity = 0;
    let ringU = 0;
    let pulse = 1;
    if (t < tl.shake) {
      if (heart) {
        const u = clamp01(t / tl.shake);
        haloOpacity = ANTICIPATION.coreTease * u * u;
      }
    } else {
      const seconds = (t - tl.shake) / TICKS_PER_SECOND;
      if (treasure) {
        const fadeIn = clamp01(seconds / TREASURE_FX.fadeIn);
        const fadeOut = clamp01((tl.total - t) / (TREASURE_FX.fadeOut * TICKS_PER_SECOND));
        pulse = 1 + TREASURE_FX.pulseShare * Math.sin(2 * Math.PI * TREASURE_FX.pulseHz * time);
        haloOpacity = TREASURE_FX.haloOpacity * fadeIn * fadeOut;
        raysOpacity = TREASURE_FX.raysOpacity * fadeIn * fadeOut;
        ringU = clamp01(seconds / TREASURE_FX.ringSeconds);
        ringOpacity = TREASURE_FX.ringOpacity * (1 - ringU);
      } else if (heart) {
        haloOpacity = ANTICIPATION.coreTease * Math.exp(-ANTICIPATION.coreTeaseCollapse * seconds);
      }
    }
    haloOpacity *= flash;
    raysOpacity *= flash;
    ringOpacity *= flash;
    const any = haloOpacity > 0.002 || raysOpacity > 0.002 || ringOpacity > 0.002;
    group.visible = any;
    if (!any) return;

    const height = dollHeight(layer);
    camera.updateMatrixWorld();
    group.quaternion.copy(camera.quaternion);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    group.position.set(BOARD.pedestal.x, BOARD.pedestal.height + height * 0.5, 0);
    group.position.addScaledVector(forward, TREASURE_FX.behind);

    haloMaterial.opacity = Math.min(1, haloOpacity);
    haloMesh.visible = haloOpacity > 0.002;
    haloMesh.scale.setScalar(Math.max(0.001, height * TREASURE_FX.haloRadius * pulse));

    raysMaterial.opacity = Math.min(1, raysOpacity);
    raysMesh.visible = raysOpacity > 0.002;
    raysMesh.scale.setScalar(Math.max(0.001, height * TREASURE_FX.raysRadius));
    raysMesh.rotation.z = time * TREASURE_FX.raysSpin;

    ringMaterial.opacity = Math.min(1, ringOpacity);
    ringMesh.visible = ringOpacity > 0.002;
    ringMesh.scale.setScalar(Math.max(0.001, height * TREASURE_FX.ringRadius * easeOut(ringU)));
  }

  return {
    update,
    hide(): void {
      group.visible = false;
    },
    dispose(): void {
      scene.remove(group);
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
