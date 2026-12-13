import { describe, expect, it } from 'vitest';
import {
  classifyPuzzleDifficulty,
  countSolutions,
  generatePuzzle,
  gridToString,
  solveGrid,
  type Difficulty,
} from './index';

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

describe('NONET Sudoku Motoru (Faz 1)', () => {
  it('altin test: sabit seed ile sabit bulmaca ve cozum uretir', () => {
    const first = generatePuzzle('NONET-GOLDEN-SEED-001', 'easy');
    const second = generatePuzzle('NONET-GOLDEN-SEED-001', 'easy');

    expect(gridToString(first.puzzle)).toBe(gridToString(second.puzzle));
    expect(gridToString(first.solution)).toBe(gridToString(second.solution));
    expect(countSolutions(first.puzzle, 2)).toBe(1);

    const solved = solveGrid(first.puzzle);
    expect(solved).not.toBeNull();
    expect(gridToString(solved!)).toBe(gridToString(first.solution));
  });

  for (const diff of DIFFICULTIES) {
    it(`${diff}: 100 seed ile tek cozum, mantiksal cozulurluk ve determinizm dogrulanir`, () => {
      for (let i = 1; i <= 100; i++) {
        const seed = `seed-${diff}-${i}`;
        const p1 = generatePuzzle(seed, diff);
        const p2 = generatePuzzle(seed, diff);

        // 1. Ayni seed -> ayni bulmaca
        expect(gridToString(p1.puzzle)).toBe(gridToString(p2.puzzle));

        // 2. Tek cozum garantisi
        expect(countSolutions(p1.puzzle, 2)).toBe(1);

        // 3. Tahminsiz (mantiksal) cozulurluk ve gercek zorluk siniflandirmasi
        const detectedDiff = classifyPuzzleDifficulty(p1.puzzle);
        expect(detectedDiff).not.toBeNull();
        expect(detectedDiff).toBe(p1.difficulty);
      }
    });
  }
});