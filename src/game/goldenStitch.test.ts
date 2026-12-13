import { describe, expect, it } from 'vitest';
import { createEmptyGrid, gridFromString } from '../engine';
import { deriveStitchBoard, evaluateTheoryConflicts } from './goldenStitch';
import type { HistoryEvent } from './history';

describe('NONET Altın Dikiş ve Teori Modu (Faz 4)', () => {
  it('yanlis girilip sonradan dogruya cevrildiginde altin dikis uretir', () => {
    const puzzle = createEmptyGrid();
    const solution = gridFromString(
      '534678912' +
      '672195348' +
      '198342567' +
      '859761423' +
      '426853791' +
      '713924856' +
      '961537284' +
      '287419635' +
      '345286179',
    );
    const grid = new Uint8Array(puzzle);
    // Hucre 0 cozumu 5; once 9 yazalim, sonra 5 yapalim
    grid[0] = 5;

    const history: HistoryEvent[] = [
      { t: 1, type: 'setValue', cell: 0, from: 0, to: 9 },
      { t: 2, type: 'setValue', cell: 0, from: 9, to: 5 },
    ];

    const report = deriveStitchBoard(puzzle, solution, grid, history, false, false);
    expect(report.states[0]).toBe('stitched');
    expect(report.stitchedCells).toContain(0);
  });

  it('teori modunda cozumden bagimsiz birim tekrari celiskisini bulur', () => {
    const base = createEmptyGrid();
    base[0] = 5;
    const theory = createEmptyGrid();
    theory[1] = 5; // Ayni satirda tekrar

    const conflict = evaluateTheoryConflicts(base, theory);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.reasonKey).toBe('theory.conflict.unit');
    expect(conflict.conflictingCells).toContain(0);
    expect(conflict.conflictingCells).toContain(1);
  });
});