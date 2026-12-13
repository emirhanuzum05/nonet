import { CELL_COUNT, cloneGrid, getPeers, type Grid } from './grid';
import {
  FULL_CANDIDATE_MASK,
  applyEliminations,
  clearCandidate,
  findBoxLine,
  findHiddenPair,
  findHiddenSingle,
  findNakedPair,
  findNakedSingle,
  findNakedTriple,
  findPointing,
  findXWing,
  hasCandidate,
  type CandidateBoard,
  type Difficulty,
  type SolveStep,
  type TechniqueId,
} from './techniques';

export interface LogicSolveReport {
  readonly solved: boolean;
  readonly steps: readonly SolveStep[];
  readonly maxTechnique: TechniqueId | null;
  readonly difficulty: Difficulty | null;
}

const TECHNIQUE_DIFFICULTY: Record<TechniqueId, Difficulty> = {
  nakedSingle: 'easy',
  hiddenSingle: 'easy',
  pointing: 'medium',
  boxLine: 'medium',
  nakedPair: 'medium',
  hiddenPair: 'hard',
  nakedTriple: 'hard',
  xWing: 'expert',
};

const DIFFICULTY_RANK: Record<Difficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
  expert: 4,
};

export function computeCandidateBoard(grid: ArrayLike<number>): CandidateBoard {
  const board = new Uint16Array(CELL_COUNT);
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if ((grid[cell] ?? 0) !== 0) {
      board[cell] = 0;
      continue;
    }
    let mask = FULL_CANDIDATE_MASK;
    const peers = getPeers(cell);
    for (let i = 0; i < peers.length; i++) {
      const peerVal = grid[peers[i]!] ?? 0;
      if (peerVal >= 1 && peerVal <= 9) {
        mask = clearCandidate(mask, peerVal);
      }
    }
    board[cell] = mask;
  }
  return board;
}

function eliminateDigitFromPeers(
  grid: Grid,
  candidates: CandidateBoard,
  cell: number,
  digit: number,
): void {
  const peers = getPeers(cell);
  for (let i = 0; i < peers.length; i++) {
    const p = peers[i]!;
    if (grid[p] === 0 && hasCandidate(candidates[p] ?? 0, digit)) {
      candidates[p] = clearCandidate(candidates[p] ?? 0, digit);
    }
  }
}

export function findNextLogicStep(
  grid: ArrayLike<number>,
  candidates?: CandidateBoard,
): SolveStep | null {
  const workGrid = cloneGrid(grid);
  const workCands = candidates ? new Uint16Array(candidates) : computeCandidateBoard(workGrid);

  return (
    findNakedSingle(workGrid, workCands) ??
    findHiddenSingle(workGrid, workCands) ??
    findPointing(workGrid, workCands) ??
    findBoxLine(workGrid, workCands) ??
    findNakedPair(workGrid, workCands) ??
    findHiddenPair(workGrid, workCands) ??
    findNakedTriple(workGrid, workCands) ??
    findXWing(workGrid, workCands)
  );
}

export function solveLogically(grid: ArrayLike<number>): LogicSolveReport {
  const workGrid = cloneGrid(grid);
  const workCands = computeCandidateBoard(workGrid);
  const steps: SolveStep[] = [];
  let maxRank = 0;
  let maxTechnique: TechniqueId | null = null;

  for (let i = 0; i < CELL_COUNT; i++) {
    if (workGrid[i] === 0 && (workCands[i] ?? 0) === 0) {
      return { solved: false, steps, maxTechnique, difficulty: null };
    }
  }

  let guard = 0;
  while (guard < 1000) {
    guard += 1;

    let allFilled = true;
    for (let i = 0; i < CELL_COUNT; i++) {
      if (workGrid[i] === 0) {
        allFilled = false;
        break;
      }
    }
    if (allFilled) {
      return {
        solved: true,
        steps,
        maxTechnique,
        difficulty: maxTechnique ? TECHNIQUE_DIFFICULTY[maxTechnique] : 'easy',
      };
    }

    const step = findNextLogicStep(workGrid, workCands);
    if (!step) {
      return { solved: false, steps, maxTechnique, difficulty: null };
    }

    steps.push(step);
    const stepDiff = TECHNIQUE_DIFFICULTY[step.technique];
    if (DIFFICULTY_RANK[stepDiff] > maxRank) {
      maxRank = DIFFICULTY_RANK[stepDiff];
      maxTechnique = step.technique;
    }

    if (step.placement) {
      const { cell, value } = step.placement;
      workGrid[cell] = value;
      workCands[cell] = 0;
      eliminateDigitFromPeers(workGrid, workCands, cell, value);
    }

    if (step.eliminations.length > 0) {
      applyEliminations(workCands, step.eliminations);
    }

    for (let i = 0; i < CELL_COUNT; i++) {
      if (workGrid[i] === 0 && (workCands[i] ?? 0) === 0) {
        return { solved: false, steps, maxTechnique, difficulty: null };
      }
    }
  }

  return { solved: false, steps, maxTechnique, difficulty: null };
}

export function classifyPuzzleDifficulty(grid: ArrayLike<number>): Difficulty | null {
  const report = solveLogically(grid);
  return report.solved ? report.difficulty : null;
}