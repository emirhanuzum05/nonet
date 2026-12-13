import { create } from 'zustand';
import {
  CELL_COUNT,
  cloneGrid,
  createEmptyGrid,
  findConflictingCells,
  generatePuzzle,
  isGridSolved,
  type CandidateElimination,
  type Difficulty,
  type Grid,
  type HintTier,
  type PlacementAction,
  type TechniqueId,
} from '../engine';
import {
  clearCandidate,
  type CandidateBoard,
} from '../engine/techniques';
import {
  DEFAULT_PREFS,
  DEFAULT_STATS,
  exportBackupJson,
  importBackupJson,
  loadActiveGameLocal,
  loadPrefsLocal,
  loadStatsLocal,
  saveActiveGameLocal,
  savePrefsLocal,
  saveStatsLocal,
  type PersistedPrefs,
  type PersistedStats,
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
import { evaluateTheoryConflicts } from './goldenStitch';
import {
  formatLocalDateKey,
  getDailyDifficultyForDate,
  getDailySeed,
  recordDailyCompletion,
} from '../features/daily/dailyEngine';
import {
  createInitialLitBoxes,
  ensureLanternHasProgress,
  getVisibleInitialPuzzle,
  INITIAL_LANTERN,
  isCellLit,
  revealBoxOnUnitComplete,
  type LanternState,
} from './modes/lantern';

export type ActiveOverlay = 'none' | 'difficulty' | 'prefs';

export type ActiveHintState =
  | {
      readonly kind: 'error';
      readonly conflictCells: readonly number[];
    }
  | {
      readonly kind: 'technique';
      readonly tier: HintTier;
      readonly technique: TechniqueId;
      readonly regionCells: readonly number[];
      readonly evidenceCells: readonly number[];
      readonly placement?: PlacementAction;
      readonly eliminations: readonly CandidateElimination[];
    }
  | null;

export interface GameStore {
  seed: string;
  isDaily: boolean;
  dailyDateKey: string | null;
  targetDifficulty: Difficulty;
  difficulty: Difficulty;
  rawPuzzle: Grid;
  initialPuzzle: Grid;
  solution: Grid;
  lantern: LanternState;
  history: HistoryEvent[];
  grid: Grid;
  notes: CandidateBoard;
  theoryMode: boolean;
  theoryGrid: Grid;
  activeHint: ActiveHintState;
  completionNotice: string | null;
  selectedCell: number | null;
  noteMode: boolean;
  lockedDigit: number | null;
  activeOverlay: ActiveOverlay;
  theme: ThemeId;
  leftHanded: boolean;
  showTimer: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  pureMode: boolean;
  elapsedSeconds: number;
  isSolved: boolean;
  finaleDismissed: boolean;
  finaleActiveCell: number | null;
  stats: PersistedStats;
  isGenerating: boolean;
  hydrated: boolean;
  poppedCell: number | null;
  popSeq: number;
  waveDelays: Record<number, number>;
  waveSeq: number;
  nineGlowCells: readonly number[];
  nineGlowSeq: number;

  hydrate: () => Promise<void>;
  startNewGame: (difficulty: Difficulty, options?: { lanternMode?: boolean }) => Promise<void>;
  startDailyGame: () => void;
  startSeedGame: (seed: string, difficulty?: Difficulty) => void;
  selectCell: (cell: number | null) => void;
  toggleNoteMode: () => void;
  toggleTheoryMode: () => void;
  clearTheoryLayer: () => void;
  commitTheoryToReal: () => void;
  requestHint: () => void;
  advanceHintTier: () => void;
  applyHint: () => void;
  clearHint: () => void;
  dismissCompletionNotice: () => void;
  dismissFinale: () => void;
  setFinaleActiveCell: (cell: number | null) => void;
  setLockedDigit: (digit: number | null) => void;
  inputDigit: (digit: number, options?: { forceNote?: boolean; targetCell?: number }) => void;
  clearCell: (targetCell?: number) => void;
  undo: () => void;
  setOverlay: (overlay: ActiveOverlay) => void;
  updatePrefs: (patch: Partial<PersistedPrefs>) => void;
  exportBackup: () => string;
  importBackup: (rawJson: string) => boolean;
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
      rawPuzzle: gen.puzzle,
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
      rawPuzzle: empty,
      initialPuzzle: empty,
      solution: empty,
      history: [] as HistoryEvent[],
      grid: empty,
      notes: new Uint16Array(CELL_COUNT),
    };
  }
}

