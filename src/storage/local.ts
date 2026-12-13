import { SCHEMA_VERSION, STORAGE_PREFIX } from '../shared/config';

const META_KEY = `${STORAGE_PREFIX}meta`;

interface StorageMeta {
  schemaVersion: number;
  lastSavedAt: number;
}

export function saveBeforeReload(): void {
  try {
    const payload: StorageMeta = {
      schemaVersion: SCHEMA_VERSION,
      lastSavedAt: Date.now(),
    };
    window.localStorage.setItem(META_KEY, JSON.stringify(payload));
  } catch {
    // Depolama doluysa veya gizli moddaysa yeniden yuklemeyi engelleme.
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