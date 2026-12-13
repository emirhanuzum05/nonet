import { SCHEMA_VERSION, STORAGE_PREFIX } from '../shared/config';
import type { Difficulty } from '../engine';
import type { HistoryEvent } from '../game/history';

export type ThemeId = 'midnight' | 'paper' | 'circuit';

const META_KEY = `${STORAGE_PREFIX}meta`;
const ACTIVE_GAME_KEY = `${STORAGE_PREFIX}active_game`;
const PREFS_KEY = `${STORAGE_PREFIX}prefs`;

export interface StorageMeta {
  readonly schemaVersion: number;
  readonly lastSavedAt: number;
}

export interface PersistedGameSnapshot {
  readonly seed: string;
  readonly targetDifficulty: Difficulty;
  readonly difficulty: Difficulty;
  readonly puzzle: number[];
  readonly solution: number[];
  readonly history: HistoryEvent[];
  readonly elapsedSeconds: number;
  readonly updatedAt: number;
}

export interface PersistedPrefs {
  readonly theme: ThemeId;
  readonly leftHanded: boolean;
  readonly showTimer: boolean;
  readonly soundEnabled: boolean;
  readonly hapticsEnabled: boolean;
  readonly pureMode: boolean;
}

export const DEFAULT_PREFS: PersistedPrefs = {
  theme: 'midnight',
  leftHanded: false,
  showTimer: false,
  soundEnabled: true,
  hapticsEnabled: true,
  pureMode: false,
};

export function saveMeta(): void {
  try {
    const payload: StorageMeta = {
      schemaVersion: SCHEMA_VERSION,
      lastSavedAt: Date.now(),
    };
    window.localStorage.setItem(META_KEY, JSON.stringify(payload));
  } catch {
    // Sessiz gec
  }
}

export function saveBeforeReload(): void {
  saveMeta();
}

export function saveActiveGameLocal(snapshot: PersistedGameSnapshot): void {
  try {
    window.localStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(snapshot));
    saveMeta();
  } catch {
    // Sessiz gec
  }
}

export function loadActiveGameLocal(): PersistedGameSnapshot | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_GAME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedGameSnapshot;
    if (
      !Array.isArray(parsed.puzzle) ||
      parsed.puzzle.length !== 81 ||
      !Array.isArray(parsed.solution) ||
      parsed.solution.length !== 81 ||
      !Array.isArray(parsed.history)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePrefsLocal(prefs: PersistedPrefs): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    saveMeta();
  } catch {
    // Sessiz gec
  }
}

export function loadPrefsLocal(): PersistedPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
    const validTheme: ThemeId =
      parsed.theme === 'paper' || parsed.theme === 'circuit' || parsed.theme === 'midnight'
        ? parsed.theme
        : DEFAULT_PREFS.theme;
    return {
      theme: validTheme,
      leftHanded: Boolean(parsed.leftHanded),
      showTimer: Boolean(parsed.showTimer),
      soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
      hapticsEnabled:
        parsed.hapticsEnabled !== undefined ? Boolean(parsed.hapticsEnabled) : true,
      pureMode: Boolean(parsed.pureMode),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}