import { CELL_COUNT, isGridSolved, type Grid } from '../engine';
import { hasCandidate, type CandidateBoard } from '../engine/techniques';

export function countRemainingDigits(grid: ArrayLike<number>): readonly number[] {
  const counts = new Array<number>(10).fill(9);
  for (let i = 0; i < CELL_COUNT; i++) {
    const v = grid[i] ?? 0;
    if (v >= 1 && v <= 9) {
      counts[v] = Math.max(0, (counts[v] ?? 9) - 1);
    }
  }
  return counts;
}

export function getCellHighlight(
  index: number,
  selectedCell: number | null,
  grid: Grid,
): 'selected' | 'sameDigit' | 'peer' | 'none' {
  if (selectedCell === null) return 'none';
  if (index === selectedCell) return 'selected';

  const selectedVal = grid[selectedCell] ?? 0;
  const cellVal = grid[index] ?? 0;
  if (selectedVal !== 0 && cellVal === selectedVal) {
    return 'sameDigit';
  }

  const r1 = Math.floor(selectedCell / 9);
  const c1 = selectedCell % 9;
  const b1 = Math.floor(r1 / 3) * 3 + Math.floor(c1 / 3);

  const r2 = Math.floor(index / 9);
  const c2 = index % 9;
  const b2 = Math.floor(r2 / 3) * 3 + Math.floor(c2 / 3);

  if (r1 === r2 || c1 === c2 || b1 === b2) {
    return 'peer';
  }

  return 'none';
}

export function getCellNotesList(notes: CandidateBoard, cell: number): number[] {
  const mask = notes[cell] ?? 0;
  const list: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (hasCandidate(mask, d)) list.push(d);
  }
  return list;
}

export function checkPuzzleCompleted(grid: Grid): boolean {
  return isGridSolved(grid);
}