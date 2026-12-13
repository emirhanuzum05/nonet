import { CELL_COUNT, cloneGrid, getPeers, type Grid } from '../engine';
import {
  clearCandidate,
  hasCandidate,
  setCandidate,
  type CandidateBoard,
} from '../engine/techniques';

export type HistoryEventType = 'setValue' | 'clearValue' | 'toggleNote' | 'undo';

export interface HistoryEvent {
  readonly t: number;
  readonly type: HistoryEventType;
  readonly cell: number;
  readonly from: number; // Onceki rakam (0..9) veya onceki not bitmaskesi
  readonly to: number;   // Yeni rakam (0..9) veya yeni not bitmaskesi
}

export interface DerivedBoardState {
  readonly grid: Grid;
  readonly notes: CandidateBoard;
  readonly moveCount: number;
}

function isDigitEvent(type: HistoryEventType): type is 'setValue' | 'clearValue' {
  return type === 'setValue' || type === 'clearValue';
}

function isUndoableEvent(ev: HistoryEvent): boolean {
  return ev.type !== 'undo' && ev.cell >= 0 && ev.cell < CELL_COUNT;
}

export function deriveBoardFromHistory(
  initialPuzzle: ArrayLike<number>,
  history: readonly HistoryEvent[],
): DerivedBoardState {
  const grid = cloneGrid(initialPuzzle);
  const notes = new Uint16Array(CELL_COUNT);

  // Geri alma da bir olaydir: her 'undo' olayi kendinden onceki en son geri alinabilir olayi iptal eder.
  const undoneIndices = new Set<number>();
  for (let i = 0; i < history.length; i++) {
    const ev = history[i]!;
    if (ev.type !== 'undo') continue;
    for (let j = i - 1; j >= 0; j--) {
      if (!undoneIndices.has(j) && isUndoableEvent(history[j]!)) {
        undoneIndices.add(j);
        break;
      }
    }
  }

  // Once kalem notlarini aktif olaylara gore uygula, sonra kesin rakamlari yerlestir
  // ve otomatik kalem notu temizleme (Auto-Clean Notes) kurallarini islet.
  const activeDigitEvents: Array<{ cell: number; value: number }> = [];
  let moveCount = 0;

  for (let i = 0; i < history.length; i++) {
    const ev = history[i]!;
    if (ev.type === 'undo') {
      moveCount += 1;
      continue;
    }
    if (undoneIndices.has(i)) continue;
    if (ev.cell < 0 || ev.cell >= CELL_COUNT) continue;
    if ((initialPuzzle[ev.cell] ?? 0) !== 0) continue;

    moveCount += 1;
    if (ev.type === 'toggleNote') {
      notes[ev.cell] = ev.to;
    } else if (isDigitEvent(ev.type)) {
      activeDigitEvents.push({ cell: ev.cell, value: ev.to });
    }
  }

  for (const item of activeDigitEvents) {
    grid[item.cell] = item.value;
    notes[item.cell] = 0;

    if (item.value >= 1 && item.value <= 9) {
      const peers = getPeers(item.cell);
      for (let pIdx = 0; pIdx < peers.length; pIdx++) {
        const peer = peers[pIdx]!;
        const curMask = notes[peer] ?? 0;
        if (hasCandidate(curMask, item.value)) {
          notes[peer] = clearCandidate(curMask, item.value);
        }
      }
    }
  }

  return { grid, notes, moveCount };
}

export function computeNextNoteMask(currentMask: number, digit: number): number {
  if (digit < 1 || digit > 9) return currentMask;
  return hasCandidate(currentMask, digit)
    ? clearCandidate(currentMask, digit)
    : setCandidate(currentMask, digit);
}

export function findLastUndoableEvent(history: readonly HistoryEvent[]): HistoryEvent | null {
  const undoneIndices = new Set<number>();
  for (let i = 0; i < history.length; i++) {
    const ev = history[i]!;
    if (ev.type !== 'undo') continue;
    for (let j = i - 1; j >= 0; j--) {
      if (!undoneIndices.has(j) && isUndoableEvent(history[j]!)) {
        undoneIndices.add(j);
        break;
      }
    }
  }

  for (let i = history.length - 1; i >= 0; i--) {
    const ev = history[i]!;
    if (!undoneIndices.has(i) && isUndoableEvent(ev)) {
      return ev;
    }
  }
  return null;
}