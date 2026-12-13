import {
  CELL_COUNT,
  cloneGrid,
  symmetricCell,
  type Grid,
} from './grid';
import { solveLogically } from './logicSolver';
import { createRng, shuffleWithRng } from './rng';
import { countSolutions, generateSolvedGrid, solveGrid } from './solver';
import type { Difficulty } from './techniques';

export interface GeneratedPuzzle {
  readonly seed: string;
  readonly targetDifficulty: Difficulty;
  readonly difficulty: Difficulty;
  readonly puzzle: Grid;
  readonly solution: Grid;
  readonly attemptsUsed: number;
  readonly exactMatch: boolean;
}

const MIN_CLUES_BY_DIFFICULTY: Record<Difficulty, number> = {
  easy: 38,
  medium: 30,
  hard: 24,
  expert: 20,
};

const MAX_ATTEMPTS_PER_PUZZLE = 28;

function countClues(grid: ArrayLike<number>): number {
  let clues = 0;
  for (let i = 0; i < CELL_COUNT; i++) {
    if ((grid[i] ?? 0) !== 0) clues += 1;
  }
  return clues;
}

function carveSymmetricPuzzle(
  solution: Grid,
  targetDifficulty: Difficulty,
  rng: () => number,
): { puzzle: Grid; difficulty: Difficulty } | null {
  const work = cloneGrid(solution);
  const minClues = MIN_CLUES_BY_DIFFICULTY[targetDifficulty];

  const allIndices = Array.from({ length: CELL_COUNT }, (_, i) => i);
  const shuffled = shuffleWithRng(allIndices, rng);
  const visited = new Uint8Array(CELL_COUNT);

  let bestPuzzle: Grid | null = null;
  let bestDifficulty: Difficulty | null = null;

  for (let i = 0; i < shuffled.length; i++) {
    const idx = shuffled[i]!;
    if (visited[idx] === 1) continue;
    const sym = symmetricCell(idx);
    visited[idx] = 1;
    visited[sym] = 1;

    const currentClues = countClues(work);
    const removeCount = idx === sym ? 1 : 2;
    if (currentClues - removeCount < minClues) continue;

    const prevIdx = work[idx] ?? 0;
    const prevSym = work[sym] ?? 0;
    work[idx] = 0;
    work[sym] = 0;

    if (countSolutions(work, 2) !== 1) {
      work[idx] = prevIdx;
      work[sym] = prevSym;
      continue;
    }

    const logic = solveLogically(work);
    if (!logic.solved || !logic.difficulty) {
      work[idx] = prevIdx;
      work[sym] = prevSym;
      continue;
    }

    bestPuzzle = cloneGrid(work);
    bestDifficulty = logic.difficulty;

    if (logic.difficulty === targetDifficulty && countClues(work) <= minClues + 3) {
      return { puzzle: bestPuzzle, difficulty: bestDifficulty };
    }
  }

  if (bestPuzzle && bestDifficulty) {
    return { puzzle: bestPuzzle, difficulty: bestDifficulty };
  }
  return null;
}

export function generatePuzzle(
  seed: string,
  targetDifficulty: Difficulty = 'easy',
): GeneratedPuzzle {
  let fallbackPuzzle: Grid | null = null;
  let fallbackSolution: Grid | null = null;
  let fallbackDifficulty: Difficulty | null = null;
  let attemptsUsed = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_PUZZLE; attempt++) {
    attemptsUsed = attempt;
    const attemptRng = createRng(`${seed}#${targetDifficulty}#${attempt}`);
    const solution = generateSolvedGrid(attemptRng);
    const carved = carveSymmetricPuzzle(solution, targetDifficulty, attemptRng);

    if (!carved) continue;

    if (!fallbackPuzzle || !fallbackDifficulty) {
      fallbackPuzzle = carved.puzzle;
      fallbackSolution = solution;
      fallbackDifficulty = carved.difficulty;
    }

    if (carved.difficulty === targetDifficulty) {
      return {
        seed,
        targetDifficulty,
        difficulty: carved.difficulty,
        puzzle: carved.puzzle,
        solution,
        attemptsUsed,
        exactMatch: true,
      };
    }
  }

  if (fallbackPuzzle && fallbackSolution && fallbackDifficulty) {
    return {
      seed,
      targetDifficulty,
      difficulty: fallbackDifficulty,
      puzzle: fallbackPuzzle,
      solution: fallbackSolution,
      attemptsUsed,
      exactMatch: false,
    };
  }

  const safetyRng = createRng(`${seed}#fallback`);
  const safetySolution = generateSolvedGrid(safetyRng);
  const safetyPuzzle = cloneGrid(safetySolution);
  const indices = shuffleWithRng(
    Array.from({ length: CELL_COUNT }, (_, i) => i),
    safetyRng,
  );
  const seen = new Uint8Array(CELL_COUNT);
  let clues = CELL_COUNT;
  for (const idx of indices) {
    if (seen[idx] === 1 || clues <= 42) continue;
    const sym = symmetricCell(idx);
    seen[idx] = 1;
    seen[sym] = 1;
    const a = safetyPuzzle[idx]!;
    const b = safetyPuzzle[sym]!;
    safetyPuzzle[idx] = 0;
    safetyPuzzle[sym] = 0;
    if (countSolutions(safetyPuzzle, 2) !== 1) {
      safetyPuzzle[idx] = a;
      safetyPuzzle[sym] = b;
    } else {
      clues -= idx === sym ? 1 : 2;
    }
  }
  const verifiedSolution = solveGrid(safetyPuzzle) ?? safetySolution;
  const detected = solveLogically(safetyPuzzle).difficulty ?? 'easy';

  return {
    seed,
    targetDifficulty,
    difficulty: detected,
    puzzle: safetyPuzzle,
    solution: verifiedSolution,
    attemptsUsed: MAX_ATTEMPTS_PER_PUZZLE,
    exactMatch: detected === targetDifficulty,
  };
}