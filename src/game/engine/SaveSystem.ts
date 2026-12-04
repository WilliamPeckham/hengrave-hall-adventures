import { PLAYER_SPAWN, STORAGE_KEY_DEFAULT, WORLD_BOUNDS } from '../config';
import type { CameraMode, SaveData } from '../types';

const SAVE_VERSION = 1;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string' && item.length > 0) {
      unique.add(item);
    }
  }
  return Array.from(unique);
}

function sanitizeCameraMode(value: unknown): CameraMode {
  return value === 'first-person' ? 'first-person' : 'third-person';
}

function sanitizeSaveData(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (obj.version !== SAVE_VERSION) {
    return null;
  }

  const playerX =
    typeof obj.playerX === 'number' && Number.isFinite(obj.playerX)
      ? clamp(obj.playerX, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX)
      : PLAYER_SPAWN.x;

  const playerZ =
    typeof obj.playerZ === 'number' && Number.isFinite(obj.playerZ)
      ? clamp(obj.playerZ, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ)
      : PLAYER_SPAWN.z;

  const playerYaw =
    typeof obj.playerYaw === 'number' && Number.isFinite(obj.playerYaw)
      ? obj.playerYaw
      : PLAYER_SPAWN.yaw;

  const elapsedSeconds =
    typeof obj.elapsedSeconds === 'number' && Number.isFinite(obj.elapsedSeconds) && obj.elapsedSeconds >= 0
      ? obj.elapsedSeconds
      : 0;

  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : Date.now();

  return {
    version: SAVE_VERSION,
    collectedCoins: sanitizeStringArray(obj.collectedCoins),
    foundTreasures: sanitizeStringArray(obj.foundTreasures),
    playerX,
    playerZ,
    playerYaw,
    cameraMode: sanitizeCameraMode(obj.cameraMode),
    muted: Boolean(obj.muted),
    elapsedSeconds,
    updatedAt,
  };
}

export class SaveSystem {
  private readonly storageKey: string;

  constructor(storageKey: string = STORAGE_KEY_DEFAULT) {
    this.storageKey = storageKey || STORAGE_KEY_DEFAULT;
  }

  public load(): SaveData | null {
    if (typeof window === 'undefined') return null;

    try {
      const storage = window.localStorage;
      if (!storage) return null;

      const rawText = storage.getItem(this.storageKey);
      if (!rawText) return null;

      const parsed: unknown = JSON.parse(rawText);
      return sanitizeSaveData(parsed);
    } catch {
      return null;
    }
  }

  public save(data: SaveData): void {
    if (typeof window === 'undefined') return;

    try {
      const storage = window.localStorage;
      if (!storage) return;

      const sanitized = sanitizeSaveData({
        ...data,
        version: SAVE_VERSION,
        updatedAt:
          typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt)
            ? data.updatedAt
            : Date.now(),
      });

      if (!sanitized) return;
      storage.setItem(this.storageKey, JSON.stringify(sanitized));
    } catch {
      // Fail silently in private browsing / quota exceeded modes
    }
  }

  public clear(): void {
    if (typeof window === 'undefined') return;

    try {
      const storage = window.localStorage;
      if (!storage) return;
      storage.removeItem(this.storageKey);
    } catch {
      // Fail silently if storage is unavailable
    }
  }
}
