import { BOX_SIZE, CELL_COUNT, GRID_SIZE, boxOf, colOf, rowOf, type Grid } from '../engine';

export interface WaveDelayMap {
  readonly delaysMs: Record<number, number>;
  readonly nineCompleteCells: readonly number[];
  readonly completedUnitCount: number;
  readonly chordNotes: readonly number[];
}

function isUnitComplete(grid: Grid, cells: readonly number[]): boolean {
  const seen = new Uint8Array(10);
  for (let i = 0; i < cells.length; i++) {
    const v = grid[cells[i]!] ?? 0;
    if (v < 1 || v > 9 || seen[v] === 1) return false;
    seen[v] = 1;
  }
  return true;
}

export function computeCompletionWave(
  prevGrid: Grid,
  nextGrid: Grid,
  changedCell: number,
): WaveDelayMap {
  const delaysMs: Record<number, number> = {};
  let completedUnitCount = 0;
  const chordNotes: number[] = [];

  if (changedCell >= 0 && changedCell < CELL_COUNT) {
    const r = rowOf(changedCell);
    const c = colOf(changedCell);
    const b = boxOf(changedCell);

    const rowCells = Array.from({ length: GRID_SIZE }, (_, col) => r * GRID_SIZE + col);
    if (!isUnitComplete(prevGrid, rowCells) && isUnitComplete(nextGrid, rowCells)) {
      completedUnitCount += 1;
      for (const cell of rowCells) {
        const dist = Math.abs(colOf(cell) - c);
        delaysMs[cell] = Math.min(delaysMs[cell] ?? Number.POSITIVE_INFINITY, dist * 35);
        const val = nextGrid[cell] ?? 0;
        if (val >= 1 && val <= 9) chordNotes.push(val);
      }
    }

    const colCells = Array.from({ length: GRID_SIZE }, (_, row) => row * GRID_SIZE + c);
    if (!isUnitComplete(prevGrid, colCells) && isUnitComplete(nextGrid, colCells)) {
      completedUnitCount += 1;
      for (const cell of colCells) {
        const dist = Math.abs(rowOf(cell) - r);
        delaysMs[cell] = Math.min(delaysMs[cell] ?? Number.POSITIVE_INFINITY, dist * 35);
        const val = nextGrid[cell] ?? 0;
        if (val >= 1 && val <= 9) chordNotes.push(val);
      }
    }

    const br = Math.floor(b / BOX_SIZE) * BOX_SIZE;
    const bc = (b % BOX_SIZE) * BOX_SIZE;
    const boxCells: number[] = [];
    for (let dr = 0; dr < BOX_SIZE; dr++) {
      for (let dc = 0; dc < BOX_SIZE; dc++) {
        boxCells.push((br + dr) * GRID_SIZE + (bc + dc));
      }
    }
    if (!isUnitComplete(prevGrid, boxCells) && isUnitComplete(nextGrid, boxCells)) {
      completedUnitCount += 1;
      for (const cell of boxCells) {
        const dist = Math.abs(rowOf(cell) - r) + Math.abs(colOf(cell) - c);
        delaysMs[cell] = Math.min(delaysMs[cell] ?? Number.POSITIVE_INFINITY, dist * 35);
        const val = nextGrid[cell] ?? 0;
        if (val >= 1 && val <= 9) chordNotes.push(val);
      }
    }
  }

  // Bir rakamin 9'u da tamamlandi mi kontrol et
  const nineCompleteCells: number[] = [];
  for (let d = 1; d <= 9; d++) {
    let prevCnt = 0;
    let nextCnt = 0;
    const matchingCells: number[] = [];
    for (let i = 0; i < CELL_COUNT; i++) {
      if (prevGrid[i] === d) prevCnt += 1;
      if (nextGrid[i] === d) {
        nextCnt += 1;
        matchingCells.push(i);
      }
    }
    if (prevCnt < 9 && nextCnt === 9) {
      nineCompleteCells.push(...matchingCells);
      chordNotes.push(d);
    }
  }

  return {
    delaysMs,
    nineCompleteCells,
    completedUnitCount,
    chordNotes,
  };
}