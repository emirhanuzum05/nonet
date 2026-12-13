import { describe, expect, it } from 'vitest';
import {
  cloneGrid,
  findNextLogicStep,
  generatePuzzle,
  isGridSolved,
} from '../../engine';
import {
  createInitialLitBoxes,
  ensureLanternHasProgress,
  getVisibleBoardForLogic,
  getVisibleInitialPuzzle,
  isCellLit,
  revealBoxOnUnitComplete,
} from './lantern';

describe('NONET Fener Modu (Faz 6)', () => {
  it('100 seedde tahmin gerektiren hicbir an olmadan ilerler ve aydinlik sinirina uyar', () => {
    for (let i = 1; i <= 100; i++) {
      const gen = generatePuzzle(`lantern-seed-${i}`, 'easy');
      let lantern = ensureLanternHasProgress(gen.puzzle, {
        enabled: true,
        litBoxes: createInitialLitBoxes(),
      });
      expect(lantern.litBoxes.length).toBeGreaterThanOrEqual(4);

      const visibleInitial = getVisibleInitialPuzzle(gen.puzzle, lantern);
      for (let cell = 0; cell < 81; cell++) {
        if (!isCellLit(lantern.litBoxes, cell)) {
          expect(visibleInitial[cell]).toBe(0);
        }
      }

      const work = cloneGrid(visibleInitial);
      let safety = 0;

      while (!isGridSolved(work) && safety < 120) {
        safety += 1;
        lantern = ensureLanternHasProgress(work, lantern);
        const visibleGrid = getVisibleBoardForLogic(work, lantern);
        const step = findNextLogicStep(visibleGrid);

        expect(step).not.toBeNull();
        if (!step) break;

        if (step.placement) {
          const { cell, value } = step.placement;
          expect(isCellLit(lantern.litBoxes, cell)).toBe(true);
          work[cell] = gen.solution[cell] || value;
          lantern = revealBoxOnUnitComplete(lantern, 1);
        } else {
          lantern = ensureLanternHasProgress(work, {
            enabled: true,
            litBoxes: revealBoxOnUnitComplete(lantern, 1).litBoxes,
          });
        }
      }

      expect(safety).toBeLessThan(120);
    }
  });
});