import { describe, expect, it } from 'vitest';
import { createEmptyGrid, gridFromString } from '../engine';
import { computeCompletionWave } from './ripple';

describe('NONET Dalga & Tamamlanma Hesabi (Faz 3)', () => {
  it('bir satir tamamlandiginda mesafeye gore dalga gecikmesi uretir', () => {
    const base = createEmptyGrid();
    // 0. satir: 0..6 sutunlar 1..7, 8. sutun (index 8) 8; 7. sutun (index 7) bos
    for (let c = 0; c < 7; c++) {
      base[c] = c + 1;
    }
    base[8] = 8;

    const next = new Uint8Array(base);
    next[7] = 9;

    const wave = computeCompletionWave(base, next, 7);
    expect(wave.completedUnitCount).toBe(1);
    expect(wave.delaysMs[7]).toBe(0);
    expect(wave.delaysMs[6]).toBe(35);
    expect(wave.delaysMs[8]).toBe(35);
    expect(wave.delaysMs[0]).toBe(245);
  });

  it('bir rakamin 9 adedi tamamlandiginda parlama listesine ekler', () => {
    const solvedLike = gridFromString(
      '534678912' +
      '672195348' +
      '198342567' +
      '859761423' +
      '426853791' +
      '713924856' +
      '961537284' +
      '287419635' +
      '345286179',
    );
    const prev = new Uint8Array(solvedLike);
    prev[4] = 0;

    const wave = computeCompletionWave(prev, solvedLike, 4);
    expect(wave.nineCompleteCells.length).toBe(9);
  });
});