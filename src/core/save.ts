import { PIECES, type PieceId } from '../data/pieces.ts';
import { numFromString, numToString } from './numbers.ts';
import type { Floor, GameState, PlacedPiece, Rotation } from './state.ts';

export const SAVE_VERSION = 2;
const STORAGE_KEY = 'clatterworks-save';

/** Transforme l'état brut de la version `from` en état brut de la version `from + 1`. */
export type Migration = (state: unknown) => unknown;
export type Migrations = Readonly<Record<number, Migration>>;

/** fromVersion → migration vers fromVersion + 1. */
export const MIGRATIONS: Migrations = {
  // v2 (étape 10) : capacité de l'anneau améliorable.
  1: (raw) => ({ ...(raw as Record<string, unknown>), ringLevel: 0 }),
};

interface SavedState {
  coins: string;
  balls: number;
  liftLevel: number;
  ringLevel: number;
  floors: Floor[];
}

export function serialize(state: GameState): string {
  const saved: SavedState = { ...state, coins: numToString(state.coins) };
  return JSON.stringify({ version: SAVE_VERSION, state: saved });
}

export function deserialize(
  text: string,
  migrations: Migrations = MIGRATIONS,
  targetVersion: number = SAVE_VERSION,
): GameState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || !isInt(parsed.version)) return null;
  let version = parsed.version;
  if (version < 1 || version > targetVersion) return null;
  let raw: unknown = parsed.state;
  while (version < targetVersion) {
    const migrate = migrations[version];
    if (!migrate) return null;
    raw = migrate(raw);
    version += 1;
  }
  return toGameState(raw);
}

function toGameState(raw: unknown): GameState | null {
  if (!isRecord(raw) || typeof raw.coins !== 'string') return null;
  const coins = numFromString(raw.coins);
  if (!coins || !isInt(raw.balls) || !isInt(raw.liftLevel) || !isInt(raw.ringLevel)) return null;
  if (!Array.isArray(raw.floors)) return null;
  const floors: Floor[] = [];
  for (const f of raw.floors as unknown[]) {
    const floor = toFloor(f);
    if (!floor) return null;
    floors.push(floor);
  }
  return { coins, balls: raw.balls, liftLevel: raw.liftLevel, ringLevel: raw.ringLevel, floors };
}

function toFloor(raw: unknown): Floor | null {
  if (!isRecord(raw) || !isInt(raw.size) || !Array.isArray(raw.pieces)) return null;
  const pieces: PlacedPiece[] = [];
  for (const p of raw.pieces as unknown[]) {
    if (
      !isRecord(p) ||
      !isPieceId(p.pieceId) ||
      !isInt(p.x) ||
      !isInt(p.y) ||
      !isRotation(p.rotation)
    ) {
      return null;
    }
    pieces.push({ pieceId: p.pieceId, x: p.x, y: p.y, rotation: p.rotation });
  }
  return { size: raw.size, pieces };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown): v is number {
  return Number.isInteger(v);
}

function isRotation(v: unknown): v is Rotation {
  return v === 0 || v === 1 || v === 2 || v === 3;
}

function isPieceId(v: unknown): v is PieceId {
  return typeof v === 'string' && Object.hasOwn(PIECES, v);
}

// Accès navigateur : jamais appelé dans les tests.
export function saveToStorage(state: GameState): void {
  localStorage.setItem(STORAGE_KEY, serialize(state));
}

export function loadFromStorage(): GameState | null {
  const text = localStorage.getItem(STORAGE_KEY);
  return text === null ? null : deserialize(text);
}
