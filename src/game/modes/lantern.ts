import {
  BOX_SIZE,
  CELL_COUNT,
  GRID_SIZE,
  boxOf,
  cloneGrid,
  findNextLogicStep,
  type Grid,
} from '../../engine';

export interface LanternState {
  readonly enabled: boolean;
  readonly litBoxes: readonly number[]; // 0..8 arasi aydinlik 3x3 kutular
}

export const INITIAL_LANTERN: LanternState = {
  enabled: false,
  litBoxes: [],
};

export function createInitialLitBoxes(): number[] {
  // 4 kose kutusu (0, 2, 6, 8) aydinlik baslar
  return [0, 2, 6, 8];
}

export function isBoxLit(litBoxes: readonly number[], box: number): boolean {
  return litBoxes.includes(box);
}

export function isCellLit(litBoxes: readonly number[], cell: number): boolean {
  return litBoxes.includes(boxOf(cell));
}

export function getVisibleInitialPuzzle(
  initialPuzzle: ArrayLike<number>,
  lantern: LanternState,
): Grid {
  const visible = cloneGrid(initialPuzzle);
  if (!lantern.enabled) return visible;

  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (!isCellLit(lantern.litBoxes, cell)) {
      visible[cell] = 0;
    }
  }
  return visible;
}

export function getVisibleBoardForLogic(
  grid: Grid,
  lantern: LanternState,
): Grid {
  const visible = cloneGrid(grid);
  if (!lantern.enabled) return visible;

  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (!isCellLit(lantern.litBoxes, cell)) {
      visible[cell] = 0;
    }
  }
  return visible;
}

export function revealNextDarkBox(litBoxes: readonly number[]): number[] {
  if (litBoxes.length >= GRID_SIZE) return litBoxes.slice();
  const order = [4, 1, 3, 5, 7, 0, 2, 6, 8];
  for (const b of order) {
    if (!litBoxes.includes(b)) {
      return [...litBoxes, b];
    }
  }
  for (let b = 0; b < GRID_SIZE; b++) {
    if (!litBoxes.includes(b)) {
      return [...litBoxes, b];
    }
  }
  return litBoxes.slice();
}

export function ensureLanternHasProgress(
  grid: Grid,
  lantern: LanternState,
): LanternState {
  if (!lantern.enabled) return lantern;

  let currentLit = lantern.litBoxes.slice();
  let guard = 0;

  while (currentLit.length < GRID_SIZE && guard < 12) {
    guard += 1;
    const probeLantern: LanternState = { enabled: true, litBoxes: currentLit };
    const visibleGrid = getVisibleBoardForLogic(grid, probeLantern);
    const step = findNextLogicStep(visibleGrid);

    // Aydinlik alanda mantiksal hamle varsa yeni kutu acmaya gerek yok
    if (step && step.cells.every((c) => isCellLit(currentLit, c))) {
      break;
    }

    // Tamamlanmamis aydinlik hucre kaldiysa ve hamle bulunamadiysa yeni kutu aydinlat
    const hasUnlitOrEmptyInLit = currentLit.some((b) => {
      const br = Math.floor(b / BOX_SIZE) * BOX_SIZE;
      const bc = (b % BOX_SIZE) * BOX_SIZE;
      for (let dr = 0; dr < BOX_SIZE; dr++) {
        for (let dc = 0; dc < BOX_SIZE; dc++) {
          const cell = (br + dr) * GRID_SIZE + (bc + dc);
          if (visibleGrid[cell] === 0) return true;
        }
      }
      return false;
    });

    if (!hasUnlitOrEmptyInLit && currentLit.length < GRID_SIZE) {
      currentLit = revealNextDarkBox(currentLit);
      continue;
    }

    if (!step) {
      currentLit = revealNextDarkBox(currentLit);
    } else {
      break;
    }
  }

  return { enabled: true, litBoxes: currentLit };
}

export function revealBoxOnUnitComplete(
  lantern: LanternState,
  completedUnitCount: number,
): LanternState {
  if (!lantern.enabled || completedUnitCount <= 0) return lantern;
  let nextLit = lantern.litBoxes.slice();
  for (let i = 0; i < completedUnitCount; i++) {
    if (nextLit.length >= GRID_SIZE) break;
    nextLit = revealNextDarkBox(nextLit);
  }
  return { enabled: true, litBoxes: nextLit };
}