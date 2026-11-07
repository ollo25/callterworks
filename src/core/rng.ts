// Générateur pseudo-aléatoire à graine (mulberry32) : pur, sans dépendance.
// Même graine, même suite, sur tous les moteurs JavaScript (arithmétique entière 32 bits).

export interface Rng {
  /** Nombre dans [0, 1[. */
  next(): number;
  /** Entier uniforme dans [min, max], bornes incluses. */
  int(min: number, max: number): number;
}

const UINT32 = 4294967296;

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  }
  return {
    next,
    int(min: number, max: number): number {
      return min + Math.floor(next() * (max - min + 1));
    },
  };
}

/** Graine d'un flux dédié à l'élément `index` de la partie `seed` (mélange de bits, 32 bits). */
export function deriveSeed(seed: number, index: number): number {
  let h = (seed >>> 0) ^ Math.imul(index + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
