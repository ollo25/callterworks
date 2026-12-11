// Plateau en formes grises : socle, tapis, poupées (file, socle), pièces. Lit l'état du jeu, ne le modifie jamais.
// Les poses se calculent à chaque image depuis (phase, ticks écoulés + alpha) : rien n'est mémorisé du jeu.
import {
  BoxGeometry,
  type Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BELT_SLATS,
  BOARD,
  COIN,
  DOLL_CUT,
  DOLL_PROFILE,
  SEGMENTS,
  WORKBENCH_LOOK,
} from '../data/board.ts';
import {
  AMPLITUDES,
  ANTICIPATION,
  COIN_FLIGHT,
  DELIVERY_FX,
  GRANDE_FEEL,
  GUARD_MATCH_FX,
  PAINT_FX,
  PEEK_FX,
  REFUSAL_FX,
  SHAKE_FX,
  SHELF_FX,
  TRAP_FX,
} from '../data/feel.ts';
import { NOTES, SHAKE } from '../data/balance.ts';
import { GRANDE_VISUAL } from '../data/graphics.ts';
import { GRANDE, VITRINE_ID } from '../data/tree.ts';
import { TICKS_PER_SECOND } from '../data/timing.ts';
import {
  COUNTER,
  FELT,
  GUARD,
  SOCLE,
  SOCLE2,
  VITRINE_CASES,
  VITRINE_LOOK,
} from '../data/workbench.ts';
import { dollHeight, type Content } from '../core/doll.ts';
import {
  activePhases,
  deliveryCandidates,
  guardSlots,
  hasTwoHands,
  isGrande,
  isShaking,
  openedContent,
  owns,
  openingTimeline,
  phaseTime,
  readableSlot,
  targetPlaced,
  type BeltDoll,
  type Game,
  type OpeningTimeline,
  type Phase,
  type ShowcaseEvent,
  type Slot,
} from '../core/game.ts';
import { worldAtNdc, type Anchors } from './anchors.ts';
import { vitrineDollHeight } from './workbench.ts';
import { createDollGeometries, type DollGeometries } from './dollGeometry.ts';
import { cedeCoins, cedeGrade, clamp01, lerp, visibleCoins } from './grade.ts';
import {
  buyHop,
  cedeCoinTimes,
  cedeLift,
  cedeSeconds,
  coinTimes,
  deliveryPose,
  easeInOut,
  easeOut,
  grandeArrivePose,
  grandeLandSquash,
  lensPose,
  openingPose,
  paintLook,
  peekOpacity,
  profileRadius,
  shelvePose,
  shelveSeconds,
  trapBoing,
  trapDiscTimes,
  trophyPose,
} from './openingFx.ts';
import type { StyleKit } from './styleKit.ts';

/** Point de la scène (z = 0) au-dessus de la tête d'une poupée de la file, avec sa note : l'interface y pose ses points de note. */
export interface ArrivalPoint {
  x: number;
  y: number;
  z: number;
  note: number;
  /** Numéro de livraison : sert de clé à l'interface. */
  index: number;
  /** Poupée maudite (nœud A4) : la maudite fermée (`outer`) ou une poupée de sa chaîne (`chain`) ; null sinon. */
  curse: 'outer' | 'chain' | null;
}

/** Où l'interface ancre ses textes d'arrivée (L2 à L4), en coordonnées de la scène ; relu à chaque image. */
export interface Arrival {
  /** Les poupées qui attendent : derrière le socle, sur le feutre, au socle, et la Grande achetée. */
  readonly queue: ArrivalPoint[];
  /** La poupée qui avance sur le tapis (null s'il n'y en a pas). */
  approaching: ArrivalPoint | null;
  /** Entrée visible du tapis : l'étiquette « la suivante attend » s'y pose. */
  readonly beltEntrance: { x: number; y: number; z: number };
}

export interface Board {
  /** Place les objets selon l'état du jeu ; `alpha` = fraction de tick écoulée (interpolation). */
  update(game: Game, alpha: number): void;
  /** Points d'ancrage de l'arrivée, valables après `update`. */
  readonly arrival: Arrival;
  /** Libère géométries, matériaux et objets de la scène. */
  dispose(): void;
}

interface DollView {
  readonly root: Group;
  readonly lowerGroup: Group;
  readonly upperPivot: Group;
  readonly dots: Mesh;
  /** Moitiés du corps : leur matériau change quand la chaîne est peinte en or. */
  readonly bodies: readonly Mesh[];
  key: string;
  stamp: number;
  /** Moitiés dorées, et moitié haute translucide (poupée regardée à la loupe). */
  lowerGold: boolean;
  upperGold: boolean;
  ghost: boolean;
}

/** Quelles moitiés d'une poupée sont dorées (le pinceau d'or dore la moitié haute puis la moitié basse). */
interface Gold {
  readonly lower: boolean;
  readonly upper: boolean;
}
const NO_GOLD: Gold = { lower: false, upper: false };
const ALL_GOLD: Gold = { lower: true, upper: true };
const goldOf = (painted: boolean): Gold => (painted ? ALL_GOLD : NO_GOLD);

/** Position lissée d'une poupée posée qui glisse vers sa place. */
interface Settled {
  x: number;
  z: number;
  stamp: number;
}

