// Fonctions d'easing et utilitaires de mouvement du rendu (pures, testées dans tests/easing.test.ts).
// Toutes prennent t dans [0, 1] et renvoient une valeur dans [0, 1] (sauf easeOutBack : léger dépassement).

export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Avancement de t dans l'intervalle [from, to], borné à [0, 1]. */
export function segment(t: number, from: number, to: number): number {
  return clamp01((t - from) / (to - from));
}

export function easeInQuad(t: number): number {
  const x = clamp01(t);
  return x * x;
}

export function easeOutQuad(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Arrive en dépassant légèrement 1 puis revient (inertie et petit rebond). */
export function easeOutBack(t: number, overshoot = 1.2): number {
  const x = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * (x - 1) ** 3 + overshoot * (x - 1) ** 2;
}

/** Rebond de balle qui retombe, termine à 1. */
export function easeOutBounce(t: number): number {
  const x = clamp01(t);
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x - 1.5 / d) ** 2 + 0.75;
  if (x < 2.5 / d) return n * (x - 2.25 / d) ** 2 + 0.9375;
  return n * (x - 2.625 / d) ** 2 + 0.984375;
}

/** Oscillation amortie qui part de 0 : amplitude × e^(−decay·t) × sin(2π · cycles · t). */
export function dampedSine(t: number, amplitude: number, decay: number, cycles: number): number {
  const x = clamp01(t);
  return amplitude * Math.exp(-decay * x) * Math.sin(2 * Math.PI * cycles * x);
}

/** Rapproche `current` de `goal` de façon exponentielle (indépendante du nombre d'images par seconde). */
export function damp(current: number, goal: number, rate: number, dt: number): number {
  return goal + (current - goal) * Math.exp(-rate * dt);
}
