// Plateau en formes grises : socle, tapis, poupées (file, socle), pièces. Lit l'état du jeu, ne le modifie jamais.
// Les poses se calculent à chaque image depuis (phase, ticks écoulés + alpha) : rien n'est mémorisé du jeu.
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  Object3D,
  Vector2,
  Vector3,
  type BufferGeometry,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import { BOARD, COIN, DOLL_CUT, DOLL_PROFILE, SEGMENTS } from '../data/board.ts';
import { DELIVERY } from '../data/balance.ts';
import { AMPLITUDES } from '../data/feel.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import { dollHeight, type Doll } from '../core/doll.ts';
import {
  approachingDoll,
  openingTimeline,
  phaseTime,
  ticksFor,
  type Game,
  type Slot,
} from '../core/game.ts';
import { DURATIONS } from '../data/feel.ts';
import { createDollGeometries, type DollGeometries } from './dollGeometry.ts';
import type { StyleKit } from './styleKit.ts';

export interface Board {
  /** Place les objets selon l'état du jeu ; `alpha` = fraction de tick écoulée (interpolation). */
  update(game: Game, alpha: number): void;
  /** Libère géométries, matériaux et objets de la scène. */
  dispose(): void;
}

interface DollView {
  readonly root: Group;
  readonly lowerGroup: Group;
  readonly upperPivot: Group;
  readonly dots: Mesh;
  key: string;
  stamp: number;
}

/** Position horizontale lissée d'une poupée qui glisse vers sa place. */
interface Travel {
  x: number;
  stamp: number;
}

