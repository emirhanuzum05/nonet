import { describe, expect, it } from 'vitest';
import {
  getDailyDifficultyForDate,
  getDailySeed,
  INITIAL_STREAK,
  recordDailyCompletion,
} from './dailyEngine';
import { generatePuzzle, gridToString } from '../../engine';

describe('NONET Günlük Meydan Okuma & Seri (Faz 5)', () => {
  it('iki cihaz ayni gun icin ayni gunluk bulmacayi ve seedi uretir', () => {
    const seedA = getDailySeed('2026-12-14');
    const seedB = getDailySeed('2026-12-14');
    const diff = getDailyDifficultyForDate(new Date(2026, 11, 14)); // Pazartesi -> easy

    const pA = generatePuzzle(seedA, diff);
    const pB = generatePuzzle(seedB, diff);

    expect(seedA).toBe('d2|2026-12-14');
    expect(gridToString(pA.puzzle)).toBe(gridToString(pB.puzzle));
  });

  it('seri artisi ve her 7 gunde seri kalkani kazanimini hesaplar', () => {
    let st = INITIAL_STREAK;
    const days = [
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
    ];
    for (const d of days) {
      st = recordDailyCompletion(st, d);
    }
    expect(st.currentStreak).toBe(7);
    expect(st.shields).toBe(1);
  });
});