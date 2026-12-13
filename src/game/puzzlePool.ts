import { cloneGrid, generatePuzzle, type Difficulty, type Grid } from '../engine';
import type { GenerateWorkerRequest, GenerateWorkerResponse } from '../workers/generator.worker';

export interface ReadyPuzzle {
  readonly seed: string;
  readonly targetDifficulty: Difficulty;
  readonly difficulty: Difficulty;
  readonly puzzle: Grid;
  readonly solution: Grid;
  readonly exactMatch: boolean;
}

const POOL_SIZE_PER_DIFFICULTY = 2;
const ALL_DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

class PuzzlePool {
  private readonly ready: Record<Difficulty, ReadyPuzzle[]> = {
    easy: [],
    medium: [],
    hard: [],
    expert: [],
  };
  private readonly pendingCounts: Record<Difficulty, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
    expert: 0,
  };
  private readonly waiters: Record<Difficulty, Array<(p: ReadyPuzzle) => void>> = {
    easy: [],
    medium: [],
    hard: [],
    expert: [],
  };
  private readonly inflight = new Map<
    number,
    { difficulty: Difficulty; resolve: (p: ReadyPuzzle) => void }
  >();
  private worker: Worker | null = null;
  private nextId = 1;
  private counter = 0;

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') return null;
    try {
      this.worker = new Worker(new URL('../workers/generator.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<GenerateWorkerResponse>) => {
        const msg = event.data;
        const item: ReadyPuzzle = {
          seed: msg.seed,
          targetDifficulty: msg.targetDifficulty,
          difficulty: msg.difficulty,
          puzzle: Uint8Array.from(msg.puzzle),
          solution: Uint8Array.from(msg.solution),
          exactMatch: msg.exactMatch,
        };
        const entry = this.inflight.get(msg.id);
        if (entry) {
          this.inflight.delete(msg.id);
          this.pendingCounts[entry.difficulty] = Math.max(
            0,
            this.pendingCounts[entry.difficulty] - 1,
          );
          entry.resolve(item);
        }
        this.refill(msg.targetDifficulty);
      };
      this.worker.onerror = () => {
        this.worker?.terminate();
        this.worker = null;
      };
      return this.worker;
    } catch {
      return null;
    }
  }

  private createSeed(difficulty: Difficulty): string {
    this.counter += 1;
    return `nonet:${difficulty}:${this.counter}:${Math.floor(performance.now() * 1000)}`;
  }

  private enqueueBackground(difficulty: Difficulty): void {
    const total = this.ready[difficulty].length + this.pendingCounts[difficulty];
    if (total >= POOL_SIZE_PER_DIFFICULTY) return;

    this.pendingCounts[difficulty] += 1;
    const seed = this.createSeed(difficulty);
    const id = this.nextId++;
    const worker = this.ensureWorker();

    if (worker) {
      this.inflight.set(id, {
        difficulty,
        resolve: (item) => {
          const waiter = this.waiters[difficulty].shift();
          if (waiter) {
            waiter(item);
          } else {
            this.ready[difficulty].push(item);
          }
        },
      });
      const req: GenerateWorkerRequest = { id, seed, difficulty };
      worker.postMessage(req);
    } else {
      // Fallback (ornegin Worker desteklenmeyen ortam)
      queueMicrotask(() => {
        const gen = generatePuzzle(seed, difficulty);
        this.pendingCounts[difficulty] = Math.max(0, this.pendingCounts[difficulty] - 1);
        const item: ReadyPuzzle = {
          seed: gen.seed,
          targetDifficulty: gen.targetDifficulty,
          difficulty: gen.difficulty,
          puzzle: cloneGrid(gen.puzzle),
          solution: cloneGrid(gen.solution),
          exactMatch: gen.exactMatch,
        };
        const waiter = this.waiters[difficulty].shift();
        if (waiter) {
          waiter(item);
        } else {
          this.ready[difficulty].push(item);
        }
        this.refill(difficulty);
      });
    }
  }

  public refill(difficulty: Difficulty): void {
    while (this.ready[difficulty].length + this.pendingCounts[difficulty] < POOL_SIZE_PER_DIFFICULTY) {
      this.enqueueBackground(difficulty);
    }
  }

  public warmAll(): void {
    for (const d of ALL_DIFFICULTIES) {
      this.refill(d);
    }
  }

  public async acquire(difficulty: Difficulty): Promise<ReadyPuzzle> {
    const cached = this.ready[difficulty].shift();
    if (cached) {
      this.refill(difficulty);
      return cached;
    }

    return new Promise<ReadyPuzzle>((resolve) => {
      this.waiters[difficulty].push(resolve);
      this.refill(difficulty);
    });
  }
}

export const puzzlePool = new PuzzlePool();