import { CELL_COUNT, getPeers, type Grid } from '../engine';
import type { HistoryEvent } from './history';

export type CellStitchState = 'none' | 'cracked' | 'stitched';

export interface StitchBoardSummary {
  readonly states: readonly CellStitchState[];
  readonly wrongCells: readonly number[];
  readonly stitchedCells: readonly number[];
}

export function deriveStitchBoard(
  initialPuzzle: ArrayLike<number>,
  solution: ArrayLike<number>,
  grid: Grid,
  history: readonly HistoryEvent[],
  pureMode: boolean,
  isCompleted: boolean,
): StitchBoardSummary {
  const states: CellStitchState[] = new Array<CellStitchState>(CELL_COUNT).fill('none');
  const hadMistakeInHistory = new Uint8Array(CELL_COUNT);

  const undoneIndices = new Set<number>();
  for (let i = 0; i < history.length; i++) {
    const ev = history[i]!;
    if (ev.type !== 'undo') continue;
    for (let j = i - 1; j >= 0; j--) {
      if (!undoneIndices.has(j) && history[j]!.type !== 'undo') {
        undoneIndices.add(j);
        break;
      }
    }
  }

  for (let i = 0; i < history.length; i++) {
    if (undoneIndices.has(i)) continue;
    const ev = history[i]!;
    if (ev.type === 'setValue' && ev.cell >= 0 && ev.cell < CELL_COUNT) {
      const expected = solution[ev.cell] ?? 0;
      if (expected !== 0 && ev.to !== expected) {
        hadMistakeInHistory[ev.cell] = 1;
      }
    }
  }

  const wrongCells: number[] = [];
  const stitchedCells: number[] = [];

  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((initialPuzzle[cell] ?? 0) !== 0) continue;
    const cur = grid[cell] ?? 0;
    const exp = solution[cell] ?? 0;
    if (cur === 0 || exp === 0) continue;

    if (cur !== exp) {
      wrongCells.push(cell);
      if (!pureMode || isCompleted) {
        states[cell] = 'cracked';
      }
    } else if (hadMistakeInHistory[cell] === 1 && (!pureMode || isCompleted)) {
      states[cell] = 'stitched';
      stitchedCells.push(cell);
    }
  }

  return { states, wrongCells, stitchedCells };
}

export interface TheoryConflictReport {
  readonly hasConflict: boolean;
  readonly conflictingCells: readonly number[];
  readonly reasonKey: 'theory.conflict.unit' | 'theory.conflict.noCandidates' | null;
}

export function evaluateTheoryConflicts(
  baseGrid: Grid,
  theoryGrid: Grid,
): TheoryConflictReport {
  const merged = new Uint8Array(CELL_COUNT);
  for (let i = 0; i < CELL_COUNT; i++) {
    const tVal = theoryGrid[i] ?? 0;
    merged[i] = tVal !== 0 ? tVal : (baseGrid[i] ?? 0);
  }

  const conflictSet = new Set<number>();

  // 1. Birimde tekrar kontrolu (satir, sutun, 3x3 kutu)
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const val = merged[cell] ?? 0;
    if (val === 0) continue;
    const peers = getPeers(cell);
    for (let i = 0; i < peers.length; i++) {
      const p = peers[i]!;
      if (merged[p] === val) {
        conflictSet.add(cell);
        conflictSet.add(p);
      }
    }
  }

  if (conflictSet.size > 0) {
    return {
      hasConflict: true,
      conflictingCells: Array.from(conflictSet).sort((a, b) => a - b),
      reasonKey: 'theory.conflict.unit',
    };
  }

  // 2. Adaysiz bos hucre kontrolu
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((merged[cell] ?? 0) !== 0) continue;
    const used = new Uint8Array(10);
    const peers = getPeers(cell);
    for (let i = 0; i < peers.length; i++) {
      const pv = merged[peers[i]!] ?? 0;
      if (pv >= 1 && pv <= 9) used[pv] = 1;
    }
    let avail = 0;
    for (let d = 1; d <= 9; d++) {
      if (used[d] === 0) avail += 1;
    }
    if (avail === 0) {
      conflictSet.add(cell);
    }
  }

  if (conflictSet.size > 0) {
    return {
      hasConflict: true,
      conflictingCells: Array.from(conflictSet).sort((a, b) => a - b),
      reasonKey: 'theory.conflict.noCandidates',
    };
  }

  return {
    hasConflict: false,
    conflictingCells: [],
    reasonKey: null,
  };
}