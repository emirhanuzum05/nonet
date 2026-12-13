import type { Difficulty } from '../../engine';

export const DAILY_VERSION = 'd2' as const;

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailySeed(dateKey: string, version: string = DAILY_VERSION): string {
  return `${version}|${dateKey}`;
}

export function getDailyDifficultyForDate(date: Date = new Date()): Difficulty {
  // 0: Pazar, 1: Pazartesi .. 6: Cumartesi
  const day = date.getDay();
  if (day === 1 || day === 2) return 'easy';
  if (day === 3 || day === 4) return 'medium';
  if (day === 5) return 'hard';
  return 'expert';
}

export interface StreakState {
  readonly currentStreak: number;
  readonly bestStreak: number;
  readonly shields: number; // En fazla 2
  readonly lastCompletedDate: string | null;
  readonly completedDates: readonly string[];
}

export const INITIAL_STREAK: StreakState = {
  currentStreak: 0,
  bestStreak: 0,
  shields: 0,
  lastCompletedDate: null,
  completedDates: [],
};

function parseDayNumber(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  const y = parts[0] ?? 1970;
  const m = (parts[1] ?? 1) - 1;
  const d = parts[2] ?? 1;
  return Math.floor(Date.UTC(y, m, d) / 86400000);
}

export function recordDailyCompletion(
  prev: StreakState,
  completedDateKey: string,
): StreakState {
  if (prev.completedDates.includes(completedDateKey)) {
    return prev;
  }

  const nextDates = [...prev.completedDates, completedDateKey].sort();
  let nextStreak = prev.currentStreak;
  let nextShields = prev.shields;

  if (!prev.lastCompletedDate) {
    nextStreak = 1;
  } else {
    const prevDay = parseDayNumber(prev.lastCompletedDate);
    const curDay = parseDayNumber(completedDateKey);
    const gapDays = curDay - prevDay;

    if (gapDays === 1) {
      nextStreak = prev.currentStreak + 1;
    } else if (gapDays > 1) {
      const missedDays = gapDays - 1;
      if (nextShields >= missedDays) {
        nextShields -= missedDays;
        nextStreak = prev.currentStreak + 1;
      } else {
        nextStreak = 1;
      }
    }
  }

  // Her 7 gunluk seride 1 kalkan kazanilir (en fazla 2)
  if (nextStreak > 0 && nextStreak % 7 === 0) {
    nextShields = Math.min(2, nextShields + 1);
  }

  const nextBest = Math.max(prev.bestStreak, nextStreak);
  return {
    currentStreak: nextStreak,
    bestStreak: nextBest,
    shields: nextShields,
    lastCompletedDate: completedDateKey,
    completedDates: nextDates,
  };
}