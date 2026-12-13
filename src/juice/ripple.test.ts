import { describe, expect, it } from 'vitest';
import { createEmptyGrid, gridFromString } from '../engine';
import { computeCompletionWave } from './ripple';

describe('NONET Dalga & Tamamlanma Hesabi (Faz 3)', () => {
  it('bir satir tamamlandiginda mesafeye gore dalga gecikmesi uretir', () => {
    const base = createEmptyGrid();
    // 0. satir: 1..8 dolu, sadece 7. sutun (hucre 7) bos olsun
    for (let c = 0; c < 8; c++) {
      base[c] = c + 1;
    }
    const next = new Uint8Array(base);
    next[7] = 9;

    const wave = computeCompletionWave(base, next, 7);
    expect(wave.completedUnitCount).toBe(1);
    expect(wave.delaysMs[7]).toBe(0);
    expect(wave.delaysMs[6]).toBe(35);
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
    // Son 5 rakamini (hucre 4 -> row 0 col 4) bos birakalim
    prev[4] = 0;

    const wave = computeCompletionWave(prev, solvedLike, 4);
    expect(wave.nineCompleteCells.length).toBe(9);
  });
});