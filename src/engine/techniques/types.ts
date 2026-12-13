export type TechniqueId =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'pointing'
  | 'boxLine'
  | 'nakedPair'
  | 'hiddenPair'
  | 'nakedTriple'
  | 'xWing';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface CandidateElimination {
  readonly cell: number;
  readonly values: readonly number[];
}

export interface PlacementAction {
  readonly cell: number;
  readonly value: number;
}

export interface SolveStep {
  readonly technique: TechniqueId;
  readonly cells: readonly number[];
  readonly placement?: PlacementAction;
  readonly eliminations: readonly CandidateElimination[];
  readonly explanationKey: string;
}

export type CandidateBoard = Uint16Array; // 9 bit maske: bit (1..9) => (1 << d)

export const FULL_CANDIDATE_MASK = 0b1111111110; // 1..9 bitleri (1022)

export function hasCandidate(mask: number, digit: number): boolean {
  return ((mask >> digit) & 1) === 1;
}

export function setCandidate(mask: number, digit: number): number {
  return mask | (1 << digit);
}

export function clearCandidate(mask: number, digit: number): number {
  return mask & ~(1 << digit);
}

export function candidateList(mask: number): number[] {
  const list: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (hasCandidate(mask, d)) list.push(d);
  }
  return list;
}

export function candidateCount(mask: number): number {
  let count = 0;
  for (let d = 1; d <= 9; d++) {
    if (hasCandidate(mask, d)) count += 1;
  }
  return count;
}