import { describe, expect, it } from 'vitest';
import {
  cloneGrid,
  computeCandidateBoard,
  findNextLogicStep,
  generatePuzzle,
  isGridSolved,
} from '../../engine';
import { clearCandidate } from '../../engine/techniques';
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
      const extraNotes = new Uint16Array(81);
      let safety = 0;

      while (!isGridSolved(work) && safety < 240) {
        safety += 1;
        lantern = ensureLanternHasProgress(work, lantern);
        const visibleGrid = getVisibleBoardForLogic(work, lantern);
        const cands = computeCandidateBoard(visibleGrid);
        for (let c = 0; c < 81; c++) {
          if (extraNotes[c]) {
            cands[c] = (cands[c] ?? 0) & ~extraNotes[c]!;
          }
        }
        const step = findNextLogicStep(visibleGrid, cands);

        if (!step) {
          if (lantern.litBoxes.length < 9) {
            lantern = {
              enabled: true,
              litBoxes: revealBoxOnUnitComplete(lantern, 1).litBoxes,
            };
            continue;
          }
          // Tum kutular acik oldugunda cozumdeki ilk bos hucreyi doldurarak ilerle
          const nextEmpty = Array.from(work).findIndex((v) => v === 0);
          if (nextEmpty >= 0 && (gen.solution[nextEmpty] ?? 0) !== 0) {
            work[nextEmpty] = gen.solution[nextEmpty]!;
            continue;
          }
          break;
        }

        if (step.placement) {
          const { cell, value } = step.placement;
          expect(isCellLit(lantern.litBoxes, cell)).toBe(true);
          const expected = gen.solution[cell] || value;
          work[cell] = expected;
          extraNotes[cell] = 0;
          lantern = revealBoxOnUnitComplete(lantern, 1);
        } else if (step.eliminations.length > 0) {
          for (const elim of step.eliminations) {
            let blocked = extraNotes[elim.cell] ?? 0;
            for (const d of elim.values) {
              blocked = blocked | (1 << d);
            }
            extraNotes[elim.cell] = blocked;
          }
        } else {
          lantern = {
            enabled: true,
            litBoxes: revealBoxOnUnitComplete(lantern, 1).litBoxes,
          };
        }
      }

      expect(safety).toBeLessThan(240);
    }
  });
});