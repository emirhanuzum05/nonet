import { GRID_SIZE, type Grid } from '../grid';
import {
  hasCandidate,
  type CandidateBoard,
  type CandidateElimination,
  type SolveStep,
} from './types';

export function findXWing(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  for (let d = 1; d <= 9; d++) {
    // Satir bazli X-Wing taramasi
    const rowCols: number[][] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      const cols: number[] = [];
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = r * GRID_SIZE + c;
        if (grid[cell] === 0 && hasCandidate(candidates[cell] ?? 0, d)) {
          cols.push(c);
        }
      }
      if (cols.length === 2) {
        rowCols[r] = cols;
      }
    }

    for (let r1 = 0; r1 < GRID_SIZE - 1; r1++) {
      const a = rowCols[r1];
      if (!a) continue;
      for (let r2 = r1 + 1; r2 < GRID_SIZE; r2++) {
        const b = rowCols[r2];
        if (!b || a[0] !== b[0] || a[1] !== b[1]) continue;

        const c1 = a[0]!;
        const c2 = a[1]!;
        const eliminations: CandidateElimination[] = [];
        for (let r = 0; r < GRID_SIZE; r++) {
          if (r === r1 || r === r2) continue;
          for (const col of [c1, c2]) {
            const target = r * GRID_SIZE + col;
            if (grid[target] === 0 && hasCandidate(candidates[target] ?? 0, d)) {
              eliminations.push({ cell: target, values: [d] });
            }
          }
        }

        if (eliminations.length > 0) {
          return {
            technique: 'xWing',
            cells: [
              r1 * GRID_SIZE + c1,
              r1 * GRID_SIZE + c2,
              r2 * GRID_SIZE + c1,
              r2 * GRID_SIZE + c2,
            ],
            eliminations,
            explanationKey: 'hint.technique.xWing',
          };
        }
      }
    }

    // Sutun bazli X-Wing taramasi
    const colRows: number[][] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      const rows: number[] = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        const cell = r * GRID_SIZE + c;
        if (grid[cell] === 0 && hasCandidate(candidates[cell] ?? 0, d)) {
          rows.push(r);
        }
      }
      if (rows.length === 2) {
        colRows[c] = rows;
      }
    }

    for (let c1 = 0; c1 < GRID_SIZE - 1; c1++) {
      const a = colRows[c1];
      if (!a) continue;
      for (let c2 = c1 + 1; c2 < GRID_SIZE; c2++) {
        const b = colRows[c2];
        if (!b || a[0] !== b[0] || a[1] !== b[1]) continue;

        const r1 = a[0]!;
        const r2 = a[1]!;
        const eliminations: CandidateElimination[] = [];
        for (let c = 0; c < GRID_SIZE; c++) {
          if (c === c1 || c === c2) continue;
          for (const row of [r1, r2]) {
            const target = row * GRID_SIZE + c;
            if (grid[target] === 0 && hasCandidate(candidates[target] ?? 0, d)) {
              eliminations.push({ cell: target, values: [d] });
            }
          }
        }

        if (eliminations.length > 0) {
          return {
            technique: 'xWing',
            cells: [
              r1 * GRID_SIZE + c1,
              r2 * GRID_SIZE + c1,
              r1 * GRID_SIZE + c2,
              r2 * GRID_SIZE + c2,
            ],
            eliminations,
            explanationKey: 'hint.technique.xWing',
          };
        }
      }
    }
  }
  return null;
}