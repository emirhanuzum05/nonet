import { create } from 'zustand';
import {
  CELL_COUNT,
  cloneGrid,
  createEmptyGrid,
  findConflictingCells,
  generatePuzzle,
  type Difficulty,
  type Grid,
} from '../engine';
import type { CandidateBoard } from '../engine/techniques';
import {
  DEFAULT_PREFS,
  loadActiveGameLocal,
  loadPrefsLocal,
  saveActiveGameLocal,
  savePrefsLocal,
  type PersistedPrefs,
  type ThemeId,
} from '../storage/local';
import { loadHistoryFromIdb, saveHistoryToIdb } from '../storage/idb';
import {
  computeNextNoteMask,
  deriveBoardFromHistory,
  findLastUndoableEvent,
  type HistoryEvent,
} from './history';
import { puzzlePool } from './puzzlePool';
import { computeCompletionWave, hapticsEngine, soundEngine } from '../juice';

export type ActiveOverlay = 'none' | 'difficulty' | 'prefs';

export interface GameStore {
  seed: string;
  targetDifficulty: Difficulty;
  difficulty: Difficulty;
  initialPuzzle: Grid;
  solution: Grid;
  history: HistoryEvent[];
  grid: Grid;
  notes: CandidateBoard;
  selectedCell: number | null;
  noteMode: boolean;
  lockedDigit: number | null;
  activeOverlay: ActiveOverlay;
  theme: ThemeId;
  leftHanded: boolean;
  showTimer: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  elapsedSeconds: number;
  isSolved: boolean;
  isGenerating: boolean;
  hydrated: boolean;
  poppedCell: number | null;
  popSeq: number;
  waveDelays: Record<number, number>;
  waveSeq: number;
  nineGlowCells: readonly number[];
  nineGlowSeq: number;

  hydrate: () => Promise<void>;
  startNewGame: (difficulty: Difficulty) => Promise<void>;
  selectCell: (cell: number | null) => void;
  toggleNoteMode: () => void;
  setLockedDigit: (digit: number | null) => void;
  inputDigit: (digit: number, options?: { forceNote?: boolean; targetCell?: number }) => void;
  clearCell: (targetCell?: number) => void;
  undo: () => void;
  setOverlay: (overlay: ActiveOverlay) => void;
  updatePrefs: (patch: Partial<PersistedPrefs>) => void;
  tickSecond: () => void;
  persistNow: () => void;
}

function buildInitialStarter() {
  try {
    const gen = generatePuzzle('nonet:starter:v1', 'easy');
    const history: HistoryEvent[] = [];
    const derived = deriveBoardFromHistory(gen.puzzle, history);
    return {
      seed: gen.seed,
      targetDifficulty: gen.targetDifficulty,
      difficulty: gen.difficulty,
      initialPuzzle: gen.puzzle,
      solution: gen.solution,
      history,
      grid: derived.grid,
      notes: derived.notes,
    };
  } catch {
    const empty = createEmptyGrid();
    return {
      seed: 'nonet:starter:fallback',
      targetDifficulty: 'easy' as Difficulty,
      difficulty: 'easy' as Difficulty,
      initialPuzzle: empty,
      solution: empty,
      history: [] as HistoryEvent[],
      grid: empty,
      notes: new Uint16Array(CELL_COUNT),
    };
  }
}

const starter = buildInitialStarter();
const initialPrefs = (() => {
  try {
    return loadPrefsLocal();
  } catch {
    return DEFAULT_PREFS;
  }
})();

soundEngine.setEnabled(initialPrefs.soundEnabled);
hapticsEngine.setEnabled(initialPrefs.hapticsEnabled);

