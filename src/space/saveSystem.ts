import type { AlienState, WeaponType } from './types';

export const SAVE_STORAGE_KEY = 'nostrum15_save_v1';

export interface GameSaveData {
  version: 1;
  savedAt: number;
  stage: number;
  unlockedStage: number;
  sectorIndex: number;
  sectorName: string;
  playerX: number;
  playerZ: number;
  yaw: number;
  pitch: number;
  hp: number;
  oxygen: number;
  battery: number;
  fuel: number;
  flares: number;
  medkits: number;
  collectedCodes: string[];
  hasTorch: boolean;
  hasPistol: boolean;
  monstersActive: boolean;
  weapon: WeaponType;
  pistolAmmo: number;
  rpgAmmo: number;
  elapsedSec: number;
  currentRoom: string;
  alienX: number;
  alienZ: number;
  alienState: AlienState;
}

function isValidSave(raw: unknown): raw is GameSaveData {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Partial<GameSaveData>;
  return (
    s.version === 1 &&
    typeof s.stage === 'number' &&
    typeof s.sectorIndex === 'number' &&
    typeof s.playerX === 'number' &&
    typeof s.playerZ === 'number' &&
    typeof s.hp === 'number' &&
    Array.isArray(s.collectedCodes)
  );
}

export function loadGameSave(): GameSaveData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidSave(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeGameSave(data: GameSaveData): boolean {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearGameSave(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/** Downloads the current game progress as a portable .json save file */
export function exportSaveToFile(data: GameSaveData): boolean {
  try {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nostrum15-save-lv${data.stage}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** Parses and validates an imported .json save file */
export async function importSaveFromFile(file: File): Promise<GameSaveData | null> {
  try {
    const text = await file.text();
    const parsed: unknown = JSON.parse(text);
    if (!isValidSave(parsed)) return null;
    writeGameSave(parsed);
    return parsed;
  } catch {
    return null;
  }
}
