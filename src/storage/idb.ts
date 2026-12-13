import { get, set } from 'idb-keyval';
import { STORAGE_PREFIX } from '../shared/config';
import type { HistoryEvent } from '../game/history';

const HISTORY_KEY = `${STORAGE_PREFIX}active_history`;

export async function saveHistoryToIdb(history: readonly HistoryEvent[]): Promise<void> {
  try {
    await set(HISTORY_KEY, history);
  } catch {
    // IDB erisilmezse sessizce gec
  }
}

export async function loadHistoryFromIdb(): Promise<HistoryEvent[] | null> {
  try {
    const data = await get<HistoryEvent[]>(HISTORY_KEY);
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}