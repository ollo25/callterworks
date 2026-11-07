// Matériaux et textures d'un style : créés une fois, partagés par la scène (sol) et le plateau (poupées, socle, tapis).
// Lit un `StyleSpec` (src/data/styles/) ; libère tout ce qu'il crée.
import {
  BackSide,
  Color,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MeshToonMaterial,
  type Material,
  type Texture,
} from 'three';
import { BUMP_REPEAT, DOLL_PROFILE } from '../data/board.ts';
import { PAINT_FX, PEEK_FX } from '../data/feel.ts';
import type { StyleSpec, SurfaceSpec } from '../data/styles/types.ts';
import { paintBump, paintDoll, paintGround, paintStripes, toonGradient } from './paint.ts';

export interface StyleKit {
  readonly style: StyleSpec;
  readonly floor: Material;
  /** Corps de la poupée (peint si le style a une peinture). */
  readonly doll: Material;
  /** Corps d'une poupée peinte en or (rayures obliques sur la peinture du style). */
  readonly dollGold: Material;
  /** Moitié haute translucide d'une poupée regardée à la loupe (opacité réglée par le rendu), normale et dorée. */
  readonly dollGhost: Material;
  readonly dollGoldGhost: Material;
  /** Lentille de la loupe et anneau du pinceau d'or : unis, translucides, couleur « or » du style. */
  readonly lens: MeshBasicMaterial;
  readonly sweep: MeshBasicMaterial;
  /** Pastilles de note. */
  readonly dot: Material;
  /** Billes en relief de la tête (couleurs par sommet). */
  readonly bead: Material;
  readonly pedestal: Material;
  readonly belt: Material;
  readonly coin: Material;
  /** Piège (ressort et tête) : surface des pièces, couleur « danger » du style. */
  readonly trap: Material;
  /** Contour des poupées (coque inversée poussée le long des normales) ; null sans contour. */
  readonly dollOutline: Material | null;
  /** Contour du décor (coque inversée unie, agrandie) ; null sans contour. */
  readonly worldOutline: Material | null;
  dispose(): void;
}

interface Options {
  color: number;
  map?: Texture | null;
  bumpMap?: Texture | null;
  vertexColors?: boolean;
}

