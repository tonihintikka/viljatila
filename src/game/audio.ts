const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
const COMBO_RESET_MS = 1200;

export class GameAudio {
  muted = false;
  private ctx: AudioContext | null = null;
  private hapticsReady = false;
  private stackStep = 0;
  private stackResetAt = 0;
  private harvestStep = 0;
  private harvestResetAt = 0;
  private cashTick = 0;
  private cashResetAt = 0;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  armHaptics(): void {
    this.hapticsReady = true;
  }

  resume(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  harvest(): void {
    this.swish();
  }

  harvestNote(combo = 1): void {
    const now = performance.now();
    if (now - this.harvestResetAt > COMBO_RESET_MS) this.harvestStep = 0;
    this.harvestResetAt = now;
    const freq = PENTATONIC[this.harvestStep % PENTATONIC.length];
    this.harvestStep = Math.min(PENTATONIC.length - 1, this.harvestStep + 1);
    this.blip(freq, 0.07, 'triangle', 0.042);
    if (combo > 1 && combo % 5 === 0) this.blip(freq * 1.5, 0.08, 'sine', 0.028, 0.03);
    this.haptic(8);
  }

  swish(): void {
    this.noise(0.045, 0.028, 1800);
    this.haptic(6);
  }

  dropOff(): void {
    this.blip(148, 0.07, 'sine', 0.055);
    this.blip(92, 0.09, 'triangle', 0.04, 0.02);
    this.haptic(14);
  }

  coin(): void {
    this.blip(880, 0.07, 'square', 0.035);
    this.blip(1240, 0.09, 'triangle', 0.03, 0.04);
    this.haptic(10);
  }

  cashCollect(amount = 1): void {
    const now = performance.now();
    if (now - this.cashResetAt > 380) this.cashTick = 0;
    this.cashResetAt = now;
    const freq = 620 + this.cashTick * 46;
    this.cashTick = Math.min(12, this.cashTick + 1);
    this.blip(freq, 0.05, 'triangle', 0.034);
    this.blip(freq * 1.5, 0.06, 'sine', 0.022, 0.025);
    this.haptic(amount > 8 ? 12 : 8);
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
    this.celebrate();
  }

  celebrate(): void {
    this.blip(523.25, 0.12, 'triangle', 0.05);
    this.blip(659.25, 0.14, 'triangle', 0.048, 0.05);
    this.blip(783.99, 0.16, 'sine', 0.046, 0.1);
    this.blip(1046.5, 0.2, 'triangle', 0.04, 0.16);
    this.hapticPattern([12, 30, 24]);
  }

  goldenHarvest(): void {
    this.blip(659.25, 0.1, 'triangle', 0.05);
    this.blip(830.61, 0.12, 'sine', 0.046, 0.05);
    this.blip(987.77, 0.14, 'triangle', 0.044, 0.1);
    this.blip(1318.5, 0.2, 'sine', 0.04, 0.16);
    this.hapticPattern([10, 24, 18, 28]);
  }

  deposit(): void {
    this.dropOff();
  }

  private haptic(ms: number): void {
    this.hapticPattern(ms);
  }

  private hapticPattern(pattern: number | number[]): void {
    if (!this.hapticsReady) return;
    try {
      navigator.vibrate?.(pattern);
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

  private noise(dur: number, gain: number, cutoff: number): void {
    if (this.muted) return;
    this.resume();
    if (!this.ctx) return;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    src.buffer = buffer;
    filter.type = 'highpass';
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start();
  }
}