const TOP = BOARD.pedestal.height;
/** Angle d'or (radians) : constante mathématique qui répartit les pièces sans recouvrement. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function createBoard(
  scene: Scene,
  camera: PerspectiveCamera,
  kit: StyleKit,
  anchors: Anchors,
): Board {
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

  // Feutre de l'établi (le socle est posé dessus, son dessus reste plus haut), comptoir collé à droite du socle, anneau de sélection.
  const feltThickness = WORKBENCH_LOOK.feltThickness;
  const feltGeometry = new BoxGeometry(FELT.xMax - FELT.xMin, feltThickness, FELT.zMax - FELT.zMin);
  const feltMesh = new Mesh(feltGeometry, kit.belt);
  feltMesh.position.set(
    (FELT.xMin + FELT.xMax) / 2,
    feltThickness / 2,
    (FELT.zMin + FELT.zMax) / 2,
  );
  feltMesh.receiveShadow = true;
  const counterGeometry = new BoxGeometry(
    COUNTER.width,
    WORKBENCH_LOOK.counterThickness,
    COUNTER.depth,
  );
  const counterMesh = new Mesh(counterGeometry, kit.pedestal);
  counterMesh.position.set(COUNTER.x, WORKBENCH_LOOK.counterThickness / 2, COUNTER.z);
  counterMesh.receiveShadow = true;
  const selectionGeometry = new TorusGeometry(1, WORKBENCH_LOOK.ring.tube, 8, SEGMENTS.lathe);
  selectionGeometry.rotateX(Math.PI / 2);
  const selectionRing = new Mesh(selectionGeometry, kit.dot);
  selectionRing.visible = false;
  group.add(feltMesh, counterMesh, selectionRing);
  ownGeometries.push(feltGeometry, counterGeometry, selectionGeometry);

  // Coins de garde (nœuds M1 et M2) : un disque bas bordé d'un anneau, posé sur le feutre, visible tant que le coin est ouvert.
  // Leur nom « Garder » est écrit par l'interface (hud.ts).
  const guardDiscGeometry = new CylinderGeometry(
    GUARD.radius,
    GUARD.radius,
    WORKBENCH_LOOK.guard.disc,
    SEGMENTS.lathe,
  );
  const guardRingGeometry = new TorusGeometry(
    GUARD.radius,
    WORKBENCH_LOOK.guard.tube,
    8,
    SEGMENTS.lathe,
  );
  guardRingGeometry.rotateX(Math.PI / 2);
  ownGeometries.push(guardDiscGeometry, guardRingGeometry);
  // Deux maillages instanciés (un appel de rendu chacun, quel que soit le nombre de coins) : `count` = coins ouverts.
  const guardDiscs = new InstancedMesh(guardDiscGeometry, kit.pedestal, GUARD.slots.length);
  const guardRings = new InstancedMesh(guardRingGeometry, kit.dot, GUARD.slots.length);
  guardDiscs.receiveShadow = true;
  guardDiscs.frustumCulled = false;
  guardRings.frustumCulled = false;
  const cornerDummy = new Object3D();
  GUARD.slots.forEach((slot, i) => {
    const y = feltThickness + WORKBENCH_LOOK.guard.disc / 2;
    cornerDummy.position.set(slot.x, y, slot.z);
    cornerDummy.updateMatrix();
    guardDiscs.setMatrixAt(i, cornerDummy.matrix);
    cornerDummy.position.y = y + WORKBENCH_LOOK.guard.disc / 2; // l'anneau borde le dessus du disque
    cornerDummy.updateMatrix();
    guardRings.setMatrixAt(i, cornerDummy.matrix);
  });
  guardDiscs.count = 0;
  guardRings.count = 0;
  group.add(guardDiscs, guardRings);

  // Vitrine (nœud V1) : cinq disques bordés (une case par couche), et la Superbe rangée dans chaque case pleine, en miniature.
  // Des maillages instanciés : quelques appels de rendu quel que soit le nombre de cases pleines.
  const vitrineCount = VITRINE_CASES.length;
  const vitrineDiscGeometry = new CylinderGeometry(
    VITRINE_LOOK.radius,
    VITRINE_LOOK.radius,
    VITRINE_LOOK.disc,
    SEGMENTS.lathe,
  );
  const vitrineRingGeometry = new TorusGeometry(
    VITRINE_LOOK.radius,
    WORKBENCH_LOOK.guard.tube,
    8,
    SEGMENTS.lathe,
  );
  vitrineRingGeometry.rotateX(Math.PI / 2);
  ownGeometries.push(vitrineDiscGeometry, vitrineRingGeometry);
  const vitrineDiscs = new InstancedMesh(vitrineDiscGeometry, kit.pedestal, vitrineCount);
  const vitrineRings = new InstancedMesh(vitrineRingGeometry, kit.dot, vitrineCount);
  vitrineDiscs.receiveShadow = true;
  vitrineDiscs.frustumCulled = false;
  vitrineRings.frustumCulled = false;
  const vitrineDummy = new Object3D();
  VITRINE_CASES.forEach((c, i) => {
    vitrineDummy.position.set(c.x, VITRINE_LOOK.disc / 2, c.z);
    vitrineDummy.updateMatrix();
    vitrineDiscs.setMatrixAt(i, vitrineDummy.matrix);
    vitrineDummy.position.y = VITRINE_LOOK.disc;
    vitrineDummy.updateMatrix();
    vitrineRings.setMatrixAt(i, vitrineDummy.matrix);
  });
  vitrineDiscs.count = 0;
  vitrineRings.count = 0;
  const vitrineLower = new InstancedMesh(geometries.lower, kit.doll, vitrineCount);
  const vitrineUpper = new InstancedMesh(geometries.upper, kit.doll, vitrineCount);
  const vitrineDots = new InstancedMesh(
    geometries.dots[NOTES.length - 1] ?? geometries.dots[0]!,
    kit.dot,
    vitrineCount,
  );
  const vitrineDolls: InstancedMesh[] = [vitrineLower, vitrineUpper, vitrineDots];
  if (kit.dollOutline !== null) {
    vitrineDolls.push(
      new InstancedMesh(geometries.lower, kit.dollOutline, vitrineCount),
      new InstancedMesh(geometries.upper, kit.dollOutline, vitrineCount),
    );
  }
  if (geometries.beads !== null) {
    vitrineDolls.push(new InstancedMesh(geometries.beads, kit.bead, vitrineCount));
  }
  for (const mesh of vitrineDolls) {
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.count = 0;
  }
  group.add(vitrineDiscs, vitrineRings, ...vitrineDolls);
  /** Cases pleines déjà écrites dans les maillages (on ne les réécrit que si elles changent). */
  let vitrineKey = '';
  /** Il y avait une animation de vitrine à l'image précédente (il faut une dernière réécriture une fois finie). */
  let vitrineBusy = false;
  /** Durée (s) pendant laquelle la miniature d'une Superbe cédée reste dessinée (elle se soulève puis disparaît). */
  const cedeLiftSeconds = SHELF_FX.cede.liftSeconds + SHELF_FX.cede.vanishSeconds;

  // 2e socle (nœud M3 « Deux mains ») : même forme que le socle, plus petit ; il n'existe qu'avec le nœud (sans lui,
  // l'interface n'en dessine que la silhouette).
  const socle2Pedestal = new Mesh(pedestalGeometry, kit.pedestal);
  socle2Pedestal.position.set(SOCLE2.x, bevel > 0 ? 0 : height / 2, SOCLE2.z);
  socle2Pedestal.scale.set(SOCLE2.radius / radius, 1, SOCLE2.radius / radius);
  socle2Pedestal.receiveShadow = true;
  socle2Pedestal.visible = false;
  group.add(socle2Pedestal);

  // Socle de la Grande offerte (à droite du socle de jeu), même forme en plus large.
  const grandePedestal = new Mesh(pedestalGeometry, kit.pedestal);
  grandePedestal.position.set(
    GRANDE_VISUAL.pedestal.x,
    bevel > 0 ? 0 : height / 2,
    GRANDE_VISUAL.pedestal.z,
  );
  grandePedestal.scale.set(GRANDE_VISUAL.pedestal.scale, 1, GRANDE_VISUAL.pedestal.scale);
  grandePedestal.receiveShadow = true;
  group.add(grandePedestal);

  // Tasseaux du tapis : ils défilent vers le socle quand le tapis tourne et s'arrêtent net quand la file est pleine.
  const slatCount = Math.ceil(beltWidth / BELT_SLATS.spacing);
  const slatGeometry = new BoxGeometry(BELT_SLATS.width, BELT_SLATS.height, BOARD.belt.depth * 0.9);
  ownGeometries.push(slatGeometry);
  const slats = new InstancedMesh(slatGeometry, kit.dot, slatCount);
  slats.frustumCulled = false;
  slats.receiveShadow = true;
  group.add(slats);
  let slatOffset = 0;
  const slatDummy = new Object3D();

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
    // Deux mains peuvent faire jaillir des pièces en même temps (la 2e série suit la 1re), plus l'aperçu de la loupe.
    Math.max(COIN_FLIGHT.visibleMax, AMPLITUDES.maxTreasureCoins) * 2 +
      PEEK_FX.coinsMax +
      SHELF_FX.cede.coinsMax,
  );
  coins.castShadow = true;
  coins.frustumCulled = false;
  coins.count = 0;
  group.add(coins);

  // Piège : un ressort (anneaux empilés) sous une tête ronde, couleur « danger » (la forme porte le sens, pas la couleur).
  const ringGeometry = new TorusGeometry(TRAP_FX.ringRadius, TRAP_FX.ringTube, 8, SEGMENTS.coin);
  const headGeometry = new SphereGeometry(TRAP_FX.headRadius, SEGMENTS.coin, SEGMENTS.bead);
  const trapRings = new InstancedMesh(ringGeometry, kit.trap, TRAP_FX.rings);
  trapRings.castShadow = true;
  trapRings.frustumCulled = false;
  trapRings.visible = false;
  const trapHead = new Mesh(headGeometry, kit.trap);
  trapHead.castShadow = true;
  trapHead.visible = false;
  group.add(trapRings, trapHead);

  // Loupe : une lentille (anneau + manche, un seul maillage) qui passe devant la poupée regardée.
  const lensRing = new TorusGeometry(PEEK_FX.lensRadius, PEEK_FX.lensTube, 8, SEGMENTS.coin * 2);
  const lensHandle = new CylinderGeometry(
    PEEK_FX.lensTube * 0.9,
    PEEK_FX.lensTube * 0.9,
    PEEK_FX.lensHandle,
    8,
  );
  const handleAngle = -Math.PI / 4;
  const handleReach = PEEK_FX.lensRadius + PEEK_FX.lensHandle / 2;
  lensHandle.rotateZ(handleAngle - Math.PI / 2);
  lensHandle.translate(Math.cos(handleAngle) * handleReach, Math.sin(handleAngle) * handleReach, 0);
  const lensGeometry = mergeGeometries([lensRing, lensHandle]);
  lensRing.dispose();
  lensHandle.dispose();
  const lensMesh = new Mesh(lensGeometry, kit.lens);
  lensMesh.visible = false;
  // Pinceau d'or : un anneau horizontal (rayon 1, adapté à la silhouette) qui descend le long de la poupée.
  const sweepGeometry = new TorusGeometry(1, PAINT_FX.ringTube, 8, SEGMENTS.lathe);
  const sweepMesh = new Mesh(sweepGeometry, kit.sweep);
  sweepMesh.rotation.x = Math.PI / 2;
  sweepMesh.visible = false;
  group.add(lensMesh, sweepMesh);

  // Poupées : une réserve d'objets réutilisés (jamais de création pendant le jeu une fois la réserve remplie).
  const active = new Map<string, DollView>();
  const free: DollView[] = [];
  const allViews: DollView[] = [];
  const settled = new Map<number, Settled>();
  /** Poupées gardées qui remplissent la commande en cours (elles pulsent). */
  const keptFits = new Set<number>();
  let frame = 0;
  let lastTime = 0;
  /** Réinitialisés à chaque `update` (partagés par les pièces, le piège et la loupe). */
  let coinCount = 0;
  let trapShown = false;
  /** Instants (s de jeu) de la dernière loupe et du dernier coup de pinceau, et compteurs déjà vus. */
  let peekAt = -Infinity;
  let paintAt = -Infinity;
  let seenPeekKey: string | null | undefined;
  let seenUses = 0;
  let glint = 0;
  let ghostView: DollView | null = null;
  /** La Grande : instant (s de jeu) du dernier achat, de la dernière pose sur le socle de jeu, de chaque départ en trophée. */
  let seenBought: number | null = null;
  let boughtAt = -Infinity;
  let landKey = '';
  let landAt = -Infinity;
  let seenFinished: number | null = null;
  const trophyAt: number[] = [];
  const deliveryAim = new Vector3();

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
    const view: DollView = {
      root,
      lowerGroup,
      upperPivot,
      dots,
      bodies: [lower, upper],
      key: '',
      stamp: 0,
      lowerGold: false,
      upperGold: false,
      ghost: false,
    };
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

  /** Matériaux des moitiés selon leur dorure et la translucidité de la moitié haute (ne touche que ce qui change). */
  function refreshLook(view: DollView): void {
    const lower: Material = view.lowerGold ? kit.dollGold : kit.doll;
    const upper: Material = view.ghost
      ? view.upperGold
        ? kit.dollGoldGhost
        : kit.dollGhost
      : view.upperGold
        ? kit.dollGold
        : kit.doll;
    const [lowerBody, upperBody] = view.bodies;
    if (lowerBody!.material !== lower) lowerBody!.material = lower;
    if (upperBody!.material !== upper) upperBody!.material = upper;
  }

  /** La vue de la poupée `key` (créée ou reprise de la réserve), marquée « utilisée » à cette image. */
  function acquire(key: string, note: number, gold: Gold = NO_GOLD): DollView {
    let view = active.get(key);
    if (view === undefined) {
      view = free.pop() ?? createView();
      view.key = key;
      resetView(view, note);
      view.ghost = false;
      view.root.visible = true;
      active.set(key, view);
    }
    view.stamp = frame;
    view.lowerGold = gold.lower;
    view.upperGold = gold.upper;
    refreshLook(view);
    return view;
  }

  function releaseStale(): void {
    for (const [key, view] of active) {
      if (view.stamp === frame) continue;
      view.root.visible = false;
      active.delete(key);
      free.push(view);
    }
    for (const [id, s] of settled) if (s.stamp !== frame) settled.delete(id);
  }

  function slotKey(slot: Slot): string {
    return `${slot.index}:${slot.doll.layer}`;
  }

  /** Échelle visuelle d'une poupée : celle de la Grande (et de toutes ses couches), sinon 1. */
  function visualScale(slot: Slot): number {
    return isGrande(slot) ? GRANDE_VISUAL.scale : 1;
  }

  /** Hauteur affichée d'une poupée de cette chaîne (la Grande est plus haute). */
  function heightOf(slot: Slot, layer = slot.doll.layer): number {
    return dollHeight(layer) * visualScale(slot);
  }

  function setBase(view: DollView, x: number, layer: number, scale = 1, roll = 0, z = 0): void {
    view.root.position.x = x;
    view.root.position.y = TOP;
    view.root.position.z = z;
    view.root.scale.setScalar(dollHeight(layer) * scale);
    view.root.rotation.z = roll;
  }

  /** Remplit un point d'ancrage au-dessus de la tête d'une poupée de la file (réutilise l'objet). */
  function pointAbove(slot: Slot, x: number, point: ArrivalPoint | undefined): ArrivalPoint {
    const p = point ?? { x: 0, y: 0, z: 0, note: 1, index: 0, curse: null };
    p.x = x;
    p.y = TOP + heightOf(slot);
    p.z = 0;
    p.note = slot.doll.note;
    p.index = slot.index;
    p.curse = slot.curse === undefined ? null : slot.curse.outer ? 'outer' : 'chain';
    return p;
  }

  /** La Grande achetée attend dans la file, sur son socle (elle fait un saut à l'achat) ; renvoie son point d'ancrage. */
  function waitingGrande(slot: Slot, time: number, point: ArrivalPoint | undefined): ArrivalPoint {
    const view = acquire(slotKey(slot), slot.doll.note);
    const lift = buyHop(time - boughtAt) * heightOf(slot);
    const { x, z } = GRANDE_VISUAL.pedestal;
    setBase(view, x, slot.doll.layer, GRANDE_VISUAL.scale, 0, z);
    view.root.position.y = TOP + lift;
    const p = pointAbove(slot, x, point);
    p.y += lift;
    p.z = z;
    return p;
  }

  /** Abscisse d'une poupée du tapis : en route, arrêtée derrière le socle (`rank` poupées devant elle), ou glissant sur le socle. */
  function beltX(b: BeltDoll, rank: number, alpha: number, shift: number): number {
    const wait = WORKBENCH_LOOK.beltWait;
    if (b.glide > 0) {
      const g = clamp01(1 - (b.glide - alpha) / b.glideTotal);
      return lerp(wait.x - shift, b.toSocle2 === true ? SOCLE2.x : SOCLE.x, easeInOut(g));
    }
    const p = clamp01((b.ticks + (b.ticks < b.duration ? alpha : 0)) / b.duration);
    return Math.min(
      BOARD.spawnX + (wait.x - BOARD.spawnX) * p,
      wait.x - shift - rank * wait.spacing,
    );
  }

  /**
   * Avec « Deux mains », une poupée qui attend derrière les deux socles recule pour ne pas chevaucher le 2e socle : le recul
   * s'installe en douceur (lissé comme les poupées posées). Retourne le recul de cette poupée pour cette image.
   */
  const waitShift = new Map<string, { value: number; stamp: number }>();
  function waitBack(b: BeltDoll, twoHands: boolean, dt: number): number {
    const key = slotKey(b.slot);
    const goal = twoHands && b.waited ? WORKBENCH_LOOK.beltWaitTwoHandsShift : 0;
    let s = waitShift.get(key);
    if (s === undefined) {
      s = { value: goal, stamp: frame };
      waitShift.set(key, s);
    }
    s.value += (goal - s.value) * (1 - Math.exp(-WORKBENCH_LOOK.settleRate * dt));
    s.stamp = frame;
    return s.value;
  }

  const arrival: Arrival = {
    queue: [],
    approaching: null,
    beltEntrance: { x: BELT_SLATS.noteX, y: 0, z: BELT_SLATS.noteZ },
  };
  const approachPoint: ArrivalPoint = { x: 0, y: 0, z: 0, note: 1, index: 0, curse: null };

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
   * Place les disques. `since` = ticks écoulés depuis le début de la révélation. Chaque disque jaillit, attend sur
   * le socle, puis part vers le compteur sur un arc à son tour (calendrier : `coinTimes`, partagé avec les
   * événements, donc l'arrivée visible est l'instant annoncé) ; arrivé, il disparaît.
   */
  function placeCoins(
    content: Content,
    count: number,
    outerHeight: number,
    since: number,
    tl: OpeningTimeline,
    cx: number,
    cz: number,
    base: number,
  ): void {
    const aim = coinTarget();
    const startY = TOP + outerHeight * DOLL_CUT;
    coins.count = base + count;
    for (let i = 0; i < count; i++) {
      const times = coinTimes(content, i, count, tl);
      const local = since - times.burstStart;
      const burst = clamp01(local / tl.reveal);
      const flight = clamp01(
        (since - times.flightStart) / Math.max(1, times.arrive - times.flightStart),
      );
      const angle = i * GOLDEN_ANGLE;
      const spreadRatio =
        AMPLITUDES.coinSpreadMin +
        (1 - AMPLITUDES.coinSpreadMin) *
          ((i % AMPLITUDES.coinSpreadRings) / (AMPLITUDES.coinSpreadRings - 1));
      const radius = AMPLITUDES.coinSpread * spreadRatio;
      const landX = cx + Math.cos(angle) * radius;
      const landZ = cz + Math.sin(angle) * radius * AMPLITUDES.coinDepth;
      const landY = TOP + COIN.thickness / 2;
      const e = easeOut(burst);
      let x = cx + (landX - cx) * e;
      let y = startY + (landY - startY) * e + 4 * burst * (1 - burst) * AMPLITUDES.coinBurstHeight;
      let z = cz + (landZ - cz) * e;
      let scale = local < 0 ? 0.0001 : 1;
      if (flight > 0) {
        const f = flight ** COIN_FLIGHT.easePower;
        x = landX + (aim.x - landX) * f;
        y = landY + (aim.y - landY) * f + 4 * flight * (1 - flight) * COIN_FLIGHT.arcHeight;
        z = landZ + (aim.z - landZ) * f;
        scale = flight >= 1 ? 0.0001 : 1 - AMPLITUDES.coinFlightShrink * flight;
      }
      dummy.position.set(x, y, z);
      dummy.rotation.set(burst * Math.PI * 2 + i, 0, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      coins.setMatrixAt(base + i, dummy.matrix);
    }
    coins.instanceMatrix.needsUpdate = true;
  }

  /**
   * Piège : le ressort jaillit de la coupe pendant la révélation (la tête se balance ensuite) ; les disques repartent
   * du compteur vers la poupée (sens inverse des pièces) et arrivent tous à la fin de l'ouverture.
   */
  function placeTrap(
    height: number,
    since: number,
    tl: OpeningTimeline,
    cx: number,
    cz: number,
    base: number,
  ): void {
    const baseY = TOP + height * DOLL_CUT;
    // « Boing » : le ressort jaillit vite, dépasse sa longueur, se comprime, oscille (anneaux plus larges quand il est
    // comprimé) ; la tête s'allonge quand il s'étire et s'écrase quand il se comprime.
    const { grow, wobble } = trapBoing(since, tl);
    // Un seul ressort à l'écran : si l'autre main en montre déjà un, seuls les disques de celle-ci sont dessinés.
    const spring = !trapShown;
    const coil = TRAP_FX.height * height * Math.max(0.05, grow + wobble);
    const ringScale = Math.max(0.0001, grow * (1 - wobble * 0.5));
    for (let i = 0; spring && i < TRAP_FX.rings; i++) {
      dummy.position.set(cx, baseY + ((i + 0.5) / TRAP_FX.rings) * coil, cz);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.setScalar(ringScale);
      dummy.updateMatrix();
      trapRings.setMatrixAt(i, dummy.matrix);
    }
    if (spring) trapRings.instanceMatrix.needsUpdate = true;
    const seconds = Math.max(0, since - tl.reveal) / TICKS_PER_SECOND;
    const swing =
      TRAP_FX.swing *
      height *
      Math.exp(-TRAP_FX.swingDecay * seconds) *
      Math.sin(2 * Math.PI * TRAP_FX.swingHz * seconds);
    const headY = Math.max(0.0001, grow * (1 + TRAP_FX.headStretch * wobble));
    const headXZ = Math.max(0.0001, grow * (1 - TRAP_FX.headStretch * wobble * 0.5));
    if (spring) {
      trapHead.position.set(cx + swing, baseY + coil + TRAP_FX.headRadius * headY, cz);
      trapHead.scale.set(headXZ, headY, headXZ);
    }
    trapRings.visible = true;
    trapHead.visible = true;

    const aim = coinTarget();
    coins.count = base + TRAP_FX.discs;
    for (let i = 0; i < TRAP_FX.discs; i++) {
      const times = trapDiscTimes(i, TRAP_FX.discs, tl);
      const p = clamp01((since - times.depart) / Math.max(1, times.arrive - times.depart));
      const angle = i * GOLDEN_ANGLE;
      const landX = cx + Math.cos(angle) * AMPLITUDES.coinSpread * 0.5;
      const landZ = cz + Math.sin(angle) * AMPLITUDES.coinSpread * 0.5 * AMPLITUDES.coinDepth;
      const f = p ** COIN_FLIGHT.easePower;
      dummy.position.set(
        aim.x + (landX - aim.x) * f,
        aim.y + (baseY - aim.y) * f + 4 * p * (1 - p) * TRAP_FX.arcHeight,
        aim.z + (landZ - aim.z) * f,
      );
      dummy.rotation.set(p * Math.PI * 2 + i, 0, 0);
      dummy.scale.setScalar(
        since < times.depart || p >= 1 ? 0.0001 : 1 - AMPLITUDES.coinFlightShrink * p,
      );
      dummy.updateMatrix();
      coins.setMatrixAt(base + i, dummy.matrix);
    }
    coins.instanceMatrix.needsUpdate = true;
  }

  /** Silhouette du contenu vu à la loupe, dans la cavité de la moitié haute (ressort, éventail de disques, petite poupée). */
  function placePreview(game: Game, slot: Slot, view: DollView, time: number): void {
    const height = heightOf(slot);
    const x = view.root.position.x;
    const z0 = view.root.position.z;
    const footY = TOP + height * (DOLL_CUT + PEEK_FX.lift);
    const content = slot.doll.content;
    if (content.kind === 'doll') {
      const inner = content.doll;
      const innerView = acquire(`peek:${slotKey(slot)}`, inner.note, goldOf(game.painted));
      const bob = Math.sin(2 * Math.PI * PEEK_FX.bobHz * time) * PEEK_FX.bob * height;
      setBase(innerView, x, inner.layer, visualScale(slot), 0, z0);
      innerView.root.scale.setScalar(height * PEEK_FX.dollScale);
      innerView.root.position.set(x, footY + bob, z0);
    } else if (content.kind === 'coins') {
      const shown = Math.max(1, Math.min(PEEK_FX.coinsMax, visibleCoins(content)));
      const base = coinCount; // après les pièces d'une ouverture en cours
      coinCount = base + shown;
      const scale = (PEEK_FX.coinRadius * height) / COIN.radius;
      const spread = PEEK_FX.coinRadius * height * 1.1;
      coins.count = coinCount;
      for (let i = 0; i < shown; i++) {
        const fan = shown > 1 ? i / (shown - 1) - 0.5 : 0;
        dummy.position.set(x + fan * spread * 2, footY + height * 0.1, z0 + fan * 0.05);
        dummy.rotation.set(1 + fan * 0.3, time * PEEK_FX.coinSpin + i, fan * 0.6);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        coins.setMatrixAt(base + i, dummy.matrix);
      }
      coins.instanceMatrix.needsUpdate = true;
    } else if (content.kind === 'trap') {
      const squash = 1 + Math.sin(2 * Math.PI * PEEK_FX.trapHz * time) * PEEK_FX.trapAmp;
      const size = height * PEEK_FX.trapScale;
      const coil = PEEK_FX.trapCoil * height * squash;
      for (let i = 0; i < TRAP_FX.rings; i++) {
        dummy.position.set(x, footY + ((i + 0.5) / TRAP_FX.rings) * coil, z0);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        trapRings.setMatrixAt(i, dummy.matrix);
      }
      trapRings.instanceMatrix.needsUpdate = true;
      trapHead.position.set(x, footY + coil + TRAP_FX.headRadius * size, z0);
      trapHead.scale.setScalar(size);
      trapShown = true;
    }
  }

  function setGhost(view: DollView, on: boolean): void {
    if (view.ghost === on) return;
    view.ghost = on;
    refreshLook(view);
  }

  /** Brillance de l'or (émissive des matériaux dorés) : n'écrit que si la valeur change. */
  function setGlint(strength: number): void {
    if (strength === glint) return;
    glint = strength;
    for (const material of [kit.dollGold, kit.dollGoldGhost]) {
      if (!('emissive' in material)) continue;
      const lit = material as Material & { emissive: Color; emissiveIntensity: number };
      lit.emissive.setHex(strength > 0 ? kit.style.palette.gold : 0x000000);
      lit.emissiveIntensity = strength;
    }
  }

  /**
   * La vitrine : les cases (avec V1) et la miniature de chaque Superbe rangée. Une Superbe qu'on vient de ranger glisse jusqu'à sa
   * case (`shelvePose`) puis s'écrase et rebondit, l'anneau de la case pulse ; une Superbe qu'on vient de céder se soulève et
   * disparaît (`cedeLift`) pendant que ses pièces jaillissent (`placeCedeCoins`). Tout est une fonction du temps écoulé depuis
   * l'événement du journal du core (`Game.showcaseLog`) : rien n'est mémorisé ici, hors la clé qui évite de tout réécrire.
   */
  function updateVitrine(game: Game, time: number): void {
    const shown = owns(game, VITRINE_ID);
    // Le dernier événement encore animé de chaque case (rangement ou cession).
    const recent: (ShowcaseEvent | undefined)[] = [];
    let animated = false;
    if (shown) {
      for (const e of game.showcaseLog) {
        const age = time - e.tick / TICKS_PER_SECOND;
        const lastsFor = e.kind === 'store' ? shelveSeconds() : cedeLiftSeconds;
        if (age >= lastsFor) continue;
        recent[e.layer - 1] = e;
        animated = true;
      }
    }
    // La hauteur des miniatures suit la caméra (même hauteur à l'écran) : elle fait partie de la clé.
    const key = shown
      ? game.vitrine
          .map((f, i) => `${f ? 1 : 0}${vitrineDollHeight(camera, i).toFixed(3)}`)
          .join('|')
      : '';
    if (key === vitrineKey && !animated && !vitrineBusy) return;
    vitrineKey = key;
    vitrineBusy = animated;
    vitrineDiscs.count = shown ? vitrineCount : 0;
    vitrineRings.count = shown ? vitrineCount : 0;
    let packed = 0;
    VITRINE_CASES.forEach((c, i) => {
      const h = vitrineDollHeight(camera, i);
      const e = recent[i];
      const full = shown && game.vitrine[i] === true;
      const age = e === undefined ? 0 : time - e.tick / TICKS_PER_SECOND;
      // Anneau de la case : il pulse quand la Superbe arrive.
      const pulse = e !== undefined && e.kind === 'store' && full ? shelvePose(age).ring : 0;
      vitrineDummy.position.set(c.x, VITRINE_LOOK.disc, c.z);
      vitrineDummy.scale.set(1 + pulse, 1, 1 + pulse);
      vitrineDummy.updateMatrix();
      vitrineRings.setMatrixAt(i, vitrineDummy.matrix);
      // La miniature : posée, en vol (rangée à l'instant), ou soulevée avant d'éclater (cédée à l'instant).
      let x = c.x;
      let y = VITRINE_LOOK.disc;
      let z = c.z;
      let size: number = h;
      let squash = 0;
      if (full && e !== undefined && e.kind === 'store') {
        const pose = shelvePose(age);
        const fromY = BOARD.pedestal.height + (e.held ? WORKBENCH_LOOK.grabLift : 0);
        const fromSize = dollHeight(e.layer);
        x = lerp(e.fromX, c.x, pose.travel);
        z = lerp(e.fromZ, c.z, pose.travel);
        y = lerp(fromY, VITRINE_LOOK.disc, pose.travel) + pose.arc * h;
        size = lerp(fromSize, h, pose.travel);
        squash = pose.squash;
      } else if (!full && shown && e !== undefined && e.kind === 'cede') {
        const ghost = cedeLift(age);
        if (!ghost.visible) return;
        y += ghost.lift * h;
        size = h * ghost.scale;
      } else if (!full) {
        return;
      }
      const sx = size * (1 + squash * ANTICIPATION.squashWidth);
      const sy = size * (1 - squash);
      for (const mesh of vitrineDolls) {
        const upper = mesh.geometry === geometries.upper || mesh.geometry === geometries.beads;
        vitrineDummy.position.set(x, y + (upper ? DOLL_CUT * sy : 0), z);
        vitrineDummy.scale.set(sx, sy, sx);
        vitrineDummy.updateMatrix();
        mesh.setMatrixAt(packed, vitrineDummy.matrix);
      }
      packed++;
    });
    vitrineDummy.scale.setScalar(1);
    for (const mesh of vitrineDolls) {
      mesh.count = packed;
      mesh.instanceMatrix.needsUpdate = true;
    }
    vitrineDiscs.instanceMatrix.needsUpdate = true;
    vitrineRings.instanceMatrix.needsUpdate = true;
  }

  /**
   * Pièces d'une cession : elles jaillissent de la case de la Superbe cédée, flottent un instant au-dessus d'elle, puis partent
   * une à une vers le compteur sur un arc (calendrier : `cedeCoinTimes`, partagé avec les événements : l'arrivée visible est
   * l'instant annoncé, donc celui du son). Elles s'ajoutent aux pièces déjà placées (`coinCount`).
   */
  function placeCedeCoins(game: Game, time: number): void {
    const c = SHELF_FX.cede;
    for (const e of game.showcaseLog) {
      if (e.kind !== 'cede' || e.gain === null) continue;
      const age = time - e.tick / TICKS_PER_SECOND;
      if (age < c.liftSeconds || age >= cedeSeconds()) continue;
      const spot = VITRINE_CASES[e.layer - 1];
      if (spot === undefined) continue;
      const count = cedeCoins(cedeGrade(e.gain.toNumber()));
      const aim = coinTarget();
      const h = vitrineDollHeight(camera, e.layer - 1);
      const startY = VITRINE_LOOK.disc + h * DOLL_CUT;
      const hoverY = VITRINE_LOOK.disc + h * c.hoverHeight;
      const base = coinCount;
      coinCount = Math.min(coins.instanceMatrix.count, base + count);
      coins.count = coinCount;
      for (let i = 0; i < coinCount - base; i++) {
        const times = cedeCoinTimes(i, count);
        const burst = clamp01((age - times.burstStart) / c.burstSeconds);
        const flight = clamp01((age - times.flightStart) / (times.arrive - times.flightStart));
        const angle = i * GOLDEN_ANGLE;
        const ring = c.spreadMin + (1 - c.spreadMin) * ((i % c.spreadRings) / (c.spreadRings - 1));
        const landX = spot.x + Math.cos(angle) * c.spread * ring;
        const landZ = spot.z + Math.sin(angle) * c.spread * ring * AMPLITUDES.coinDepth;
        const e1 = easeOut(burst);
        let x = spot.x + (landX - spot.x) * e1;
        let y = startY + (hoverY - startY) * e1 + 4 * burst * (1 - burst) * c.burstHeight * h;
        let z = spot.z + (landZ - spot.z) * e1;
        let scale = 1;
        if (flight > 0) {
          const f = flight ** COIN_FLIGHT.easePower;
          x = landX + (aim.x - landX) * f;
          y = hoverY + (aim.y - hoverY) * f + 4 * flight * (1 - flight) * c.arcHeight;
          z = landZ + (aim.z - landZ) * f;
          scale = flight >= 1 ? 0.0001 : 1 - AMPLITUDES.coinFlightShrink * flight;
        }
        dummy.position.set(x, y, z);
        dummy.rotation.set(burst * Math.PI * 2 + i + age * c.spinRate, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        coins.setMatrixAt(base + i, dummy.matrix);
      }
      dummy.rotation.set(0, 0, 0);
      coins.instanceMatrix.needsUpdate = true;
    }
  }

  function update(game: Game, alpha: number): void {
    frame++;
    trapShown = false;
    coinCount = 0;
    const time = (game.tick + alpha) / TICKS_PER_SECOND;
    const dt = Math.min(AMPLITUDES.maxAnimStep, Math.max(0, time - lastTime));
    lastTime = time;

    // Instants de la loupe et du pinceau (la partie n'en garde pas la date) : détectés par comparaison des compteurs.
    if (seenPeekKey === undefined) {
      seenPeekKey = game.peekedKey;
      seenUses = game.paint.uses;
    }
    if (game.peekedKey !== seenPeekKey) {
      seenPeekKey = game.peekedKey;
      if (game.peekedKey !== null) peekAt = time;
    }
    if (game.paint.uses > seenUses) {
      seenUses = game.paint.uses;
      paintAt = time;
    }
    const paint = game.painted ? paintLook(time - paintAt) : null;
    // La poupée lisible se dore en deux temps pendant le coup de pinceau ; les autres phases copient la chaîne.
    const readableGold: Gold =
      paint === null ? NO_GOLD : { lower: paint.lower, upper: paint.upper };

    if (seenBought === null) seenBought = game.grande.bought;
    if (game.grande.bought > seenBought) boughtAt = time;
    seenBought = game.grande.bought;

    const target = targetPlaced(game);
    const grabbedId = game.grab === null ? -1 : game.grab.id;

    const twoHands = hasTwoHands(game);
    socle2Pedestal.visible = twoHands;
    updateVitrine(game, time);
    for (const [key, s] of waitShift)
      if (s.stamp !== frame - 1 && s.stamp !== frame) waitShift.delete(key);

    // Le tapis : une poupée avance jusqu'au bout, attend derrière le socle si besoin, puis glisse dessus. La Grande achetée
    // attend sur son propre socle (à droite) puis glisse vers le socle de jeu.
    arrival.queue.length = 0;
    arrival.approaching = null;
    let queued = 0;
    let rank = 0;
    for (const b of game.belt) {
      const slot = b.slot;
      if (isGrande(slot)) {
        const point = arrival.queue[queued] ?? undefined;
        if (b.glide > 0) {
          // La Grande glisse de son socle (à droite) vers le socle de jeu : départ lent, arc bas, roulis, freinage.
          const g = clamp01(1 - (b.glide - alpha) / b.glideTotal);
          const pose = grandeArrivePose(g);
          const view = acquire(slotKey(slot), slot.doll.note);
          const from = GRANDE_VISUAL.pedestal;
          setBase(
            view,
            lerp(from.x, SOCLE.x, pose.travel),
            slot.doll.layer,
            GRANDE_VISUAL.scale,
            pose.roll,
            lerp(from.z, SOCLE.z, pose.travel),
          );
          view.root.position.y = TOP + pose.arc * heightOf(slot);
          arrival.queue[queued++] = pointAbove(slot, view.root.position.x, point);
        } else {
          arrival.queue[queued++] = waitingGrande(slot, time, point);
        }
        continue;
      }
      const x = beltX(b, rank, alpha, waitBack(b, twoHands, dt));
      const view = acquire(slotKey(slot), slot.doll.note);
      setBase(view, x, slot.doll.layer, 1);
      const transit = b.ticks < b.duration && b.glide === 0;
      if (transit && arrival.approaching === null) {
        arrival.approaching = pointAbove(slot, x, approachPoint);
      } else {
        arrival.queue[queued] = pointAbove(slot, x, arrival.queue[queued]);
        queued++;
      }
      rank++;
    }

    // Les poupées posées sur l'établi (socle et feutre) glissent vers leur place ; la poupée saisie est soulevée.
    keptFits.clear();
    for (const candidate of deliveryCandidates(game))
      if (candidate.kept) keptFits.add(candidate.placed.id);
    for (const placed of game.table) {
      if (placed.emerging) continue; // dessinée par l'ouverture de sa chaîne
      const slot = placed.slot;
      const gold = placed === target ? readableGold : goldOf(placed.painted);
      const view = acquire(slotKey(slot), slot.doll.note, gold);
      let s = settled.get(placed.id);
      if (s === undefined) {
        s = { x: placed.x, z: placed.z, stamp: frame };
        settled.set(placed.id, s);
      }
      const k = 1 - Math.exp(-WORKBENCH_LOOK.settleRate * dt);
      s.x += (placed.x - s.x) * k;
      s.z += (placed.z - s.z) * k;
      s.stamp = frame;
      setBase(view, s.x, slot.doll.layer, visualScale(slot), 0, s.z);
      if (placed.id === grabbedId) view.root.position.y = TOP + WORKBENCH_LOOK.grabLift;
      // Secouer (R3) : la poupée se balance pendant le geste, de moins en moins fort, puis se calme.
      if (isShaking(game, placed)) {
        const remaining = (placed.shakeUntil! - game.tick - alpha) / TICKS_PER_SECOND;
        const age = Math.max(0, SHAKE.seconds - remaining);
        const calm = clamp01(1 - age / SHAKE.seconds);
        const wave = 2 * Math.PI * SHAKE_FX.hz * age;
        view.root.rotation.z = SHAKE_FX.roll * calm * Math.sin(wave);
        view.root.position.x += SHAKE_FX.slide * calm * Math.cos(wave);
      }
      // Ordre refusé (« une main à la fois ») : la poupée visée frémit, puis se calme.
      if (game.lastRefusal !== null && game.lastRefusal.id === placed.id) {
        const age = time - game.lastRefusal.tick / TICKS_PER_SECOND;
        if (age >= 0 && age < REFUSAL_FX.seconds) {
          const calm = 1 - age / REFUSAL_FX.seconds;
          view.root.position.x +=
            REFUSAL_FX.amplitude * calm * Math.sin(2 * Math.PI * REFUSAL_FX.hz * age);
        }
      }
      if (isGrande(slot) && slot.doll.layer === 1) {
        // La Grande vient de se poser : elle se tasse sous son poids, puis se redresse (ressort lent).
        const key = slotKey(slot);
        if (landKey !== key) {
          landKey = key;
          landAt = time;
        }
        const squash = grandeLandSquash(time - landAt);
        const h = heightOf(slot);
        view.root.scale.set(
          h * (1 + squash * ANTICIPATION.squashWidth),
          h * (1 - squash),
          h * (1 + squash * ANTICIPATION.squashWidth),
        );
      }
      if (keptFits.has(placed.id)) {
        // Poupée gardée qui remplit la commande : elle pulse (RG3).
        const beat =
          1 + GUARD_MATCH_FX.scale * (0.5 + 0.5 * Math.sin(2 * Math.PI * GUARD_MATCH_FX.hz * time));
        view.root.scale.multiplyScalar(beat);
      }
      const point = pointAbove(slot, s.x, arrival.queue[queued]);
      point.z = s.z;
      arrival.queue[queued++] = point;
    }
    arrival.queue.length = queued;

    // Anneau de sélection sous la poupée visée (une forme, pas seulement une couleur) ; invisible si rien n'est visé.
    const targetView =
      target === null || target.emerging ? undefined : active.get(slotKey(target.slot));
    if (target !== null && targetView !== undefined) {
      selectionRing.visible = true;
      selectionRing.position.set(
        targetView.root.position.x,
        TOP + WORKBENCH_LOOK.ring.lift,
        targetView.root.position.z,
      );
      selectionRing.scale.setScalar(
        heightOf(target.slot) * WORKBENCH_LOOK.ring.radius + WORKBENCH_LOOK.ring.margin,
      );
    } else {
      selectionRing.visible = false;
    }

    // Les deux mains (la 2e avec « Deux mains ») : chacune dessine sa poupée, à sa place.
    const drawPhase = (phase: Phase): void => {
      switch (phase.kind) {
        case 'idle':
          break;
        case 'selling': {
          const { slot } = phase;
          const p = clamp01(phaseTime(phase, alpha) / phase.duration);
          if (phase.delivery !== null) {
            // Commande livrée : la poupée file vers la carte (arc, tour sur elle-même, elle rétrécit en arrivant).
            const pose = deliveryPose(p);
            const aim = worldAtNdc(camera, anchors.order[0], anchors.order[1], deliveryAim);
            const view = acquire(slotKey(slot), slot.doll.note, goldOf(phase.painted));
            setBase(
              view,
              phase.x,
              slot.doll.layer,
              pose.scale * visualScale(slot),
              pose.spin,
              phase.z,
            );
            view.root.position.set(
              phase.x + (aim.x - phase.x) * pose.travel,
              TOP + (aim.y - TOP) * pose.travel + pose.arc * DELIVERY_FX.arcHeight,
              phase.z + (aim.z - phase.z) * pose.travel + pose.arc * DELIVERY_FX.arcHeight,
            );
            break;
          }
          const e = p ** AMPLITUDES.sellEasePower;
          setBase(
            acquire(slotKey(slot), slot.doll.note, goldOf(phase.painted)),
            phase.x + e * AMPLITUDES.sellSlide,
            slot.doll.layer,
            (1 - e * (1 - AMPLITUDES.sellEndScale)) * visualScale(slot),
            0,
            phase.z,
          );
          break;
        }
        case 'opening': {
          const { slot } = phase;
          const content = openedContent(phase); // pièces et trésor déjà × 3 si la chaîne est peinte
          const kind = content.kind;
          const tl = openingTimeline(kind);
          const t = phaseTime(phase, alpha); // ticks de la phase, à la vitesse de la phase (écourtée ou non)
          const view = acquire(slotKey(slot), slot.doll.note, goldOf(phase.painted));

          // Anticipation (tremblement, tassement), impact (étirement, pause), séparation, retombée du vide :
          // toute la pose vient de openingPose (graduée par la couche, jamais par le contenu avant la révélation).
          const pose = openingPose(content, slot.doll.layer, t, tl, isGrande(slot));
          setBase(view, phase.x, slot.doll.layer, visualScale(slot), pose.roll, phase.z);
          const height = heightOf(slot);
          view.root.scale.set(height * pose.scaleX, height * pose.scaleY, height * pose.scaleX);
          view.upperPivot.position.y = DOLL_CUT + pose.lidRise;
          view.upperPivot.rotation.x = pose.lidTilt;
          view.upperPivot.rotation.z = pose.lidRoll;

          // Les moitiés s'écartent et disparaissent (tout de suite, sauf pour le vide qui les garde un temps).
          const revealStart = tl.shake + tl.split;
          const fadeTicks = Math.max(1, tl.reveal);
          const fadeStart =
            kind === 'empty' ? revealStart + tl.reveal + tl.tail - fadeTicks : revealStart;
          const g = easeOut(clamp01((t - fadeStart) / fadeTicks));
          const halfScale = Math.max(0.0001, 1 - g);
          view.lowerGroup.position.x = -g * AMPLITUDES.halvesSlide;
          view.lowerGroup.scale.set(halfScale, halfScale * pose.lowerScaleY, halfScale);
          view.upperPivot.position.x = g * AMPLITUDES.halvesSlide;
          view.upperPivot.scale.setScalar(halfScale);

          if (t >= revealStart) {
            const reveal = clamp01((t - revealStart) / tl.reveal);
            if (content.kind === 'doll') {
              const inner = content.doll;
              const innerView = acquire(
                slotKey({ index: slot.index, doll: inner }),
                inner.note,
                goldOf(phase.painted),
              );
              const e = easeOut(reveal);
              const s = AMPLITUDES.innerStartScale + (1 - AMPLITUDES.innerStartScale) * e;
              setBase(innerView, phase.x, inner.layer, s * visualScale(slot), 0, phase.z);
              innerView.root.position.y = TOP + (1 - e) * AMPLITUDES.innerRise * height;
            } else if (content.kind === 'coins' || content.kind === 'treasure') {
              const shown = visibleCoins(content);
              placeCoins(content, shown, height, t - revealStart, tl, phase.x, phase.z, coinCount);
              coinCount += shown;
            } else if (content.kind === 'trap') {
              placeTrap(height, t - revealStart, tl, phase.x, phase.z, coinCount);
              coinCount += TRAP_FX.discs;
              trapShown = true;
            }
          }
          break;
        }
      }
    };
    drawPhase(game.phase);
    drawPhase(game.phase2);

    // Coins de garde : dessinés tant qu'ils sont ouverts.
    const openCorners = guardSlots(game);
    guardDiscs.count = openCorners;
    guardRings.count = openCorners;

    // Tapis : les tasseaux avancent vers le socle tant que le tapis tourne, et s'arrêtent net quand une poupée attend au bout.
    if (!game.belt.some((b) => b.waited)) {
      slatOffset = (slatOffset + BELT_SLATS.speed * dt) % (slatCount * BELT_SLATS.spacing);
    }
    for (let i = 0; i < slatCount; i++) {
      const x =
        BOARD.belt.xMin +
        ((i * BELT_SLATS.spacing + slatOffset) % (slatCount * BELT_SLATS.spacing));
      slatDummy.position.set(x, BOARD.belt.height + BELT_SLATS.height / 2, 0);
      slatDummy.scale.setScalar(x > BOARD.belt.xMax - BELT_SLATS.width ? 0.0001 : 1);
      slatDummy.updateMatrix();
      slats.setMatrixAt(i, slatDummy.matrix);
    }
    slats.instanceMatrix.needsUpdate = true;

    // La Grande offerte attend, fermée, sur son socle (dès le départ) ; chaque Grande finie laisse ses deux moitiés ouvertes.
    const inFlight =
      game.belt.some((b) => b.slot.index < 0) ||
      game.table.some((p) => p.slot.index < 0) ||
      activePhases(game).some((p) => p.slot.index < 0);
    // Tant qu'une Grande est en route (file ou socle de jeu), son socle est vide : la suivante revient avec le trophée.
    if (!inFlight) {
      const waiting = acquire('grande:next', GRANDE.outerNote);
      setBase(waiting, GRANDE_VISUAL.pedestal.x, 1, GRANDE_VISUAL.scale);
      waiting.root.position.z = GRANDE_VISUAL.pedestal.z;
    }
    const finished = game.grande.bought - (inFlight ? 1 : 0);
    if (seenFinished === null || finished < seenFinished) seenFinished = finished;
    while (seenFinished < finished) trophyAt[seenFinished++] = time;
    const trophy = GRANDE_VISUAL.trophy;
    const trophyFrom = dollHeight(1) * GRANDE_VISUAL.scale;
    for (let i = 0; i < finished; i++) {
      // Les moitiés quittent le socle de jeu en arc, se rouvrent, se posent à côté du socle de la Grande et se tassent.
      const at = trophyAt[i];
      const pose = trophyPose(at === undefined ? Infinity : time - at);
      const half = acquire(`trophy:${i}`, GRANDE.outerNote);
      const restX = GRANDE_VISUAL.pedestal.x + trophy.x + i * trophy.step;
      const restZ = GRANDE_VISUAL.pedestal.z + trophy.z;
      const moved = easeOut(pose.flight);
      setBase(
        half,
        lerp(SOCLE.x, restX, moved),
        1,
        lerp(GRANDE_VISUAL.scale, trophy.scale, moved) * pose.scale,
        0,
        lerp(0, restZ, moved),
      );
      half.root.position.y = TOP + pose.arc * trophyFrom;
      const size = half.root.scale.x;
      half.root.scale.set(
        size * (1 + pose.squash * ANTICIPATION.squashWidth),
        size * (1 - pose.squash),
        size * (1 + pose.squash * ANTICIPATION.squashWidth),
      );
      half.lowerGroup.position.x = -trophy.gap * GRANDE_FEEL.trophy.lowerSlide * pose.open;
      half.upperPivot.position.set(
        trophy.gap * GRANDE_FEEL.trophy.upperSlide * pose.open,
        DOLL_CUT * (1 - GRANDE_FEEL.trophy.upperSlide * pose.open),
        0,
      );
      half.upperPivot.rotation.z = trophy.tilt * pose.open;
    }

    // Loupe : moitié haute translucide, silhouette du contenu dans la cavité, lentille devant la poupée.
    const readable = readableSlot(game);
    const peeked = readable !== null && game.peekedKey === slotKey(readable);
    const readableView = readable === null ? undefined : active.get(slotKey(readable));
    const ghostTarget = peeked && readableView !== undefined ? readableView : null;
    if (ghostView !== ghostTarget) {
      if (ghostView !== null) setGhost(ghostView, false);
      ghostView = ghostTarget;
    }
    const peekAge = time - peekAt;
    if (ghostView !== null && readable !== null) {
      const opacity = peekOpacity(peekAge);
      kit.dollGhost.opacity = opacity;
      kit.dollGoldGhost.opacity = opacity;
      setGhost(ghostView, true);
      placePreview(game, readable, ghostView, time);
    }
    const lens = lensPose(peekAge);
    if (lens.visible && readableView !== undefined && readable !== null) {
      const height = heightOf(readable);
      lensMesh.visible = true;
      lensMesh.position.set(
        readableView.root.position.x + lens.sweep * height,
        TOP + height * (DOLL_CUT + PEEK_FX.lensLift),
        readableView.root.position.z + height * PEEK_FX.lensFront,
      );
      lensMesh.scale.setScalar(Math.max(0.0001, lens.scale) * height);
      lensMesh.rotation.z = lens.sweep * PEEK_FX.lensTilt;
      kit.lens.opacity = lens.opacity;
    } else {
      lensMesh.visible = false;
    }

    // Pinceau d'or : l'anneau descend le long de la silhouette de la poupée lisible pendant le coup de pinceau.
    if (paint !== null && paint.sweeping && readableView !== undefined && readable !== null) {
      const height = heightOf(readable);
      const level = 1 - paint.ring;
      sweepMesh.visible = true;
      sweepMesh.position.set(
        readableView.root.position.x,
        TOP + height * level,
        readableView.root.position.z,
      );
      sweepMesh.scale.setScalar(
        (profileRadius(dollStyle.profile ?? DOLL_PROFILE, level) + PAINT_FX.ringMargin) * height,
      );
    } else {
      sweepMesh.visible = false;
    }
    setGlint(paint === null ? 0 : paint.glint);

    placeCedeCoins(game, time);
    if (coinCount === 0) coins.count = 0;
    trapRings.visible = trapShown;
    trapHead.visible = trapShown;
    releaseStale();
  }

  return {
    update,
    arrival,
    dispose(): void {
      scene.remove(group);
      for (const view of allViews) group.remove(view.root);
      geometries.dispose();
      for (const geometry of ownGeometries) geometry.dispose();
      coinGeometry.dispose();
      coins.dispose();
      ringGeometry.dispose();
      headGeometry.dispose();
      trapRings.dispose();
      slats.dispose();
      guardDiscs.dispose();
      guardRings.dispose();
      vitrineDiscs.dispose();
      vitrineRings.dispose();
      for (const mesh of vitrineDolls) mesh.dispose();
      group.remove(lensMesh, sweepMesh);
      lensGeometry.dispose();
      sweepGeometry.dispose();
    },
  };
}
