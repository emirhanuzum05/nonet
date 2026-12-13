import { findConflictingCells, type Grid } from './grid';
import { findNextLogicStep } from './logicSolver';
import type { CandidateElimination, PlacementAction, TechniqueId } from './techniques';

export type HintTier = 1 | 2 | 3;

export interface ErrorHintResult {
  readonly kind: 'error';
  readonly conflictCells: readonly number[];
  readonly explanationKey: 'hint.error.conflict';
}

export interface TechniqueHintResult {
  readonly kind: 'technique';
  readonly tier: HintTier;
  readonly technique: TechniqueId;
  readonly regionCells: readonly number[];
  readonly evidenceCells: readonly number[];
  readonly placement?: PlacementAction;
  readonly eliminations: readonly CandidateElimination[];
  readonly explanationKey: string;
}

export type SmartHintResult = ErrorHintResult | TechniqueHintResult | null;

export function getSmartHint(grid: Grid, tier: HintTier = 1): SmartHintResult {
  const conflicts = findConflictingCells(grid);
  if (conflicts.length > 0) {
    return {
      kind: 'error',
      conflictCells: conflicts,
      explanationKey: 'hint.error.conflict',
    };
  }

  const step = findNextLogicStep(grid);
  if (!step) return null;

  const regionSet = new Set<number>(step.cells);
  for (const elim of step.eliminations) {
    regionSet.add(elim.cell);
  }

  return {
    kind: 'technique',
    tier,
    technique: step.technique,
    regionCells: Array.from(regionSet),
    evidenceCells: tier >= 3 ? step.cells : [],
    placement: step.placement,
    eliminations: step.eliminations,
    explanationKey: tier >= 2 ? step.explanationKey : 'hint.tier.region',
  };
}