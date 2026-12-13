import { BOX_SIZE, GRID_SIZE, boxOf, colOf, getAllUnits, rowOf, type Grid } from '../grid';
import {
  clearCandidate,
  hasCandidate,
  type CandidateBoard,
  type CandidateElimination,
  type SolveStep,
} from './types';

// Pointing Pair / Triple: Bir 3x3 kutudaki bir rakamin adaylari tek bir satir veya sutunda toplaniyorsa,
// o satirin/sutunun kutu disindaki hucrelerinden bu aday elenir.
export function findPointing(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  const units = getAllUnits();
  for (let b = 0; b < GRID_SIZE; b++) {
    const boxUnit = units[GRID_SIZE * 2 + b]!;
    for (let d = 1; d <= 9; d++) {
      const cellsWithDigit: number[] = [];
      let alreadyInBox = false;
      for (let i = 0; i < boxUnit.cells.length; i++) {
        const cell = boxUnit.cells[i]!;
        if (grid[cell] === d) {
          alreadyInBox = true;
          break;
        }
        if (grid[cell] === 0 && hasCandidate(candidates[cell] ?? 0, d)) {
          cellsWithDigit.push(cell);
        }
      }
      if (alreadyInBox || cellsWithDigit.length < 2 || cellsWithDigit.length > 3) continue;

      const sameRow = cellsWithDigit.every((c) => rowOf(c) === rowOf(cellsWithDigit[0]!));
      if (sameRow) {
        const r = rowOf(cellsWithDigit[0]!);
        const eliminations: CandidateElimination[] = [];
        for (let c = 0; c < GRID_SIZE; c++) {
          const target = r * GRID_SIZE + c;
          if (boxOf(target) === b) continue;
          if (grid[target] === 0 && hasCandidate(candidates[target] ?? 0, d)) {
            eliminations.push({ cell: target, values: [d] });
          }
        }
        if (eliminations.length > 0) {
          return {
            technique: 'pointing',
            cells: cellsWithDigit,
            eliminations,
            explanationKey: 'hint.technique.pointing',
          };
        }
      }

      const sameCol = cellsWithDigit.every((c) => colOf(c) === colOf(cellsWithDigit[0]!));
      if (sameCol) {
        const c = colOf(cellsWithDigit[0]!);
        const eliminations: CandidateElimination[] = [];
        for (let r = 0; r < GRID_SIZE; r++) {
          const target = r * GRID_SIZE + c;
          if (boxOf(target) === b) continue;
          if (grid[target] === 0 && hasCandidate(candidates[target] ?? 0, d)) {
            eliminations.push({ cell: target, values: [d] });
          }
        }
        if (eliminations.length > 0) {
          return {
            technique: 'pointing',
            cells: cellsWithDigit,
            eliminations,
            explanationKey: 'hint.technique.pointing',
          };
        }
      }
    }
  }
  return null;
}

// Box-Line Reduction (Claiming): Bir satir veya sutundaki bir rakamin tum adaylari tek bir 3x3 kutudaysa,
// o kutunun satir/sutun disindaki hucrelerinden bu aday elenir.
export function findBoxLine(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  const units = getAllUnits();
  for (let u = 0; u < GRID_SIZE * 2; u++) {
    const lineUnit = units[u]!;
    for (let d = 1; d <= 9; d++) {
      const cellsWithDigit: number[] = [];
      let alreadyInLine = false;
      for (let i = 0; i < lineUnit.cells.length; i++) {
        const cell = lineUnit.cells[i]!;
        if (grid[cell] === d) {
          alreadyInLine = true;
          break;
        }
        if (grid[cell] === 0 && hasCandidate(candidates[cell] ?? 0, d)) {
          cellsWithDigit.push(cell);
        }
      }
      if (alreadyInLine || cellsWithDigit.length < 2 || cellsWithDigit.length > 3) continue;

      const targetBox = boxOf(cellsWithDigit[0]!);
      if (!cellsWithDigit.every((c) => boxOf(c) === targetBox)) continue;

      const boxUnit = units[GRID_SIZE * 2 + targetBox]!;
      const eliminations: CandidateElimination[] = [];
      for (let i = 0; i < boxUnit.cells.length; i++) {
        const target = boxUnit.cells[i]!;
        if (cellsWithDigit.includes(target)) continue;
        if (grid[target] === 0 && hasCandidate(candidates[target] ?? 0, d)) {
          eliminations.push({ cell: target, values: [d] });
        }
      }

      if (eliminations.length > 0) {
        return {
          technique: 'boxLine',
          cells: cellsWithDigit,
          eliminations,
          explanationKey: 'hint.technique.boxLine',
        };
      }
    }
  }
  return null;
}

export function applyEliminations(
  candidates: CandidateBoard,
  eliminations: readonly CandidateElimination[],
): void {
  for (const elim of eliminations) {
    let mask = candidates[elim.cell] ?? 0;
    for (const v of elim.values) {
      mask = clearCandidate(mask, v);
    }
    candidates[elim.cell] = mask;
  }
}

export function boxStartIndex(box: number): number {
  const br = Math.floor(box / BOX_SIZE) * BOX_SIZE;
  const bc = (box % BOX_SIZE) * BOX_SIZE;
  return br * GRID_SIZE + bc;
}