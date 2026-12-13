import { getAllUnits, type Grid } from '../grid';
import {
  candidateCount,
  candidateList,
  hasCandidate,
  type CandidateBoard,
  type CandidateElimination,
  type SolveStep,
} from './types';

function combinations<T>(items: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const res: T[][] = [];
  for (let i = 0; i <= items.length - k; i++) {
    const head = items[i]!;
    const rest = combinations(items.slice(i + 1), k - 1);
    for (const tail of rest) {
      res.push([head, ...tail]);
    }
  }
  return res;
}

export function findNakedPair(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  const units = getAllUnits();
  for (let u = 0; u < units.length; u++) {
    const unit = units[u]!;
    const pairCells = unit.cells.filter(
      (cell) => grid[cell] === 0 && candidateCount(candidates[cell] ?? 0) === 2,
    );
    if (pairCells.length < 2) continue;

    for (let i = 0; i < pairCells.length - 1; i++) {
      const a = pairCells[i]!;
      const maskA = candidates[a] ?? 0;
      for (let j = i + 1; j < pairCells.length; j++) {
        const b = pairCells[j]!;
        const maskB = candidates[b] ?? 0;
        if (maskA !== maskB) continue;

        const digits = candidateList(maskA);
        const eliminations: CandidateElimination[] = [];
        for (let k = 0; k < unit.cells.length; k++) {
          const target = unit.cells[k]!;
          if (target === a || target === b || grid[target] !== 0) continue;
          const targetMask = candidates[target] ?? 0;
          const removed = digits.filter((d) => hasCandidate(targetMask, d));
          if (removed.length > 0) {
            eliminations.push({ cell: target, values: removed });
          }
        }
        if (eliminations.length > 0) {
          return {
            technique: 'nakedPair',
            cells: [a, b],
            eliminations,
            explanationKey: 'hint.technique.nakedPair',
          };
        }
      }
    }
  }
  return null;
}

export function findHiddenPair(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  const units = getAllUnits();
  for (let u = 0; u < units.length; u++) {
    const unit = units[u]!;
    const digitPositions: number[][] = Array.from({ length: 10 }, () => []);
    for (let d = 1; d <= 9; d++) {
      for (let i = 0; i < unit.cells.length; i++) {
        const cell = unit.cells[i]!;
        if (grid[cell] === 0 && hasCandidate(candidates[cell] ?? 0, d)) {
          digitPositions[d]!.push(cell);
        }
      }
    }

    const pairDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
      (d) => digitPositions[d]!.length === 2,
    );
    if (pairDigits.length < 2) continue;

    for (let i = 0; i < pairDigits.length - 1; i++) {
      const d1 = pairDigits[i]!;
      const pos1 = digitPositions[d1]!;
      for (let j = i + 1; j < pairDigits.length; j++) {
        const d2 = pairDigits[j]!;
        const pos2 = digitPositions[d2]!;
        if (pos1[0] !== pos2[0] || pos1[1] !== pos2[1]) continue;

        const cells = [pos1[0]!, pos1[1]!];
        const eliminations: CandidateElimination[] = [];
        for (const cell of cells) {
          const cellMask = candidates[cell] ?? 0;
          const extras = candidateList(cellMask).filter((d) => d !== d1 && d !== d2);
          if (extras.length > 0) {
            eliminations.push({ cell, values: extras });
          }
        }
        if (eliminations.length > 0) {
          return {
            technique: 'hiddenPair',
            cells,
            eliminations,
            explanationKey: 'hint.technique.hiddenPair',
          };
        }
      }
    }
  }
  return null;
}

export function findNakedTriple(grid: Grid, candidates: CandidateBoard): SolveStep | null {
  const units = getAllUnits();
  for (let u = 0; u < units.length; u++) {
    const unit = units[u]!;
    const eligible = unit.cells.filter((cell) => {
      if (grid[cell] !== 0) return false;
      const cnt = candidateCount(candidates[cell] ?? 0);
      return cnt >= 2 && cnt <= 3;
    });
    if (eligible.length < 3) continue;

    const triples = combinations(eligible, 3);
    for (const triple of triples) {
      let unionMask = 0;
      for (const c of triple) {
        unionMask |= candidates[c] ?? 0;
      }
      if (candidateCount(unionMask) !== 3) continue;

      const digits = candidateList(unionMask);
      const eliminations: CandidateElimination[] = [];
      for (let k = 0; k < unit.cells.length; k++) {
        const target = unit.cells[k]!;
        if (triple.includes(target) || grid[target] !== 0) continue;
        const targetMask = candidates[target] ?? 0;
        const removed = digits.filter((d) => hasCandidate(targetMask, d));
        if (removed.length > 0) {
          eliminations.push({ cell: target, values: removed });
        }
      }
      if (eliminations.length > 0) {
        return {
          technique: 'nakedTriple',
          cells: triple,
          eliminations,
          explanationKey: 'hint.technique.nakedTriple',
        };
      }
    }
  }
  return null;
}