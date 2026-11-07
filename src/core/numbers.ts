// Seul point d'import de break_eternity.js pour tout le projet.
import Decimal, { type DecimalSource } from 'break_eternity.js';

/** Suffixes par puissance de 1000 : K = 1e3 (jamais affiché, voir SUFFIX_THRESHOLD), M = 1e6, … */
const SUFFIXES = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No'];
/** Sous 1000 : affichage décimal simple. */
const DECIMAL_MAX = 1000;
/** De 1000 à ce seuil exclu : entier groupé par 3 (« 12 345 »). Dès ce seuil : suffixes. */
const SUFFIX_THRESHOLD = 1_000_000;
/** À partir de cet exposant : notation scientifique. */
const SCIENTIFIC_MIN_EXPONENT = 33;
const SMALL_DECIMALS = 2;
const SIGNIFICANT_DIGITS = 3;
/** Précision utilisée pour absorber les erreurs flottantes (ex. 2.3 * 100 = 229.999…). */
const FLOAT_PRECISION = 12;
const DEFAULT_DECIMAL_SEPARATOR = ',';
// U+00A0 (espace insécable)
const NBSP = ' ';
const INFINITY_TEXT = '∞';
const NAN_TEXT = '?';

export type Num = Decimal;
export type { DecimalSource };

export function num(v: DecimalSource): Num {
  return Decimal.fromValue(v);
}

/** Arrondi à l'entier, moitié vers le haut (7,5 → 8). */
export function roundHalfUp(n: Num): Num {
  return n.add(0.5).floor();
}

/** Chaîne de sauvegarde (relue par numFromString). */
export function numToString(n: Num): string {
  return n.toString();
}

/** null si la chaîne ne donne pas un nombre (NaN). */
export function numFromString(s: string): Num | null {
  const d = Decimal.fromString(s);
  return d.isNan() ? null : d;
}

export interface FormatOptions {
  decimalSeparator?: string;
  notation?: 'suffixes' | 'scientific';
}

function clean(x: number): number {
  return Number(x.toPrecision(FLOAT_PRECISION));
}

/** Tronque x (≥ 0) à `decimals` décimales, sans zéros finaux. */
function truncDecimals(x: number, decimals: number, sep: string): string {
  const scale = 10 ** decimals;
  const scaled = Math.floor(clean(x * scale));
  const int = Math.floor(scaled / scale);
  const frac = String(scaled % scale)
    .padStart(decimals, '0')
    .replace(/0+$/, '');
  return frac ? `${int}${sep}${frac}` : String(int);
}

/** Entier positif groupé par 3 chiffres, séparés par l'espace insécable (« 12 345 »). */
function groupDigits(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+$)/g, NBSP);
}

/** Exposant base 10 et mantisse dans [1, 10), corrigés si log10 tombe juste sous l'entier. */
function split(d: Decimal): { mantissa: number; exponent: number } {
  let exponent = d.log10().floor().toNumber();
  let mantissa = clean(d.div(Decimal.pow(10, exponent)).toNumber());
  if (mantissa >= 10) {
    mantissa = clean(mantissa / 10);
    exponent += 1;
  } else if (mantissa < 1) {
    mantissa = clean(mantissa * 10);
    exponent -= 1;
  }
  return { mantissa, exponent };
}

/** `SIGNIFICANT_DIGITS` chiffres tronqués de m (dans [1, 10)), avec `intDigits` chiffres avant la virgule. */
function significant(mantissa: number, intDigits: number, sep: string): string {
  const digits = String(Math.floor(clean(mantissa * 10 ** (SIGNIFICANT_DIGITS - 1))));
  return intDigits < SIGNIFICANT_DIGITS
    ? `${digits.slice(0, intDigits)}${sep}${digits.slice(intDigits)}`
    : digits;
}

export function formatNum(v: DecimalSource, opts: FormatOptions = {}): string {
  const sep = opts.decimalSeparator ?? DEFAULT_DECIMAL_SEPARATOR;
  const d = Decimal.fromValue(v);
  if (d.isNan()) return NAN_TEXT;
  const sign = d.sign < 0 ? '-' : '';
  if (!d.isFinite()) return sign + INFINITY_TEXT;
  const a = d.abs();

  if (a.lt(DECIMAL_MAX)) {
    const text = truncDecimals(a.toNumber(), SMALL_DECIMALS, sep);
    return text === '0' ? text : sign + text;
  }
  if (a.lt(SUFFIX_THRESHOLD) && opts.notation !== 'scientific') {
    return sign + groupDigits(Math.floor(clean(a.toNumber())));
  }

  const { mantissa, exponent } = split(a);
  if (opts.notation === 'scientific' || exponent >= SCIENTIFIC_MIN_EXPONENT) {
    return `${sign}${significant(mantissa, 1, sep)}e${exponent}`;
  }
  const group = Math.floor(exponent / 3);
  const text = significant(mantissa, (exponent % 3) + 1, sep);
  return `${sign}${text}${NBSP}${SUFFIXES[group - 1]}`;
}

/**
 * Coût affiché : arrondi au supérieur au dernier chiffre affiché (formatNum tronque).
 * Ainsi, un coût affiché égal à l'argent affiché (formatNum) est toujours achetable.
 * Valeur négative ou non finie : formatNum.
 */
export function formatCost(v: DecimalSource, opts: FormatOptions = {}): string {
  const d = Decimal.fromValue(v);
  if (d.isNan() || !d.isFinite() || d.sign <= 0) return formatNum(d, opts);
  // Pas du dernier chiffre affiché : 10^−SMALL_DECIMALS sous 1000, l'unité jusqu'à 999 999, sinon 3 chiffres significatifs.
  const stepExponent = d.lt(DECIMAL_MAX)
    ? -SMALL_DECIMALS
    : d.lt(SUFFIX_THRESHOLD) && opts.notation !== 'scientific'
      ? 0
      : split(d).exponent - (SIGNIFICANT_DIGITS - 1);
  const step = Decimal.pow(10, stepExponent);
  // Quotient < 1e5 ici : un number suffit ; clean() évite 123,0000001 → 124.
  const units = Math.ceil(clean(d.div(step).toNumber()));
  return formatNum(step.mul(units), opts);
}

/** a − b, jamais sous zéro et sans « −0 » (Decimal peut produire −0 quand a = b). */
export function subFloorZero(a: Num, b: Num): Num {
  const result = a.sub(b);
  return result.lte(0) ? num(0) : result;
}