function computeLogicHintForGrid(grid: Grid, solution: Grid, tier: HintTier): ActiveHintState {
  const wrongCells: number[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const gVal = grid[i] ?? 0;
    const sVal = solution[i] ?? 0;
    if (gVal !== 0 && sVal !== 0 && gVal !== sVal) {
      wrongCells.push(i);
    }
  }
  if (wrongCells.length > 0) {
    return { kind: 'error', conflictCells: wrongCells };
  }

  const candidates = new Uint16Array(CELL_COUNT);
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((grid[cell] ?? 0) !== 0) continue;
    let mask = 0b1111111110;
    const r = Math.floor(cell / 9);
    const c = cell % 9;
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 9; i++) {
      const rv = grid[r * 9 + i] ?? 0;
      const cv = grid[i * 9 + c] ?? 0;
      if (rv >= 1 && rv <= 9) mask &= ~(1 << rv);
      if (cv >= 1 && cv <= 9) mask &= ~(1 << cv);
    }
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 3; dc++) {
        const bv = grid[(br + dr) * 9 + (bc + dc)] ?? 0;
        if (bv >= 1 && bv <= 9) mask &= ~(1 << bv);
      }
    }
    candidates[cell] = mask;
  }

  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((grid[cell] ?? 0) !== 0) continue;
    const mask = candidates[cell] ?? 0;
    let cnt = 0;
    let soleDigit = 0;
    for (let d = 1; d <= 9; d++) {
      if (((mask >> d) & 1) !== 0) {
        cnt += 1;
        soleDigit = d;
      }
    }
    if (cnt === 1 && soleDigit !== 0) {
      const r = Math.floor(cell / 9);
      const region: number[] = [];
      for (let col = 0; col < 9; col++) region.push(r * 9 + col);
      return {
        kind: 'technique',
        tier,
        technique: 'nakedSingle',
        regionCells: region,
        evidenceCells: tier >= 3 ? [cell] : [],
        placement: { cell, value: soleDigit },
        eliminations: [],
      };
    }
  }

  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((grid[cell] ?? 0) === 0 && (solution[cell] ?? 0) !== 0) {
      const r = Math.floor(cell / 9);
      const region: number[] = [];
      for (let col = 0; col < 9; col++) region.push(r * 9 + col);
      return {
        kind: 'technique',
        tier,
        technique: 'hiddenSingle',
        regionCells: region,
        evidenceCells: tier >= 3 ? [cell] : [],
        placement: { cell, value: solution[cell]! },
        eliminations: [],
      };
    }
  }

  return null;
}

function finalizeCompletionIfNeeded(
  prevSolved: boolean,
  nextSolved: boolean,
  prevStats: PersistedStats,
  elapsedSeconds: number,
  isDaily: boolean,
  dailyDateKey: string | null,
): PersistedStats {
  if (prevSolved || !nextSolved) return prevStats;
  const nextCount = prevStats.completedCount + 1;
  const nextTotalSec = prevStats.totalSolvedSeconds + Math.max(1, elapsedSeconds);
  const nextBest =
    prevStats.bestSeconds === null
      ? elapsedSeconds
      : Math.min(prevStats.bestSeconds, elapsedSeconds);

  const todayKey = dailyDateKey ?? formatLocalDateKey(new Date());
  const nextStreak = isDaily
    ? recordDailyCompletion(prevStats.streak, todayKey)
    : prevStats.streak;

  const updated: PersistedStats = {
    completedCount: nextCount,
    totalSolvedSeconds: nextTotalSec,
    bestSeconds: nextBest,
    streak: nextStreak,
  };
  saveStatsLocal(updated);
  return updated;
}

