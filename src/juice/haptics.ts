class HapticsEngine {
  private enabled = true;

  public setEnabled(val: boolean): void {
    this.enabled = val;
  }

  public vibrate(pattern: number | readonly number[]): void {
    if (!this.enabled || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern as number | number[]);
    } catch {
      // Cihaz desteklemiyorsa sessiz gec
    }
  }

  public onDigit(): void {
    this.vibrate(8);
  }

  public onUnitComplete(): void {
    this.vibrate([12, 40, 18]);
  }

  public onNineComplete(): void {
    this.vibrate(25);
  }

  public onError(): void {
    this.vibrate(30);
  }
}

export const hapticsEngine = new HapticsEngine();