const DEG = Math.PI / 180;
const TOP = BOARD.pedestal.height;
/** Angle d'or (radians) : constante mathématique qui répartit les pièces sans recouvrement. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}
function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u);
}

export function createBoard(scene: Scene, camera: PerspectiveCamera, kit: StyleKit): Board {
  const group = new Group();
  scene.add(group);

  const { doll: dollStyle } = kit.style;
  const geometries: DollGeometries = createDollGeometries(
    dollStyle.profile ?? DOLL_PROFILE,
    dollStyle.beads,
  );
  const ownGeometries: BufferGeometry[] = [];

  // Socle : cylindre, ou disque au bord arrondi si le style le demande.
  const bevel = kit.style.pedestalBevel;
  const { radius, height } = BOARD.pedestal;
  const pedestalGeometry: BufferGeometry =
    bevel > 0
      ? new LatheGeometry(
          [
            new Vector2(0, 0),
            new Vector2(radius - bevel, 0),
            new Vector2(radius, bevel),
            new Vector2(radius, height - bevel),
            new Vector2(radius - bevel, height),
            new Vector2(0, height),
          ],
          SEGMENTS.pedestal,
        )
      : new CylinderGeometry(radius, radius, height, SEGMENTS.pedestal);
  ownGeometries.push(pedestalGeometry);
  const pedestal = new Mesh(pedestalGeometry, kit.pedestal);
  // Le cylindre est centré ; le disque arrondi part de y = 0.
  pedestal.position.set(BOARD.pedestal.x, bevel > 0 ? 0 : height / 2, 0);
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const beltWidth = BOARD.belt.xMax - BOARD.belt.xMin;
  const beltGeometry = new BoxGeometry(beltWidth, BOARD.belt.height, BOARD.belt.depth);
  ownGeometries.push(beltGeometry);
  const belt = new Mesh(beltGeometry, kit.belt);
  belt.position.set((BOARD.belt.xMin + BOARD.belt.xMax) / 2, BOARD.belt.height / 2, 0);
  belt.receiveShadow = true;
  group.add(belt);

  // Contour du décor (coques inversées agrandies), si le style en a un.
  const outline = dollStyle.outline;
  if (kit.worldOutline !== null && outline !== null) {
    const t = outline.worldThickness;
    const hullPedestal = new CylinderGeometry(
      radius + t,
      radius + t,
      height + t,
      SEGMENTS.pedestal,
    );
    const hullBelt = new BoxGeometry(
      beltWidth + t * 2,
      BOARD.belt.height + t,
      BOARD.belt.depth + t * 2,
    );
    ownGeometries.push(hullPedestal, hullBelt);
    const pedestalHull = new Mesh(hullPedestal, kit.worldOutline);
    // Le dessus reste au ras du décor : le trait n'entoure que les côtés.
    pedestalHull.position.set(BOARD.pedestal.x, (height - t) / 2, 0);
    const beltHull = new Mesh(hullBelt, kit.worldOutline);
    beltHull.position.copy(belt.position);
    beltHull.position.y -= t / 2;
    group.add(pedestalHull, beltHull);
  }

  const coinGeometry = new CylinderGeometry(
    COIN.radius,
    COIN.radius,
    COIN.thickness,
    SEGMENTS.coin,
  );
  const coins = new InstancedMesh(
    coinGeometry,
    kit.coin,
    Math.max(AMPLITUDES.maxCoins, AMPLITUDES.maxTreasureCoins),
  );
  coins.castShadow = true;
  coins.frustumCulled = false;
  coins.count = 0;
  group.add(coins);

  // Poupées : une réserve d'objets réutilisés (jamais de création pendant le jeu une fois la réserve remplie).
  const active = new Map<string, DollView>();
  const free: DollView[] = [];
  const allViews: DollView[] = [];
  const travels = new Map<number, Travel>();
  const approachCache: { index: number; doll: Doll | null } = { index: -1, doll: null };
  let frame = 0;
  let lastTime = 0;

  function createView(): DollView {
    const root = new Group();
    const lowerGroup = new Group();
    const lower = new Mesh(geometries.lower, kit.doll);
    lower.castShadow = true;
    lower.receiveShadow = true;
    const dots = new Mesh(geometries.dots[0], kit.dot);

    lowerGroup.add(lower, dots);
    const upperPivot = new Group();
    const upper = new Mesh(geometries.upper, kit.doll);
    upper.castShadow = true;
    upper.receiveShadow = true;
    upperPivot.add(upper);
    if (kit.dollOutline !== null) {
      lowerGroup.add(new Mesh(geometries.lower, kit.dollOutline));
      upperPivot.add(new Mesh(geometries.upper, kit.dollOutline));
    }
    if (geometries.beads !== null) {
      const beads = new Mesh(geometries.beads, kit.bead);
      beads.castShadow = true;
      upperPivot.add(beads);
    }
    root.add(lowerGroup, upperPivot);
    group.add(root);
    const view: DollView = { root, lowerGroup, upperPivot, dots, key: '', stamp: 0 };
    allViews.push(view);
    return view;
  }

  function resetView(view: DollView, note: number): void {
    view.root.position.set(0, TOP, 0);
    view.root.rotation.set(0, 0, 0);
    view.root.scale.setScalar(1);
    view.lowerGroup.position.set(0, 0, 0);
    view.lowerGroup.scale.setScalar(1);
    view.upperPivot.position.set(0, DOLL_CUT, 0);
    view.upperPivot.rotation.set(0, 0, 0);
    view.upperPivot.scale.setScalar(1);
    const ringGeometry = geometries.dots[note - 1];
    if (ringGeometry !== undefined) view.dots.geometry = ringGeometry;
  }

  /** La vue de la poupée `key` (créée ou reprise de la réserve), marquée « utilisée » à cette image. */
  function acquire(key: string, note: number): DollView {
    let view = active.get(key);
    if (view === undefined) {
      view = free.pop() ?? createView();
      view.key = key;
      resetView(view, note);
      view.root.visible = true;
      active.set(key, view);
    }
    view.stamp = frame;
    return view;
  }

  function releaseStale(): void {
    for (const [key, view] of active) {
      if (view.stamp === frame) continue;
      view.root.visible = false;
      active.delete(key);
      free.push(view);
    }
    for (const [index, travel] of travels) if (travel.stamp !== frame) travels.delete(index);
  }

  function slotKey(slot: Slot): string {
    return `${slot.index}:${slot.doll.layer}`;
  }

  function setBase(view: DollView, x: number, layer: number, scale = 1, roll = 0): void {
    view.root.position.x = x;
    view.root.position.y = TOP;
    view.root.scale.setScalar(dollHeight(layer) * scale);
    view.root.rotation.z = roll;
  }

  /** Poupée de couche 1 qui glisse vers `targetX` (file et arrivée sur le socle). */
  function travel(slot: Slot, targetX: number, dt: number): void {
    let t = travels.get(slot.index);
    if (t === undefined) {
      t = { x: BOARD.spawnX, stamp: frame };
      travels.set(slot.index, t);
    }
    t.x += (targetX - t.x) * (1 - Math.exp(-AMPLITUDES.slideRate * dt));
    t.stamp = frame;
    setBase(acquire(slotKey(slot), slot.doll.note), t.x, slot.doll.layer);
  }

  const dummy = new Object3D();
  const target = new Vector3();

  /** Point du plan z = 0 visé par le vol des pièces (le compteur, en coordonnées d'écran). */
  function coinTarget(): Vector3 {
    camera.updateMatrixWorld();
    target.set(COIN.targetNdc[0], COIN.targetNdc[1], 0.5).unproject(camera);
    const dirZ = target.z - camera.position.z;
    const k = dirZ === 0 ? 0 : -camera.position.z / dirZ;
    return target.set(
      camera.position.x + (target.x - camera.position.x) * k,
      camera.position.y + (target.y - camera.position.y) * k,
      0,
    );
  }

  /**
   * Place les disques en vagues décalées de `gap` ticks. `since` = ticks écoulés depuis le début de la révélation.
   * Chaque disque jaillit pendant `reveal` ticks, puis vole au compteur pendant `flightLength` ticks.
   */
  function placeCoins(
    count: number,
    outerLayer: number,
    since: number,
    waves: number,
    gap: number,
    reveal: number,
    flightLength: number,
  ): void {
    const aim = coinTarget();
    const startY = TOP + dollHeight(outerLayer) * DOLL_CUT;
    const perWave = Math.ceil(count / waves);
    coins.count = count;
    for (let i = 0; i < count; i++) {
      const local = since - Math.min(waves - 1, Math.floor(i / perWave)) * gap;
      const burst = clamp01(local / reveal);
      const flight = flightLength > 0 ? clamp01((local - reveal) / flightLength) : 0;
      const angle = i * GOLDEN_ANGLE;
      const spreadRatio =
        AMPLITUDES.coinSpreadMin +
        (1 - AMPLITUDES.coinSpreadMin) *
          ((i % AMPLITUDES.coinSpreadRings) / (AMPLITUDES.coinSpreadRings - 1));
      const radius = AMPLITUDES.coinSpread * spreadRatio;
      const landX = BOARD.pedestal.x + Math.cos(angle) * radius;
      const landZ = Math.sin(angle) * radius * AMPLITUDES.coinDepth;
      const landY = TOP + COIN.thickness / 2;
      const e = easeOut(burst);
      let x = BOARD.pedestal.x + (landX - BOARD.pedestal.x) * e;
      let y = startY + (landY - startY) * e + 4 * burst * (1 - burst) * AMPLITUDES.coinBurstHeight;
      let z = landZ * e;
      let scale = local < 0 ? 0.0001 : 1;
      if (flight > 0) {
        const f = flight * flight;
        x = landX + (aim.x - landX) * f;
        y = landY + (aim.y - landY) * f;
        z = landZ + (aim.z - landZ) * f;
        scale = 1 - AMPLITUDES.coinFlightShrink * flight;
      }
      dummy.position.set(x, y, z);
      dummy.rotation.set(burst * Math.PI * 2 + i, 0, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      coins.setMatrixAt(i, dummy.matrix);
    }
    coins.instanceMatrix.needsUpdate = true;
  }

  function update(game: Game, alpha: number): void {
    frame++;
    const time = (game.tick + alpha) / TICKS_PER_SECOND;
    const dt = Math.min(AMPLITUDES.maxAnimStep, Math.max(0, time - lastTime));
    lastTime = time;
    let coinCount = 0;

    game.queue.forEach((slot, i) => travel(slot, BOARD.slotX[i] ?? BOARD.slotX[0], dt));

    // Poupée en approche : glisse à vitesse constante du bord gauche vers la prochaine place libre de la file.
    if (game.queue.length < DELIVERY.queueSize) {
      const next = approachingDoll(game, approachCache);
      const freeX = BOARD.slotX[game.queue.length] ?? BOARD.slotX[0];
      const lineX = BOARD.spawnX + (freeX - BOARD.spawnX) * next.progress;
      travel({ index: next.index, doll: next.doll }, lineX, dt);
    }

    const phase = game.phase;
    switch (phase.kind) {
      case 'idle':
        break;
      case 'arriving':
        travel(phase.slot, BOARD.pedestal.x, dt);
        break;
      case 'choice': {
        const { slot } = phase;
        setBase(acquire(slotKey(slot), slot.doll.note), BOARD.pedestal.x, slot.doll.layer);
        break;
      }
      case 'selling': {
        const { slot } = phase;
        const p = clamp01(phaseTime(phase, alpha) / phase.duration);
        const e = p ** AMPLITUDES.sellEasePower;
        setBase(
          acquire(slotKey(slot), slot.doll.note),
          BOARD.pedestal.x + e * AMPLITUDES.sellSlide,
          slot.doll.layer,
          1 - e * (1 - AMPLITUDES.sellEndScale),
        );
        break;
      }
      case 'opening': {
        const { slot } = phase;
        const kind = slot.doll.content.kind;
        const tl = openingTimeline(kind);
        const t = phaseTime(phase, alpha); // ticks de la phase, à la vitesse de la phase (écourtée ou non)
        const view = acquire(slotKey(slot), slot.doll.note);

        // Anticipation : tremblement en roulis.
        const shakeU = clamp01(t / tl.shake);
        const roll =
          Math.sin(shakeU * Math.PI * 2 * AMPLITUDES.shakeOscillations) *
          AMPLITUDES.shakeRollDegrees *
          DEG *
          (t < tl.shake ? 1 : 0);
        setBase(view, BOARD.pedestal.x, slot.doll.layer, 1, roll);

        // Séparation : la moitié haute monte et bascule vers l'arrière.
        const splitU = easeOut(clamp01((t - tl.shake) / tl.split));
        view.upperPivot.position.y = DOLL_CUT + splitU * AMPLITUDES.splitRise;
        view.upperPivot.rotation.x = -splitU * AMPLITUDES.splitTiltDegrees * DEG;

        // Les moitiés s'écartent et disparaissent (tout de suite, sauf pour le vide qui les garde un temps).
        const revealStart = tl.shake + tl.split;
        const fadeTicks = Math.max(1, tl.reveal);
        const fadeStart =
          kind === 'empty' ? revealStart + tl.reveal + tl.tail - fadeTicks : revealStart;
        const g = easeOut(clamp01((t - fadeStart) / fadeTicks));
        view.lowerGroup.position.x = -g * AMPLITUDES.halvesSlide;
        view.lowerGroup.scale.setScalar(Math.max(0.0001, 1 - g));
        view.upperPivot.position.x = g * AMPLITUDES.halvesSlide;
        view.upperPivot.scale.setScalar(Math.max(0.0001, 1 - g));

        if (t >= revealStart) {
          const reveal = clamp01((t - revealStart) / tl.reveal);
          if (kind === 'doll' && slot.doll.content.kind === 'doll') {
            const inner = slot.doll.content.doll;
            const innerView = acquire(slotKey({ index: slot.index, doll: inner }), inner.note);
            const e = easeOut(reveal);
            const s = AMPLITUDES.innerStartScale + (1 - AMPLITUDES.innerStartScale) * e;
            setBase(innerView, BOARD.pedestal.x, inner.layer, s);
            innerView.root.position.y =
              TOP + (1 - e) * AMPLITUDES.innerRise * dollHeight(slot.doll.layer);
          } else if (slot.doll.content.kind === 'coins' || slot.doll.content.kind === 'treasure') {
            const isTreasure = slot.doll.content.kind === 'treasure';
            const amount = slot.doll.content.amount.toNumber();
            coinCount = isTreasure
              ? AMPLITUDES.maxTreasureCoins
              : Math.min(AMPLITUDES.maxCoins, Math.max(1, Math.floor(amount)));
            const waves = isTreasure ? AMPLITUDES.treasureWaves : 1;
            const gap = ticksFor(DURATIONS.treasureWaveGap);
            placeCoins(
              coinCount,
              slot.doll.layer,
              t - revealStart,
              waves,
              gap,
              tl.reveal,
              tl.tail - (waves - 1) * gap,
            );
          }
        }
        break;
      }
    }

    if (coinCount === 0) coins.count = 0;
    releaseStale();
  }

  return {
    update,
    dispose(): void {
      scene.remove(group);
      for (const view of allViews) group.remove(view.root);
      geometries.dispose();
      for (const geometry of ownGeometries) geometry.dispose();
      coinGeometry.dispose();
      coins.dispose();
    },
  };
}
