import { generatePuzzle, type Difficulty } from '../engine';

export interface GenerateWorkerRequest {
  readonly id: number;
  readonly seed: string;
  readonly difficulty: Difficulty;
}

export interface GenerateWorkerResponse {
  readonly id: number;
  readonly seed: string;
  readonly targetDifficulty: Difficulty;
  readonly difficulty: Difficulty;
  readonly puzzle: number[];
  readonly solution: number[];
  readonly exactMatch: boolean;
}

self.onmessage = (event: MessageEvent<GenerateWorkerRequest>) => {
  const { id, seed, difficulty } = event.data;
  const generated = generatePuzzle(seed, difficulty);
  const response: GenerateWorkerResponse = {
    id,
    seed: generated.seed,
    targetDifficulty: generated.targetDifficulty,
    difficulty: generated.difficulty,
    puzzle: Array.from(generated.puzzle),
    solution: Array.from(generated.solution),
    exactMatch: generated.exactMatch,
  };
  self.postMessage(response);
};