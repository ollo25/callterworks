import { GRID_MAX_SIZE, SAVE_LIMITS, UNLOCKS } from '../data/balance.ts';
import { MECHANISMS, type MechanismId } from '../data/mechanisms.ts';
import { numFromString, numToString } from './numbers.ts';
import {
  createInitialState,
  type Floor,
  type GameState,
  type PlacedMechanism,
  type Rotation,
} from './state.ts';

export const SAVE_VERSION = 5;
const STORAGE_KEY = 'clatterworks-save';

/** Transforme l'état brut de la version `from` en état brut de la version `from + 1`. */
export type Migration = (state: unknown) => unknown;
export type Migrations = Readonly<Record<number, Migration>>;

interface SavedState {
  coins: string;
  unlocks: number;
  rearmLevel: number;
  floors: Floor[];
}

function savedOf(state: GameState): SavedState {
  return {
    coins: numToString(state.coins),
    unlocks: state.unlocks,
    rearmLevel: state.rearmLevel,
    floors: state.floors,
  };
}

/** fromVersion → migration vers fromVersion + 1. */
export const MIGRATIONS: Migrations = {
  // v1 → v2 (prototype v1, étape 10) : le format v1 est abandonné en v3, rien à convertir ici.
  1: (raw) => raw,
  // v2 → v3 (concept v2, étape 20) : billes, ascenseur et anneaux n'existent plus ; la partie v1
  // repart d'un état de départ v2. Les préférences (limite d'images) sont hors sauvegarde.
  2: () => savedOf(createInitialState()),
  // v3 → v4 (étape 21) : miroir par mécanisme ; `levierG` devient un levier en miroir (même orientation :
  // sortie à l'ouest au lieu de l'est).
  3: (raw) => {
    if (!isRecord(raw) || !Array.isArray(raw.floors)) return raw;
    const floors = (raw.floors as unknown[]).map((f) => {
      if (!isRecord(f) || !Array.isArray(f.mechanisms)) return f;
      const mechanisms = (f.mechanisms as unknown[]).map((m) => {
        if (!isRecord(m)) return m;
        return m.id === 'levierG' ? { ...m, id: 'levier', mirror: true } : { ...m, mirror: false };
      });
      return { ...f, mechanisms };
    });
    return { ...raw, floors };
  },
  // v4 → v5 (étape 24) : usage par mécanisme, déblocages, niveau de réarmement. Les types déjà posés
  // restent posables : on débloque jusqu'au dernier type de UNLOCKS.order présent dans la machine.
  4: (raw) => {
    if (!isRecord(raw) || !Array.isArray(raw.floors)) return raw;
    let unlocks = 0;
    const floors = (raw.floors as unknown[]).map((f) => {
      if (!isRecord(f) || !Array.isArray(f.mechanisms)) return f;
      const mechanisms = (f.mechanisms as unknown[]).map((m) => {
        if (isRecord(m)) {
          const index = (UNLOCKS.order as readonly unknown[]).indexOf(m.id);
          if (index >= 0) unlocks = Math.max(unlocks, index + 1);
        }
        return isRecord(m) ? { ...m, uses: 0 } : m;
      });
      return { ...f, mechanisms };
    });
    return { ...raw, floors, unlocks, rearmLevel: 0 };
  },
};

export function serialize(state: GameState): string {
  return JSON.stringify({ version: SAVE_VERSION, state: savedOf(state) });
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
  if (!coins || !Array.isArray(raw.floors)) return null;
  const { unlocks, rearmLevel } = raw;
  if (!isInt(unlocks) || unlocks < 0 || unlocks > UNLOCKS.order.length) return null;
  if (!isInt(rearmLevel) || rearmLevel < 0 || rearmLevel > SAVE_LIMITS.maxRearmLevel) return null;
  const floors: Floor[] = [];
  for (const f of raw.floors as unknown[]) {
    const floor = toFloor(f);
    if (!floor) return null;
    floors.push(floor);
  }
  return { coins, unlocks, rearmLevel, floors };
}

/** Lecture bornée : taille de grille hors 1..GRID_MAX_SIZE = sauvegarde refusée ; mécanisme de type
 * inconnu, hors grille ou sur une case déjà prise = ignoré. */
function toFloor(raw: unknown): Floor | null {
  if (!isRecord(raw) || !isInt(raw.size) || !Array.isArray(raw.mechanisms)) return null;
  const { size } = raw;
  if (size < 1 || size > GRID_MAX_SIZE) return null;
  const mechanisms: PlacedMechanism[] = [];
  const taken = new Set<string>();
  for (const m of raw.mechanisms as unknown[]) {
    if (
      !isRecord(m) ||
      !isInt(m.x) ||
      !isInt(m.y) ||
      !isRotation(m.rotation) ||
      typeof m.mirror !== 'boolean' ||
      !isInt(m.uses) ||
      m.uses < 0 ||
      m.uses > SAVE_LIMITS.maxUses
    ) {
      return null;
    }
    if (!isMechanismId(m.id) || m.x < 0 || m.y < 0 || m.x >= size || m.y >= size) continue;
    const key = `${m.x},${m.y}`;
    if (taken.has(key)) continue;
    taken.add(key);
    mechanisms.push({
      id: m.id,
      x: m.x,
      y: m.y,
      rotation: m.rotation,
      mirror: m.mirror,
      uses: m.uses,
    });
  }
  return { size, mechanisms };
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

function isMechanismId(v: unknown): v is MechanismId {
  return typeof v === 'string' && Object.hasOwn(MECHANISMS, v);
}

// Accès navigateur : jamais appelé dans les tests.
export function saveToStorage(state: GameState): void {
  localStorage.setItem(STORAGE_KEY, serialize(state));
}

export function loadFromStorage(): GameState | null {
  const text = localStorage.getItem(STORAGE_KEY);
  return text === null ? null : deserialize(text);
}
