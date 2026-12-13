import { CELL_COUNT, cloneGrid, getPeers, type Grid } from './grid';
import { shuffleWithRng, type RNG } from './rng';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function getCandidatesAt(grid: ArrayLike<number>, cell: number): number[] {
  if ((grid[cell] ?? 0) !== 0) return [];
  const used = new Uint8Array(10);
  const peers = getPeers(cell);
  for (let i = 0; i < peers.length; i++) {
    const v = grid[peers[i]!] ?? 0;
    if (v >= 1 && v <= 9) used[v] = 1;
  }
  const cands: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (used[d] === 0) cands.push(d);
  }
  return cands;
}

function findBestEmptyCell(grid: ArrayLike<number>): { cell: number; candidates: number[] } | null {
  let bestCell = -1;
  let bestCandidates: number[] | null = null;

  for (let i = 0; i < CELL_COUNT; i++) {
    if ((grid[i] ?? 0) !== 0) continue;
    const cands = getCandidatesAt(grid, i);
    if (cands.length === 0) {
      return { cell: i, candidates: [] };
    }
    if (bestCandidates === null || cands.length < bestCandidates.length) {
      bestCell = i;
      bestCandidates = cands;
      if (cands.length === 1) break;
    }
  }

  if (bestCell === -1) return null;
  return { cell: bestCell, candidates: bestCandidates ?? [] };
}

export function countSolutions(grid: ArrayLike<number>, limit = 2): number {
  const work = cloneGrid(grid);

  // Baslangic tahtasinda mevcut cakismanin olup olmadigini kontrol et
  for (let i = 0; i < CELL_COUNT; i++) {
    const v = work[i] ?? 0;
    if (v === 0) continue;
    const peers = getPeers(i);
    for (let j = 0; j < peers.length; j++) {
      if (work[peers[j]!] === v) return 0;
    }
  }

  let count = 0;

  function search(): void {
    if (count >= limit) return;
    const next = findBestEmptyCell(work);
    if (next === null) {
      count += 1;
      return;
    }
    const { cell, candidates } = next;
    for (let i = 0; i < candidates.length; i++) {
      work[cell] = candidates[i]!;
      search();
      work[cell] = 0;
      if (count >= limit) return;
    }
  }

  search();
  return count;
}

export function solveGrid(grid: ArrayLike<number>, rng?: RNG): Grid | null {
  const work = cloneGrid(grid);

  for (let i = 0; i < CELL_COUNT; i++) {
    const v = work[i] ?? 0;
    if (v === 0) continue;
    const peers = getPeers(i);
    for (let j = 0; j < peers.length; j++) {
      if (work[peers[j]!] === v) return null;
    }
  }

  function search(): boolean {
    const next = findBestEmptyCell(work);
    if (next === null) return true;
    const { cell, candidates } = next;
    const ordered = rng ? shuffleWithRng(candidates, rng) : candidates;
    for (let i = 0; i < ordered.length; i++) {
      work[cell] = ordered[i]!;
      if (search()) return true;
      work[cell] = 0;
    }
    return false;
  }

  return search() ? work : null;
}

export function generateSolvedGrid(rng: RNG): Grid {
  const empty = new Uint8Array(CELL_COUNT);
  const seedOrder = shuffleWithRng(DIGITS, rng);
  // Ilk satiri karisik rakamlarla doldurarak cesitliligi hizlandir
  for (let c = 0; c < 9; c++) {
    empty[c] = seedOrder[c]!;
  }
  const solved = solveGrid(empty, rng);
  if (!solved) {
    throw new Error('Dolu Sudoku tahtasi uretilemedi.');
  }
  return solved;
}