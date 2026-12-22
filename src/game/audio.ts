export class GameAudio {
  muted = false;
  private ctx: AudioContext | null = null;
  private stackStep = 0;
  private stackResetAt = 0;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  resume(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  harvest(): void {
    this.blip(420, 0.05, 'triangle', 0.04);
    this.haptic(8);
  }

  coin(): void {
    this.blip(880, 0.07, 'square', 0.035);
    this.blip(1240, 0.09, 'triangle', 0.03, 0.04);
    this.haptic(10);
  }

  stack(kind: 'grain' | 'cash' = 'grain'): void {
    const now = performance.now();
    if (now - this.stackResetAt > 420) this.stackStep = 0;
    this.stackResetAt = now;
    const base = kind === 'cash' ? 520 : 360;
    const freq = base + this.stackStep * 34;
    this.stackStep = Math.min(14, this.stackStep + 1);
    this.blip(freq, 0.055, 'triangle', 0.038);
    this.haptic(10);
  }

  unlock(): void {
    this.blip(523, 0.1, 'triangle', 0.05);
    this.blip(659, 0.12, 'triangle', 0.05, 0.08);
    this.blip(784, 0.16, 'triangle', 0.05, 0.16);
    this.haptic(18);
  }

  deposit(): void {
    this.blip(300, 0.06, 'sine', 0.04);
  }

  private haptic(ms: number): void {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* ignore unsupported haptics */
    }
  }

  private blip(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0): void {
    if (this.muted) return;
    this.resume();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
}
