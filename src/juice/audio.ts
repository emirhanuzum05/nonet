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

  public playDigit(digit: number): void {
    if (!this.enabled || digit < 1 || digit > 9) return;
    this.unlock();
    const freq = DIGIT_FREQUENCIES[digit - 1] ?? 440;
    this.playTone(freq, 0, 0.35, 0.12, 'sine');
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