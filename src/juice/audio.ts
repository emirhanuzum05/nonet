const DIGIT_FREQUENCIES: readonly number[] = [
  261.63, // 1
  293.66, // 2
  329.63, // 3
  392.0,  // 4
  440.0,  // 5
  523.25, // 6
  587.33, // 7
  659.25, // 8
  783.99, // 9
];

export interface FinaleNoteEvent {
  readonly cell: number;
  readonly digit: number;
  readonly delayMs: number;
  readonly durationMs: number;
}

export function buildFinaleSequence(
  initialPuzzle: ArrayLike<number>,
  solution: ArrayLike<number>,
  history: readonly { readonly type: string; readonly cell: number; readonly to: number }[],
): FinaleNoteEvent[] {
  const orderedPlacements: Array<{ cell: number; digit: number; rawDeltaMs: number }> = [];
  let prevTime = 0;

  for (let i = 0; i < history.length; i++) {
    const ev = history[i]!;
    if (ev.type !== 'setValue') continue;
    if ((initialPuzzle[ev.cell] ?? 0) !== 0) continue;
    const solDigit = solution[ev.cell] ?? 0;
    const digit = solDigit !== 0 ? solDigit : ev.to;
    if (digit < 1 || digit > 9) continue;

    const rawDelta = orderedPlacements.length === 0 ? 120 : 220;
    prevTime += rawDelta;
    orderedPlacements.push({
      cell: ev.cell,
      digit,
      rawDeltaMs: rawDelta,
    });
  }

  if (orderedPlacements.length === 0) {
    for (let cell = 0; cell < 81; cell++) {
      if ((initialPuzzle[cell] ?? 0) !== 0) continue;
      const digit = solution[cell] ?? 0;
      if (digit >= 1 && digit <= 9) {
        orderedPlacements.push({ cell, digit, rawDeltaMs: 200 });
      }
    }
  }

  if (orderedPlacements.length === 0) return [];

  // Toplam sureyi 12..20 sn (12000..20000 ms) arasinda tut
  const targetTotalMs = Math.min(20000, Math.max(12000, orderedPlacements.length * 320));
  const stepMs = Math.max(140, Math.floor(targetTotalMs / orderedPlacements.length));

  return orderedPlacements.map((item, idx) => ({
    cell: item.cell,
    digit: item.digit,
    delayMs: idx * stepMs,
    durationMs: Math.min(480, Math.max(240, Math.floor(stepMs * 1.15))),
  }));
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(val: boolean): void {
    this.enabled = val;
  }

  public unlock(): void {
    if (!this.enabled || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playTone(
    freq: number,
    delaySec: number,
    durationSec: number,
    peakGain: number,
    type: OscillatorType,
  ): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.02, durationSec));

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playDigit(digit: number, durationSec = 0.35): void {
    if (!this.enabled || digit < 1 || digit > 9) return;
    this.unlock();
    const freq = DIGIT_FREQUENCIES[digit - 1] ?? 440;
    this.playTone(freq, 0, durationSec, 0.12, 'sine');
  }

  public playChord(notes: readonly number[], arpeggioStepSec = 0.045): void {
    if (!this.enabled || notes.length === 0) return;
    this.unlock();
    const unique = Array.from(new Set(notes.filter((n) => n >= 1 && n <= 9)));
    unique.forEach((digit, idx) => {
      const freq = DIGIT_FREQUENCIES[digit - 1] ?? 440;
      this.playTone(freq, idx * arpeggioStepSec, 0.35, 0.09, 'triangle');
    });
  }

  public playErrorThud(): void {
    if (!this.enabled) return;
    this.unlock();
    this.playTone(110, 0, 0.18, 0.16, 'triangle');
    this.playTone(82.41, 0.03, 0.22, 0.12, 'sine');
  }
}

export const soundEngine = new SoundEngine();
void prevTime;