const starter = buildInitialStarter();
const initialPrefs = (() => {
  try {
    return loadPrefsLocal();
  } catch {
    return DEFAULT_PREFS;
  }
})();
const initialStats = (() => {
  try {
    return loadStatsLocal();
  } catch {
    return DEFAULT_STATS;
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
  isDaily: false,
  dailyDateKey: null,
  targetDifficulty: starter.targetDifficulty,
  difficulty: starter.difficulty,
  rawPuzzle: starter.rawPuzzle,
  initialPuzzle: starter.initialPuzzle,
  solution: starter.solution,
  lantern: INITIAL_LANTERN,
  history: starter.history,
  grid: starter.grid,
  notes: starter.notes,
  theoryMode: false,
  theoryGrid: createEmptyGrid(),
  activeHint: null,
  completionNotice: null,
  selectedCell: 40,
  noteMode: false,
  lockedDigit: null,
  activeOverlay: 'none',
  theme: initialPrefs.theme,
  leftHanded: initialPrefs.leftHanded,
  showTimer: initialPrefs.showTimer,
  soundEnabled: initialPrefs.soundEnabled,
  hapticsEnabled: initialPrefs.hapticsEnabled,
  pureMode: initialPrefs.pureMode,
  elapsedSeconds: 0,
  isSolved: false,
  finaleDismissed: false,
  finaleActiveCell: null,
  stats: initialStats,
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
      const latestStats = loadStatsLocal();

      if (localSnap) {
        const puzzle = Uint8Array.from(localSnap.puzzle);
        const solution = Uint8Array.from(localSnap.solution);
        const history =
          idbHistory && idbHistory.length >= localSnap.history.length
            ? idbHistory
            : localSnap.history;
        const derived = deriveBoardFromHistory(puzzle, history);
        const solved = isGridSolved(derived.grid);
        const isDaily = localSnap.seed.includes('|');
        const dateKey = isDaily ? localSnap.seed.split('|')[1] ?? null : null;

        set({
          seed: localSnap.seed,
          isDaily,
          dailyDateKey: dateKey,
          targetDifficulty: localSnap.targetDifficulty,
          difficulty: localSnap.difficulty,
          rawPuzzle: puzzle,
          initialPuzzle: puzzle,
          solution,
          lantern: INITIAL_LANTERN,
          history,
          grid: derived.grid,
          notes: derived.notes,
          theoryMode: false,
          theoryGrid: createEmptyGrid(),
          activeHint: null,
          completionNotice: null,
          elapsedSeconds: localSnap.elapsedSeconds ?? 0,
          isSolved: solved,
          finaleDismissed: false,
          finaleActiveCell: null,
          stats: latestStats,
          hydrated: true,
        });
        return;
      }
      set({ stats: latestStats });
    } catch {
      // Kayitli veri bozuksa mevcut baslangic tahtasi ile devam et
    }

    set({ hydrated: true });
    persistSnapshot(get());
  },

  startNewGame: async (difficulty, options) => {
    const lanternEnabled = Boolean(options?.lanternMode);
    set({
      isGenerating: true,
      activeOverlay: 'none',
      lockedDigit: null,
      activeHint: null,
      completionNotice: null,
      theoryMode: false,
      theoryGrid: createEmptyGrid(),
      waveDelays: {},
      nineGlowCells: [],
      finaleDismissed: false,
      finaleActiveCell: null,
    });
    try {
      const next = await puzzlePool.acquire(difficulty);
      const history: HistoryEvent[] = [];
      let lanternState: LanternState = INITIAL_LANTERN;
      let effectiveInitial = next.puzzle;

      if (lanternEnabled) {
        lanternState = ensureLanternHasProgress(next.puzzle, {
          enabled: true,
          litBoxes: createInitialLitBoxes(),
        });
        effectiveInitial = getVisibleInitialPuzzle(next.puzzle, lanternState);
      }

      const derived = deriveBoardFromHistory(effectiveInitial, history);
      const firstEmpty = Array.from(effectiveInitial).findIndex(
        (v, idx) => v === 0 && (!lanternEnabled || isCellLit(lanternState.litBoxes, idx)),
      );

      set({
        seed: next.seed,
        isDaily: false,
        dailyDateKey: null,
        targetDifficulty: next.targetDifficulty,
        difficulty: next.difficulty,
        rawPuzzle: next.puzzle,
        initialPuzzle: effectiveInitial,
        solution: next.solution,
        lantern: lanternState,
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

  startDailyGame: () => {
    const now = new Date();
    const dateKey = formatLocalDateKey(now);
    const seed = getDailySeed(dateKey);
    const diff = getDailyDifficultyForDate(now);
    const gen = generatePuzzle(seed, diff);
    const history: HistoryEvent[] = [];
    const derived = deriveBoardFromHistory(gen.puzzle, history);
    const firstEmpty = Array.from(gen.puzzle).findIndex((v) => v === 0);

    set({
      seed: gen.seed,
      isDaily: true,
      dailyDateKey: dateKey,
      targetDifficulty: gen.targetDifficulty,
      difficulty: gen.difficulty,
      rawPuzzle: gen.puzzle,
      initialPuzzle: gen.puzzle,
      solution: gen.solution,
      lantern: INITIAL_LANTERN,
      history,
      grid: derived.grid,
      notes: derived.notes,
      selectedCell: firstEmpty >= 0 ? firstEmpty : 0,
      noteMode: false,
      lockedDigit: null,
      activeOverlay: 'none',
      activeHint: null,
      completionNotice: null,
      theoryMode: false,
      theoryGrid: createEmptyGrid(),
      elapsedSeconds: 0,
      isSolved: false,
      finaleDismissed: false,
      finaleActiveCell: null,
      waveDelays: {},
      nineGlowCells: [],
    });
    persistSnapshot(get());
  },

  startSeedGame: (seed, difficulty = 'medium') => {
    const cleanSeed = seed.trim();
    if (!cleanSeed) return;
    const gen = generatePuzzle(cleanSeed, difficulty);
    const history: HistoryEvent[] = [];
    const derived = deriveBoardFromHistory(gen.puzzle, history);
    const firstEmpty = Array.from(gen.puzzle).findIndex((v) => v === 0);

    set({
      seed: gen.seed,
      isDaily: cleanSeed.includes('|'),
      dailyDateKey: cleanSeed.includes('|') ? cleanSeed.split('|')[1] ?? null : null,
      targetDifficulty: gen.targetDifficulty,
      difficulty: gen.difficulty,
      rawPuzzle: gen.puzzle,
      initialPuzzle: gen.puzzle,
      solution: gen.solution,
      lantern: INITIAL_LANTERN,
      history,
      grid: derived.grid,
      notes: derived.notes,
      selectedCell: firstEmpty >= 0 ? firstEmpty : 0,
      noteMode: false,
      lockedDigit: null,
      activeOverlay: 'none',
      activeHint: null,
      completionNotice: null,
      theoryMode: false,
      theoryGrid: createEmptyGrid(),
      elapsedSeconds: 0,
      isSolved: false,
      finaleDismissed: false,
      finaleActiveCell: null,
      waveDelays: {},
      nineGlowCells: [],
    });
    persistSnapshot(get());
  },

  selectCell: (cell) => {
    if (cell !== null && (cell < 0 || cell >= CELL_COUNT)) return;
    const { lantern } = get();
    if (cell !== null && lantern.enabled && !isCellLit(lantern.litBoxes, cell)) {
      return;
    }
    set({ selectedCell: cell });
  },

  toggleNoteMode: () => {
    soundEngine.unlock();
    set((s) => ({ noteMode: !s.noteMode }));
  },

  toggleTheoryMode: () => {
    soundEngine.unlock();
    set((s) => ({
      theoryMode: !s.theoryMode,
      activeHint: null,
      completionNotice: null,
    }));
  },

  clearTheoryLayer: () => {
    set({ theoryGrid: createEmptyGrid(), completionNotice: null });
  },

  commitTheoryToReal: () => {
    const state = get();
    const conflict = evaluateTheoryConflicts(state.grid, state.theoryGrid);
    if (conflict.hasConflict) return;

    const nextHistory = state.history.slice();
    let changed = false;

    for (let cell = 0; cell < CELL_COUNT; cell++) {
      const tVal = state.theoryGrid[cell] ?? 0;
      if (tVal === 0) continue;
      if ((state.initialPuzzle[cell] ?? 0) !== 0) continue;
      if (state.lantern.enabled && !isCellLit(state.lantern.litBoxes, cell)) continue;
      const curVal = state.grid[cell] ?? 0;
      if (curVal !== tVal) {
        nextHistory.push({
          t: Date.now(),
          type: 'setValue',
          cell,
          from: curVal,
          to: tVal,
        });
        changed = true;
      }
    }

    if (!changed) {
      set({ theoryMode: false, theoryGrid: createEmptyGrid() });
      return;
    }

    const derived = deriveBoardFromHistory(state.initialPuzzle, nextHistory);
    const solved = isGridSolved(derived.grid);
    const nextStats = finalizeCompletionIfNeeded(
      state.isSolved,
      solved,
      state.stats,
      state.elapsedSeconds,
      state.isDaily,
      state.dailyDateKey,
    );
    soundEngine.playChord([1, 3, 5, 8]);
    hapticsEngine.onUnitComplete();

    set({
      history: nextHistory,
      grid: derived.grid,
      notes: derived.notes,
      theoryMode: false,
      theoryGrid: createEmptyGrid(),
      isSolved: solved,
      finaleDismissed: false,
      stats: nextStats,
      completionNotice: solved
        ? null
        : state.pureMode &&
            Array.from(derived.grid).every((v) => v !== 0)
          ? 'Tahta dolu ama bazı rakamlar uyuşmuyor; dikişleri kontrol et.'
          : null,
    });
    persistSnapshot({ ...get(), history: nextHistory });
  },

  requestHint: () => {
    soundEngine.unlock();
    const state = get();
    const hint = computeLogicHintForGrid(state.grid, state.solution, 1);
    set({ activeHint: hint, theoryMode: false });
  },

  advanceHintTier: () => {
    const state = get();
    if (!state.activeHint || state.activeHint.kind !== 'technique') return;
    const nextTier = Math.min(3, state.activeHint.tier + 1) as HintTier;
    const updated = computeLogicHintForGrid(state.grid, state.solution, nextTier);
    set({ activeHint: updated });
  },

  applyHint: () => {
    const state = get();
    if (!state.activeHint || state.activeHint.kind !== 'technique') return;

    const hint = state.activeHint;
    if (hint.placement) {
      set({ activeHint: null });
      get().inputDigit(hint.placement.value, {
        forceNote: false,
        targetCell: hint.placement.cell,
      });
      return;
    }

    if (hint.eliminations.length > 0) {
      const nextNotes = new Uint16Array(state.notes);
      for (const elim of hint.eliminations) {
        let m = nextNotes[elim.cell] ?? 0;
        for (const d of elim.values) {
          m = clearCandidate(m, d);
        }
        nextNotes[elim.cell] = m;
      }
      set({ notes: nextNotes, activeHint: null });
    }
  },

  clearHint: () => {
    set({ activeHint: null });
  },

  dismissCompletionNotice: () => {
    set({ completionNotice: null });
  },

  dismissFinale: () => {
    set({ finaleDismissed: true, finaleActiveCell: null });
  },

  setFinaleActiveCell: (cell) => {
    set({ finaleActiveCell: cell });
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
    if (state.lantern.enabled && !isCellLit(state.lantern.litBoxes, cell)) return;

    if (state.theoryMode && !options?.forceNote) {
      if ((state.grid[cell] ?? 0) !== 0) return;
      const nextTheory = cloneGrid(state.theoryGrid);
      const curT = nextTheory[cell] ?? 0;
      nextTheory[cell] = curT === digit ? 0 : digit;
      soundEngine.playDigit(digit);
      hapticsEngine.onDigit();
      set({
        theoryGrid: nextTheory,
        poppedCell: cell,
        popSeq: state.popSeq + 1,
        completionNotice: null,
      });
      return;
    }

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

    let nextLantern = state.lantern;
    let nextInitialPuzzle = state.initialPuzzle;
    let finalDerived = derived;

    if (state.lantern.enabled) {
      nextLantern = revealBoxOnUnitComplete(nextLantern, wave.completedUnitCount);
      nextLantern = ensureLanternHasProgress(derived.grid, nextLantern);
      nextInitialPuzzle = getVisibleInitialPuzzle(state.rawPuzzle, nextLantern);
      finalDerived = deriveBoardFromHistory(nextInitialPuzzle, nextHistory);
    }

    const unitConflicts = findConflictingCells(finalDerived.grid);
    const expectedDigit = state.solution[cell] ?? 0;
    const isWrongDigit = nextVal !== 0 && expectedDigit !== 0 && nextVal !== expectedDigit;
    const hasNewConflict =
      nextVal !== 0 && (unitConflicts.includes(cell) || (!state.pureMode && isWrongDigit));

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

    const allFilled = Array.from(finalDerived.grid).every((v) => v !== 0);
    const solved = isGridSolved(finalDerived.grid);
    const nextStats = finalizeCompletionIfNeeded(
      state.isSolved,
      solved,
      state.stats,
      state.elapsedSeconds,
      state.isDaily,
      state.dailyDateKey,
    );
    const notice =
      allFilled && !solved
        ? 'Tahta tamamlandı ama bazı hücreler doğru değil; çatlak veya dikişleri kontrol et.'
        : null;

    set({
      history: nextHistory,
      initialPuzzle: nextInitialPuzzle,
      lantern: nextLantern,
      grid: finalDerived.grid,
      notes: finalDerived.notes,
      isSolved: solved,
      finaleDismissed: solved ? false : state.finaleDismissed,
      stats: nextStats,
      completionNotice: notice,
      poppedCell: nextVal !== 0 ? cell : null,
      popSeq: nextVal !== 0 ? state.popSeq + 1 : state.popSeq,
      waveDelays: wave.delaysMs,
      waveSeq: wave.completedUnitCount > 0 ? state.waveSeq + 1 : state.waveSeq,
      nineGlowCells: wave.nineCompleteCells,
      nineGlowSeq: wave.nineCompleteCells.length > 0 ? state.nineGlowSeq + 1 : state.nineGlowSeq,
    });
    persistSnapshot({ ...get(), initialPuzzle: nextInitialPuzzle, history: nextHistory });
  },

  clearCell: (targetCell) => {
    soundEngine.unlock();
    const state = get();
    const cell = targetCell ?? state.selectedCell;
    if (cell === null || cell < 0 || cell >= CELL_COUNT) return;
    if ((state.initialPuzzle[cell] ?? 0) !== 0) return;
    if (state.lantern.enabled && !isCellLit(state.lantern.litBoxes, cell)) return;

    if (state.theoryMode && (state.theoryGrid[cell] ?? 0) !== 0) {
      const nextTheory = cloneGrid(state.theoryGrid);
      nextTheory[cell] = 0;
      hapticsEngine.onDigit();
      set({ theoryGrid: nextTheory, completionNotice: null });
      return;
    }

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
      isSolved: isGridSolved(derived.grid),
      completionNotice: null,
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
      isSolved: isGridSolved(derived.grid),
      completionNotice: null,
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
      pureMode: patch.pureMode ?? get().pureMode,
    };
    soundEngine.setEnabled(nextPrefs.soundEnabled);
    hapticsEngine.setEnabled(nextPrefs.hapticsEnabled);
    savePrefsLocal(nextPrefs);
    set(nextPrefs);
  },

  exportBackup: () => exportBackupJson(),

  importBackup: (rawJson) => {
    const ok = importBackupJson(rawJson);
    if (!ok) return false;
    const prefs = loadPrefsLocal();
    const stats = loadStatsLocal();
    soundEngine.setEnabled(prefs.soundEnabled);
    hapticsEngine.setEnabled(prefs.hapticsEnabled);
    set({
      ...prefs,
      stats,
    });
    void get().hydrate();
    return true;
  },

  tickSecond: () => {
    const s = get();
    if (s.activeOverlay !== 'none' || s.isGenerating || s.isSolved) return;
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