export function createStyleKit(style: StyleSpec): StyleKit {
  const owned: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(item: T): T => {
    owned.push(item);
    return item;
  };

  const gradients = new Map<string, Texture>();
  function gradientFor(steps: readonly number[]): Texture {
    const key = steps.join(',');
    let gradient = gradients.get(key);
    if (gradient === undefined) {
      gradient = keep(toonGradient(steps));
      gradients.set(key, gradient);
    }
    return gradient;
  }

  const bump = anyBump(style) ? paintBump(style.textureSeed) : null;
  if (bump !== null) keep(bump);

  /** Copie du bruit de relief avec son propre nombre de répétitions. */
  function bumpCopy(repeat: readonly [number, number]): Texture | null {
    if (bump === null) return null;
    const copy = keep(bump.clone());
    copy.repeat.set(repeat[0], repeat[1]);
    copy.needsUpdate = true;
    return copy;
  }

  function material(spec: SurfaceSpec, options: Options): Material {
    const common = {
      color: new Color(options.color),
      map: options.map ?? null,
      vertexColors: options.vertexColors ?? false,
    };
    const relief =
      spec.bump > 0 && options.bumpMap !== undefined && options.bumpMap !== null
        ? { bumpMap: options.bumpMap, bumpScale: spec.bump }
        : {};
    if (spec.kind === 'toon') {
      return keep(
        new MeshToonMaterial({ ...common, ...relief, gradientMap: gradientFor(spec.toonSteps) }),
      );
    }
    if (spec.kind === 'physical') {
      return keep(
        new MeshPhysicalMaterial({
          ...common,
          ...relief,
          roughness: spec.roughness,
          metalness: spec.metalness,
          clearcoat: spec.clearcoat,
          clearcoatRoughness: spec.clearcoatRoughness,
        }),
      );
    }
    return keep(
      new MeshStandardMaterial({
        ...common,
        ...relief,
        roughness: spec.roughness,
        metalness: spec.metalness,
      }),
    );
  }

  const { palette, surfaces, doll: dollStyle, ground } = style;

  const groundMap = paintGround(ground, palette.floor, style.textureSeed);
  if (groundMap !== null) keep(groundMap);
  const floorBump = bumpCopy([ground.repeat * 4, ground.repeat * 4]);
  const floor = material(surfaces.floor, {
    color: groundMap === null ? palette.floor : 0xffffff,
    map: groundMap,
    bumpMap: floorBump,
  });

  const dollMap =
    dollStyle.paint === null
      ? null
      : keep(paintDoll(dollStyle.paint, dollStyle.profile ?? DOLL_PROFILE));
  const doll = material(surfaces.doll, {
    color: dollMap === null ? palette.doll : 0xffffff,
    map: dollMap,
    bumpMap: bumpCopy(BUMP_REPEAT.doll),
  });
  const goldMap =
    dollStyle.paint === null
      ? keep(paintStripes(palette.doll, palette.gold, palette.dollDot))
      : keep(paintDoll(dollStyle.paint, dollStyle.profile ?? DOLL_PROFILE, palette.gold));
  const dollGold = material(surfaces.doll, {
    color: 0xffffff,
    map: goldMap,
    bumpMap: bumpCopy(BUMP_REPEAT.doll),
  });
  const ghost = (source: Material): Material => {
    const copy = keep(source.clone());
    copy.transparent = true;
    copy.depthWrite = false;
    copy.opacity = PEEK_FX.ghostOpacity;
    return copy;
  };
  const dollGhost = ghost(doll);
  const dollGoldGhost = ghost(dollGold);
  const lens = keep(
    new MeshBasicMaterial({
      color: palette.gold,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    }),
  );
  const sweep = keep(
    new MeshBasicMaterial({
      color: palette.gold,
      transparent: true,
      depthWrite: false,
      opacity: PAINT_FX.ringOpacity,
    }),
  );
  const dot = material({ ...surfaces.doll, bump: 0 }, { color: palette.dollDot });
  const bead = material({ ...surfaces.doll, bump: 0 }, { color: 0xffffff, vertexColors: true });
  const pedestal = material(surfaces.pedestal, {
    color: palette.pedestal,
    bumpMap: bumpCopy(BUMP_REPEAT.pedestal),
  });
  const belt = material(surfaces.belt, {
    color: palette.belt,
    bumpMap: bumpCopy(BUMP_REPEAT.belt),
  });
  const coin = material(surfaces.coin, {
    color: palette.coin,
    bumpMap: bumpCopy(BUMP_REPEAT.coin),
  });
  const trap = material({ ...surfaces.coin, bump: 0 }, { color: palette.danger });

  let dollOutline: Material | null = null;
  let worldOutline: Material | null = null;
  const outline = dollStyle.outline;
  if (outline !== null) {
    const hull = new MeshBasicMaterial({ color: outline.color, side: BackSide });
    // Coque inversée : chaque sommet est poussé le long de sa normale (le décalage vient du style).
    hull.onBeforeCompile = (shader): void => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\ntransformed += normalize(normal) * ${outline.dollThickness.toFixed(5)};`,
      );
    };
    hull.customProgramCacheKey = (): string => `hull-${outline.dollThickness}`;
    dollOutline = keep(hull);
    worldOutline = keep(new MeshBasicMaterial({ color: outline.color, side: BackSide }));
  }

  return {
    style,
    floor,
    doll,
    dollGold,
    dollGhost,
    dollGoldGhost,
    lens,
    sweep,
    dot,
    bead,
    pedestal,
    belt,
    coin,
    trap,
    dollOutline,
    worldOutline,
    dispose(): void {
      for (const item of owned) item.dispose();
      owned.length = 0;
    },
  };
}

function anyBump(style: StyleSpec): boolean {
  return Object.values(style.surfaces).some((s) => s.bump > 0);
}
