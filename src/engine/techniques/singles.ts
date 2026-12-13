import { CELL_COUNT, getAllUnits, type Grid } from '../grid';
import {
  candidateCount,
  candidateList,
  type CandidateBoard,
  type SolveStep,
} from './types';

export function findNakedSingle(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (grid[cell] !== 0) continue;
    const mask = candidates[cell] ?? 0;
    if (candidateCount(mask) === 1) {
      const value = candidateList(mask)[0]!;
      return {
        technique: 'nakedSingle',
        cells: [cell],
        placement: { cell, value },
        eliminations: [],
        explanationKey: 'hint.technique.nakedSingle',
      };
    }
  }
  return null;
}

export function findHiddenSingle(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  const units = getAllUnits();
  for (let u = 0; u < units.length; u++) {
    const unit = units[u]!;
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      let alreadyPlaced = false;
      let foundCell = -1;
      let count = 0;

      for (let i = 0; i < unit.cells.length; i++) {
        const cell = unit.cells[i]!;
        if (grid[cell] === d) {
          alreadyPlaced = true;
          break;
        }
        if (grid[cell] === 0 && ((candidates[cell] ?? 0) & bit) !== 0) {
          foundCell = cell;
          count += 1;
          if (count > 1) break;
        }
      }

      if (!alreadyPlaced && count === 1 && foundCell !== -1) {
        return {
          technique: 'hiddenSingle',
          cells: [foundCell],
          placement: { cell: foundCell, value: d },
          eliminations: [],
          explanationKey: 'hint.technique.hiddenSingle',
        };
      }
    }
  }
  return null;
}