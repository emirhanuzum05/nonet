export const GRID_SIZE = 9 as const;
export const CELL_COUNT = 81 as const;
export const BOX_SIZE = 3 as const;

export type Grid = Uint8Array; // Uzunluk 81: 0 = bos, 1..9 = rakam

export interface UnitCells {
  readonly kind: 'row' | 'col' | 'box';
  readonly index: number;
  readonly cells: readonly number[];
}

const PEERS_TABLE: number[][] = Array.from({ length: CELL_COUNT }, (_, idx) => {
  const r = Math.floor(idx / GRID_SIZE);
  const c = idx % GRID_SIZE;
  const br = Math.floor(r / BOX_SIZE) * BOX_SIZE;
  const bc = Math.floor(c / BOX_SIZE) * BOX_SIZE;
  const set = new Set<number>();

  for (let i = 0; i < GRID_SIZE; i++) {
    set.add(r * GRID_SIZE + i);
    set.add(i * GRID_SIZE + c);
  }
  for (let dr = 0; dr < BOX_SIZE; dr++) {
    for (let dc = 0; dc < BOX_SIZE; dc++) {
      set.add((br + dr) * GRID_SIZE + (bc + dc));
    }
  }
  set.delete(idx);
  return Array.from(set).sort((a, b) => a - b);
});

const ALL_UNITS: UnitCells[] = (() => {
  const units: UnitCells[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    units.push({
      kind: 'row',
      index: r,
      cells: Array.from({ length: GRID_SIZE }, (_, c) => r * GRID_SIZE + c),
    });
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    units.push({
      kind: 'col',
      index: c,
      cells: Array.from({ length: GRID_SIZE }, (_, r) => r * GRID_SIZE + c),
    });
  }
  for (let b = 0; b < GRID_SIZE; b++) {
    const br = Math.floor(b / BOX_SIZE) * BOX_SIZE;
    const bc = (b % BOX_SIZE) * BOX_SIZE;
    const cells: number[] = [];
    for (let dr = 0; dr < BOX_SIZE; dr++) {
      for (let dc = 0; dc < BOX_SIZE; dc++) {
        cells.push((br + dr) * GRID_SIZE + (bc + dc));
      }
    }
    units.push({ kind: 'box', index: b, cells });
  }
  return units;
})();

export function createEmptyGrid(): Grid {
  return new Uint8Array(CELL_COUNT);
}

export function cloneGrid(grid: ArrayLike<number>): Grid {
  const copy = new Uint8Array(CELL_COUNT);
  for (let i = 0; i < CELL_COUNT; i++) {
    copy[i] = grid[i] ?? 0;
  }
  return copy;
}

export function rowOf(cell: number): number {
  return Math.floor(cell / GRID_SIZE);
}

export function colOf(cell: number): number {
  return cell % GRID_SIZE;
}

export function boxOf(cell: number): number {
  return Math.floor(rowOf(cell) / BOX_SIZE) * BOX_SIZE + Math.floor(colOf(cell) / BOX_SIZE);
}

export function symmetricCell(cell: number): number {
  return CELL_COUNT - 1 - cell;
}

export function getPeers(cell: number): readonly number[] {
  return PEERS_TABLE[cell] ?? [];
}

export function getAllUnits(): readonly UnitCells[] {
  return ALL_UNITS;
}

export function getCellUnits(cell: number): readonly UnitCells[] {
  const r = rowOf(cell);
  const c = colOf(cell);
  const b = boxOf(cell);
  return [ALL_UNITS[r]!, ALL_UNITS[GRID_SIZE + c]!, ALL_UNITS[GRID_SIZE * 2 + b]!];
}

export function areCellsInSameUnit(a: number, b: number): boolean {
  if (a === b) return false;
  return rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b);
}

export function getCommonPeers(cells: readonly number[]): number[] {
  if (cells.length === 0) return [];
  const firstPeers = getPeers(cells[0]!);
  const result: number[] = [];
  for (const p of firstPeers) {
    if (cells.includes(p)) continue;
    let inAll = true;
    for (let i = 1; i < cells.length; i++) {
      if (!areCellsInSameUnit(p, cells[i]!)) {
        inAll = false;
        break;
      }
    }
    if (inAll) result.push(p);
  }
  return result;
}

export function isPlacementValid(grid: ArrayLike<number>, cell: number, value: number): boolean {
  if (value < 1 || value > 9) return false;
  const peers = getPeers(cell);
  for (let i = 0; i < peers.length; i++) {
    if (grid[peers[i]!] === value) return false;
  }
  return true;
}

export function findConflictingCells(grid: ArrayLike<number>): number[] {
  const conflicts = new Set<number>();
  for (let i = 0; i < CELL_COUNT; i++) {
    const val = grid[i] ?? 0;
    if (val === 0) continue;
    const peers = getPeers(i);
    for (let j = 0; j < peers.length; j++) {
      const p = peers[j]!;
      if (grid[p] === val) {
        conflicts.add(i);
        conflicts.add(p);
      }
    }
  }
  return Array.from(conflicts).sort((a, b) => a - b);
}

export function isGridSolved(grid: ArrayLike<number>): boolean {
  for (let i = 0; i < CELL_COUNT; i++) {
    const v = grid[i] ?? 0;
    if (v < 1 || v > 9) return false;
  }
  return findConflictingCells(grid).length === 0;
}

export function gridToString(grid: ArrayLike<number>): string {
  let out = '';
  for (let i = 0; i < CELL_COUNT; i++) {
    out += String(grid[i] ?? 0);
  }
  return out;
}

export function gridFromString(input: string): Grid {
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (cleaned.length !== CELL_COUNT) {
    throw new Error(`Gecersiz Sudoku metni uzunlugu: ${cleaned.length}`);
  }
  const grid = createEmptyGrid();
  for (let i = 0; i < CELL_COUNT; i++) {
    const ch = cleaned[i]!;
    if (ch === '.' || ch === '0') {
      grid[i] = 0;
    } else {
      const n = Number(ch);
      if (n < 1 || n > 9) throw new Error(`Gecersiz rakam: ${ch}`);
      grid[i] = n;
    }
  }
  return grid;
}