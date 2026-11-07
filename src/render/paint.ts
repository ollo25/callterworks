// Textures peintes en code (aucune image importée) : peinture de la poupée, motifs du sol, bruit de relief.
// Les couleurs et réglages viennent d'un style (src/data/styles/) ; la graine rend la peinture reproductible.
import {
  CanvasTexture,
  DataTexture,
  NearestFilter,
  NoColorSpace,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
  UnsignedByteType,
} from 'three';
import { createRng, type Rng } from '../core/rng.ts';
import { DOLL_CUT, DOLL_LAYOUT, GILD_STRIPES, TEXTURE_SIZES } from '../data/board.ts';
import type { DollPaint, GroundSpec } from '../data/styles/types.ts';
import { radiusAt, type Profile } from './dollGeometry.ts';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

function css(hex: number, alpha = 1): string {
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  return alpha >= 1 ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${alpha})`;
}

/** Éclaircit (f > 1) ou assombrit (f < 1) une couleur. */
function shade(hex: number, f: number): number {
  const c = (shift: number): number =>
    Math.max(0, Math.min(255, Math.round(((hex >> shift) & 0xff) * f)));
  return (c(16) << 16) | (c(8) << 8) | c(0);
}

function makeCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas 2D indisponible');
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement, repeat: number | null): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  if (repeat !== null) texture.repeat.set(repeat, repeat);
  return texture;
}

/** Rayures obliques (or, liseré sombre) sur tout le canvas : une poupée peinte se lit même sans couleur. */
function drawGildedStripes(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  gold: number,
  line: number,
): void {
  const { width, period, alpha, lineAlpha, lineWidth } = GILD_STRIPES;
  ctx.save();
  ctx.lineCap = 'butt';
  for (let x = -H; x < W + H; x += period) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.lineWidth = width;
    ctx.strokeStyle = css(gold, alpha);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + period / 2, H);
    ctx.lineTo(x + period / 2 + H, 0);
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = css(line, lineAlpha);
    ctx.stroke();
  }
  ctx.restore();
}

/** Texture de rayures seules (style sans peinture de poupée) : fond de la couleur de base, rayures dorées. */
export function paintStripes(base: number, gold: number, line: number): CanvasTexture {
  const { canvas, ctx } = makeCanvas(TEXTURE_SIZES.dollWidth, TEXTURE_SIZES.dollHeight);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawGildedStripes(ctx, canvas.width, canvas.height, gold, line);
  return toTexture(canvas, null);
}

/**
 * Peinture de la poupée : abscisse = tour (0° au centre à gauche et à droite : la face avant est sur la couture,
 * donc chaque motif est dessiné aussi décalé d'un tour), ordonnée = hauteur normalisée (en haut du canvas = tête).
 */
export function paintDoll(
  paint: DollPaint,
  profile: Profile,
  gilded: number | null = null,
): CanvasTexture {
  const W = TEXTURE_SIZES.dollWidth;
  const H = TEXTURE_SIZES.dollHeight;
  const { canvas, ctx } = makeCanvas(W, H);
  const L = DOLL_LAYOUT;
  const vy = (v: number): number => (1 - v) * H;
  const ux = (degrees: number): number => (((degrees % 360) + 360) % 360) * (W / 360);
  /** Pixels par unité de longueur (hauteur de poupée = 1), horizontalement à la hauteur v. */
  const pxPerUnitX = (v: number): number => W / (TAU * Math.max(0.05, radiusAt(v, profile)));
  const lineUnits = paint.lineWidth / H;

  /** Dessine `draw` dans un repère en unités de longueur, centré en (degrés, v), aussi décalé d'un tour. */
  function at(degrees: number, v: number, draw: () => void): void {
    for (const offset of [-W, 0, W]) {
      ctx.save();
      ctx.translate(ux(degrees) + offset, vy(v));
      ctx.scale(pxPerUnitX(v), H);
      draw();
      ctx.restore();
    }
  }
  function ellipse(rx: number, ry: number, fill: number | null, stroke = false): void {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    if (fill !== null) {
      ctx.fillStyle = css(fill);
      ctx.fill();
    }
    if (stroke && paint.lineWidth > 0) {
      ctx.lineWidth = lineUnits;
      ctx.strokeStyle = css(paint.line);
      ctx.stroke();
    }
  }
  function band(v0: number, v1: number, color: number): void {
    ctx.fillStyle = css(color);
    ctx.fillRect(0, vy(v1), W, vy(v0) - vy(v1));
  }
  function flower(scale: number): void {
    const r = L.flowerRadius * scale;
    const petals = 6;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 1.7, r * 1.1);
      ctx.rotate(side * -0.9);
      ellipse(r * 0.9, r * 0.38, paint.leaf, true);
      ctx.restore();
    }
    for (let k = 0; k < petals; k++) {
      const a = (k / petals) * TAU;
      ctx.save();
      ctx.translate(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      ctx.rotate(a);
      ellipse(r * 0.62, r * 0.4, paint.petal, true);
      ctx.restore();
    }
    ellipse(r * 0.42, r * 0.42, paint.petalCenter, true);
  }

  // Corps (jupe) et tête (foulard).
  ctx.fillStyle = css(paint.body);
  ctx.fillRect(0, 0, W, H);
  band(L.scarfEdgeY - L.scarfEdgeHeight / 2, 1, paint.scarf);
  band(L.scarfEdgeY - L.scarfEdgeHeight / 2, L.scarfEdgeY + L.scarfEdgeHeight / 2, paint.trim);
  band(0, L.hemHeight, paint.trim);
  band(DOLL_CUT - L.seamHeight / 2, DOLL_CUT + L.seamHeight / 2, paint.trim);

  // Pois de l'ourlet.
  for (let a = 0; a < 360; a += 15) {
    at(a, L.hemHeight / 2, () => ellipse(L.dotRadius, L.dotRadius, paint.scarfDots));
  }

  // Tablier de face (angle ±apronHalfAngle), avec un contour si les traits sont activés.
  {
    const w = ((L.apronHalfAngle * DEG) / TAU) * W;
    const top = vy(L.apronTop);
    const bottom = vy(L.apronBottom);
    const radius = Math.min(w, (bottom - top) / 2) * 0.35;
    for (const offset of [-W, 0, W]) {
      const x = ux(0) + offset - w;
      ctx.beginPath();
      ctx.roundRect(x, top, w * 2, bottom - top, radius);
      ctx.fillStyle = css(paint.apron);
      ctx.fill();
      if (paint.lineWidth > 0) {
        ctx.lineWidth = paint.lineWidth;
        ctx.strokeStyle = css(paint.line);
        ctx.stroke();
      }
    }
  }

  // Fleurs : une grande sur le tablier, de petites sur les côtés et le dos.
  at(0, L.flowerY, () => flower(1));
  for (const angle of L.sideFlowerAngles) {
    at(angle, L.sideFlowerY, () => flower(L.sideFlowerScale));
  }

  // Foulard : semis de pois hors du visage.
  for (let row = 0, v = DOLL_CUT + 0.11; v < 0.99; row++, v += L.dotRowStep) {
    for (let a = (row % 2) * (L.dotColumnStepDegrees / 2); a < 360; a += L.dotColumnStepDegrees) {
      const da = (((a + 180) % 360) - 180) / L.faceHalfAngle;
      const dv = (v - L.faceY) / L.faceHalfHeight;
      if (da * da + dv * dv < 1.5) continue;
      at(a, v, () => ellipse(L.dotRadius, L.dotRadius, paint.scarfDots));
    }
  }

  // Visage.
  const faceHalfWidth = L.faceHalfAngle * DEG * radiusAt(L.faceY, profile);
  at(0, L.faceY, () => ellipse(faceHalfWidth, L.faceHalfHeight, paint.skin, true));
  for (const side of [-1, 1]) {
    at(side * L.cheekAngle, L.cheekY, () => {
      ctx.globalAlpha = 0.85;
      ellipse(L.cheekRadius, L.cheekRadius * 0.8, paint.cheek);
      ctx.globalAlpha = 1;
    });
    if (paint.eyes) {
      at(side * L.eyeAngle, L.eyeY, () => ellipse(L.eyeRadius, L.eyeRadius * 1.2, paint.line));
    }
  }
  at(0, L.mouthY, () => {
    ctx.beginPath();
    ctx.arc(0, 0, L.mouthRadius, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = Math.max(2, paint.lineWidth) / H;
    ctx.lineCap = 'round';
    ctx.strokeStyle = css(paint.line);
    ctx.stroke();
  });

  // Poupée peinte en or : rayures par-dessus tout (visage compris).
  if (gilded !== null) drawGildedStripes(ctx, W, H, gilded, paint.line);

  return toTexture(canvas, null);
}

/** Motif du sol : planches de bois, papier fibreux ou feutre. Le fond uni (`none`) n'a pas de texture. */
export function paintGround(ground: GroundSpec, base: number, seed: number): CanvasTexture | null {
  if (ground.pattern === 'none') return null;
  const S = TEXTURE_SIZES.ground;
  const { canvas, ctx } = makeCanvas(S, S);
  const rng: Rng = createRng(seed);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, S, S);

  if (ground.pattern === 'planks') {
    const rows = 8;
    const h = S / rows;
    for (let r = 0; r < rows; r++) {
      const y0 = r * h;
      // Chaque planche : une teinte un peu différente, des veines, un joint de bout décalé.
      ctx.fillStyle = css(shade(base, 0.9 + rng.next() * 0.2));
      ctx.fillRect(0, y0, S, h);
      for (let k = 0; k < 26; k++) {
        const y = y0 + 4 + rng.next() * (h - 8);
        ctx.strokeStyle = css(ground.accent, 0.35 + rng.next() * 0.3);
        ctx.lineWidth = 1 + rng.next() * 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        const wave = 2 + rng.next() * 5;
        const phase = rng.next() * TAU;
        for (let x = 0; x <= S; x += 32) ctx.lineTo(x, y + Math.sin(x / 90 + phase) * wave);
        ctx.stroke();
      }
      if (rng.next() < 0.6) {
        const kx = rng.next() * S;
        const ky = y0 + h * (0.3 + rng.next() * 0.4);
        ctx.fillStyle = css(ground.accent, 0.55);
        ctx.beginPath();
        ctx.ellipse(kx, ky, 14 + rng.next() * 10, 6 + rng.next() * 4, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = css(ground.gap);
      ctx.fillRect(0, y0, S, 4);
      ctx.fillRect(rng.next() * S, y0, 4, h);
    }
  } else if (ground.pattern === 'paper') {
    for (let k = 0; k < 90; k++) {
      ctx.fillStyle = css(ground.accent, 0.05);
      ctx.beginPath();
      ctx.arc(rng.next() * S, rng.next() * S, 30 + rng.next() * 90, 0, TAU);
      ctx.fill();
    }
    for (let k = 0; k < 2200; k++) {
      const x = rng.next() * S;
      const y = rng.next() * S;
      const a = rng.next() * TAU;
      const len = 6 + rng.next() * 16;
      ctx.strokeStyle = css(ground.accent, 0.5);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
  } else {
    for (let k = 0; k < 9000; k++) {
      ctx.fillStyle = css(rng.next() < 0.5 ? ground.accent : shade(base, 1.08), 0.6);
      ctx.beginPath();
      ctx.arc(rng.next() * S, rng.next() * S, 1 + rng.next() * 2.2, 0, TAU);
      ctx.fill();
    }
  }
  return toTexture(canvas, ground.repeat);
}

/** Bruit de relief (creux et bosses doux, comme des empreintes de doigts) : gris moyen, blanc = bosse. */
export function paintBump(seed: number): CanvasTexture {
  const S = TEXTURE_SIZES.bump;
  const { canvas, ctx } = makeCanvas(S, S);
  const rng = createRng(seed);
  ctx.fillStyle = css(0x808080);
  ctx.fillRect(0, 0, S, S);
  for (let k = 0; k < 420; k++) {
    const x = rng.next() * S;
    const y = rng.next() * S;
    const r = 6 + rng.next() * 22;
    const tone = rng.next() < 0.5 ? 0xffffff : 0x000000;
    for (const [dx, dy] of [
      [0, 0],
      [-S, 0],
      [S, 0],
      [0, -S],
      [0, S],
    ] as const) {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, css(tone, 0.35));
      g.addColorStop(1, css(tone, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  const texture = toTexture(canvas, null);
  texture.colorSpace = NoColorSpace;
  return texture;
}

/** Rampe de l'ombrage « dessin animé » : une luminosité par palier, sans adoucissement. */
export function toonGradient(steps: readonly number[]): DataTexture {
  const data = new Uint8Array(steps.map((s) => Math.round(Math.min(1, Math.max(0, s)) * 255)));
  const texture = new DataTexture(data, data.length, 1, RedFormat, UnsignedByteType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