function persistSnapshot(state: {
  seed: string;
  targetDifficulty: Difficulty;
  difficulty: Difficulty;
  initialPuzzle: Grid;
  solution: Grid;
  history: HistoryEvent[];
  elapsedSeconds: number;
}): void {
  try {
    saveActiveGameLocal({
      seed: state.seed,
      targetDifficulty: state.targetDifficulty,
      difficulty: state.difficulty,
      puzzle: Array.from(state.initialPuzzle),
      solution: Array.from(state.solution),
      history: state.history,
      elapsedSeconds: state.elapsedSeconds,
      updatedAt: Date.now(),
    });
    void saveHistoryToIdb(state.history);
  } catch {
    // Depolama hatasi arayuzu kilitlemesin
  }
}

export const useGameStore = create<GameStore>((set, get) => ({
  seed: starter.seed,
  targetDifficulty: starter.targetDifficulty,
  difficulty: starter.difficulty,
  initialPuzzle: starter.initialPuzzle,
  solution: starter.solution,
  history: starter.history,
  grid: starter.grid,
  notes: starter.notes,
  selectedCell: 40,
  noteMode: false,
  lockedDigit: null,
  activeOverlay: 'none',
  theme: initialPrefs.theme,
  leftHanded: initialPrefs.leftHanded,
  showTimer: initialPrefs.showTimer,
  soundEnabled: initialPrefs.soundEnabled,
  hapticsEnabled: initialPrefs.hapticsEnabled,
  elapsedSeconds: 0,
  isSolved: false,
  isGenerating: false,
  hydrated: false,
  poppedCell: null,
  popSeq: 0,
  waveDelays: {},
  waveSeq: 0,
  nineGlowCells: [],
  nineGlowSeq: 0,

  hydrate: async () => {
    try {
      puzzlePool.warmAll();
    } catch {
      // Worker baslatilamazsa fallback devam etsin
    }

    try {
      const localSnap = loadActiveGameLocal();
      const idbHistory = await loadHistoryFromIdb();

      if (localSnap) {
        const puzzle = Uint8Array.from(localSnap.puzzle);
        const solution = Uint8Array.from(localSnap.solution);
        const history =
          idbHistory && idbHistory.length >= localSnap.history.length
            ? idbHistory
            : localSnap.history;
        const derived = deriveBoardFromHistory(puzzle, history);

        set({
          seed: localSnap.seed,
          targetDifficulty: localSnap.targetDifficulty,
          difficulty: localSnap.difficulty,
          initialPuzzle: puzzle,
          solution,
          history,
          grid: derived.grid,
          notes: derived.notes,
          elapsedSeconds: localSnap.elapsedSeconds ?? 0,
          hydrated: true,
        });
        return;
      }
    } catch {
      // Kayitli veri bozuksa mevcut baslangic tahtasi ile devam et
    }

    set({ hydrated: true });
    persistSnapshot(get());
  },

  startNewGame: async (difficulty) => {
    set({
      isGenerating: true,
      activeOverlay: 'none',
      lockedDigit: null,
      waveDelays: {},
      nineGlowCells: [],
    });
    try {
      const next = await puzzlePool.acquire(difficulty);
      const history: HistoryEvent[] = [];
      const derived = deriveBoardFromHistory(next.puzzle, history);
      const firstEmpty = Array.from(next.puzzle).findIndex((v) => v === 0);

      set({
        seed: next.seed,
        targetDifficulty: next.targetDifficulty,
        difficulty: next.difficulty,
        initialPuzzle: next.puzzle,
        solution: next.solution,
        history,
        grid: derived.grid,
        notes: derived.notes,
        selectedCell: firstEmpty >= 0 ? firstEmpty : 0,
        noteMode: false,
        lockedDigit: null,
        elapsedSeconds: 0,
        isSolved: false,
        isGenerating: false,
      });
      persistSnapshot(get());
    } catch {
      set({ isGenerating: false });
    }
  },

  selectCell: (cell) => {
    if (cell !== null && (cell < 0 || cell >= CELL_COUNT)) return;
    set({ selectedCell: cell });
  },

  toggleNoteMode: () => {
    soundEngine.unlock();
    set((s) => ({ noteMode: !s.noteMode }));
  },

  setLockedDigit: (digit) => {
    soundEngine.unlock();
    set({ lockedDigit: digit });
  },

  inputDigit: (digit, options) => {
    if (digit < 1 || digit > 9) return;
    soundEngine.unlock();
    const state = get();
    const cell = options?.targetCell ?? state.selectedCell;
    if (cell === null || cell < 0 || cell >= CELL_COUNT) return;
    if ((state.initialPuzzle[cell] ?? 0) !== 0) return;

    const useNote = options?.forceNote ?? state.noteMode;
    const nextHistory = state.history.slice();

    if (useNote) {
      const prevMask = state.notes[cell] ?? 0;
      const nextMask = computeNextNoteMask(prevMask, digit);
      if (prevMask === nextMask) return;
      nextHistory.push({
        t: Date.now(),
        type: 'toggleNote',
        cell,
        from: prevMask,
        to: nextMask,
      });
      const derived = deriveBoardFromHistory(state.initialPuzzle, nextHistory);
      soundEngine.playDigit(digit);
      hapticsEngine.onDigit();
      set({
        history: nextHistory,
        grid: derived.grid,
        notes: derived.notes,
        poppedCell: cell,
        popSeq: state.popSeq + 1,
      });
      persistSnapshot({ ...get(), history: nextHistory });
      return;
    }

    const currentVal = state.grid[cell] ?? 0;
    const nextVal = currentVal === digit ? 0 : digit;
    if (currentVal === nextVal) return;

    nextHistory.push({
      t: Date.now(),
      type: nextVal === 0 ? 'clearValue' : 'setValue',
      cell,
      from: currentVal,
      to: nextVal,
    });

    const prevGrid = state.grid;
    const derived = deriveBoardFromHistory(state.initialPuzzle, nextHistory);
    const wave =
      nextVal !== 0
        ? computeCompletionWave(prevGrid, derived.grid, cell)
        : { delaysMs: {}, nineCompleteCells: [], completedUnitCount: 0, chordNotes: [] };

    const conflicts = findConflictingCells(derived.grid);
    const hasNewConflict = nextVal !== 0 && conflicts.includes(cell);

    if (hasNewConflict) {
      soundEngine.playErrorThud();
      hapticsEngine.onError();
    } else if (nextVal !== 0) {
      soundEngine.playDigit(nextVal);
      hapticsEngine.onDigit();
    }

    if (wave.completedUnitCount > 0) {
      hapticsEngine.onUnitComplete();
    }
    if (wave.nineCompleteCells.length > 0) {
      hapticsEngine.onNineComplete();
    }
    if (wave.chordNotes.length > 0) {
      soundEngine.playChord(wave.chordNotes);
    }

    set({
      history: nextHistory,
      grid: derived.grid,
      notes: derived.notes,
      poppedCell: nextVal !== 0 ? cell : null,
      popSeq: nextVal !== 0 ? state.popSeq + 1 : state.popSeq,
      waveDelays: wave.delaysMs,
      waveSeq: wave.completedUnitCount > 0 ? state.waveSeq + 1 : state.waveSeq,
      nineGlowCells: wave.nineCompleteCells,
      nineGlowSeq: wave.nineCompleteCells.length > 0 ? state.nineGlowSeq + 1 : state.nineGlowSeq,
    });
    persistSnapshot({ ...get(), history: nextHistory });
  },

  clearCell: (targetCell) => {
    soundEngine.unlock();
    const state = get();
    const cell = targetCell ?? state.selectedCell;
    if (cell === null || cell < 0 || cell >= CELL_COUNT) return;
    if ((state.initialPuzzle[cell] ?? 0) !== 0) return;

    const currentVal = state.grid[cell] ?? 0;
    const currentMask = state.notes[cell] ?? 0;
    const nextHistory = state.history.slice();
    let changed = false;

    if (currentVal !== 0) {
      nextHistory.push({
        t: Date.now(),
        type: 'clearValue',
        cell,
        from: currentVal,
        to: 0,
      });
      changed = true;
    }

    if (currentMask !== 0) {
      nextHistory.push({
        t: Date.now(),
        type: 'toggleNote',
        cell,
        from: currentMask,
        to: 0,
      });
      changed = true;
    }

    if (!changed) return;
    const derived = deriveBoardFromHistory(state.initialPuzzle, nextHistory);
    hapticsEngine.onDigit();
    set({
      history: nextHistory,
      grid: derived.grid,
      notes: derived.notes,
    });
    persistSnapshot({ ...get(), history: nextHistory });
  },

  undo: () => {
    soundEngine.unlock();
    const state = get();
    const last = findLastUndoableEvent(state.history);
    if (!last) return;

    const nextHistory: HistoryEvent[] = [
      ...state.history,
      {
        t: Date.now(),
        type: 'undo',
        cell: last.cell,
        from: last.to,
        to: last.from,
      },
    ];

    const derived = deriveBoardFromHistory(state.initialPuzzle, nextHistory);
    hapticsEngine.onDigit();
    set({
      history: nextHistory,
      grid: derived.grid,
      notes: derived.notes,
      selectedCell: last.cell,
    });
    persistSnapshot({ ...get(), history: nextHistory });
  },

  setOverlay: (overlay) => {
    set({ activeOverlay: overlay });
  },

  updatePrefs: (patch) => {
    const nextPrefs: PersistedPrefs = {
      theme: patch.theme ?? get().theme,
      leftHanded: patch.leftHanded ?? get().leftHanded,
      showTimer: patch.showTimer ?? get().showTimer,
      soundEnabled: patch.soundEnabled ?? get().soundEnabled,
      hapticsEnabled: patch.hapticsEnabled ?? get().hapticsEnabled,
    };
    soundEngine.setEnabled(nextPrefs.soundEnabled);
    hapticsEngine.setEnabled(nextPrefs.hapticsEnabled);
    savePrefsLocal(nextPrefs);
    set(nextPrefs);
  },

  tickSecond: () => {
    const s = get();
    if (s.activeOverlay !== 'none' || s.isGenerating) return;
    const elapsedSeconds = s.elapsedSeconds + 1;
    set({ elapsedSeconds });
    if (elapsedSeconds % 10 === 0) {
      persistSnapshot({ ...get(), elapsedSeconds });
    }
  },

  persistNow: () => {
    persistSnapshot(get());
  },
}));

export function getCellAtPointer(
  boardRect: DOMRect,
  clientX: number,
  clientY: number,
): number | null {
  if (boardRect.width <= 0 || boardRect.height <= 0) return null;
  const relX = clientX - boardRect.left;
  const relY = clientY - boardRect.top;
  if (relX < 0 || relY < 0 || relX >= boardRect.width || relY >= boardRect.height) {
    return null;
  }
  const col = Math.min(8, Math.max(0, Math.floor((relX / boardRect.width) * 9)));
  const row = Math.min(8, Math.max(0, Math.floor((relY / boardRect.height) * 9)));
  return row * 9 + col;
}

export function stepCellByKey(current: number | null, key: string): number {
  const base = current ?? 0;
  const r = Math.floor(base / 9);
  const c = base % 9;
  if (key === 'ArrowRight') return r * 9 + ((c + 1) % 9);
  if (key === 'ArrowLeft') return r * 9 + ((c + 8) % 9);
  if (key === 'ArrowDown') return ((r + 1) % 9) * 9 + c;
  if (key === 'ArrowUp') return ((r + 8) % 9) * 9 + c;
  return base;
}

export function cloneReadonlyGrid(grid: Grid): Grid {
  return cloneGrid(grid);
}