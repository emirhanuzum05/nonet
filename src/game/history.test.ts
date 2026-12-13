import { describe, expect, it } from 'vitest';
import { createEmptyGrid } from '../engine';
import {
  computeNextNoteMask,
  deriveBoardFromHistory,
  type HistoryEvent,
} from './history';

describe('NONET History & Otomatik Not Temizleme (Faz 2)', () => {
  it('geri alma da bir olaydir ve not otomatik temizleme calisir', () => {
    const puzzle = createEmptyGrid();
    // (0,0) hucreye not olarak 5 ekle ve (0,4) hucreye 5 yaz -> (0,0) notundaki 5 silinmeli
    const n1 = computeNextNoteMask(0, 5);
    const events: HistoryEvent[] = [
      { t: 1, type: 'toggleNote', cell: 0, from: 0, to: n1 },
      { t: 2, type: 'setValue', cell: 4, from: 0, to: 5 },
    ];

    const afterSet = deriveBoardFromHistory(puzzle, events);
    expect(afterSet.grid[4]).toBe(5);
    expect(afterSet.notes[0]).toBe(0);

    // Geri al olayini ekle: (0,4) silinir, (0,0) notundaki 5 geri gelir
    const withUndo: HistoryEvent[] = [
      ...events,
      { t: 3, type: 'undo', cell: 4, from: 5, to: 0 },
    ];

    const afterUndo = deriveBoardFromHistory(puzzle, withUndo);
    expect(afterUndo.grid[4]).toBe(0);
    expect(afterUndo.notes[0]).toBe(n1);
  });
});