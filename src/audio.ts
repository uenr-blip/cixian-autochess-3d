/**
 * Authentic Guofeng Museum Strategy Audio Engine
 * - Prep Phase: Calm classical Guzheng / Pipa pentatonic plucks
 * - Battle Phase: Driving Taiko war-drums + heroic pentatonic lead
 * - Tactile SFX: Jade chess piece clack, 3-of-a-kind golden fanfare, bronze Ding bell boom, sword slash
 */
export class GuofengAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private mode: 'prep' | 'battle' = 'prep';
  private step = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  toggle(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.stopBgm();
    else this.startBgm();
    return !this.muted;
  }

  setMode(m: 'prep' | 'battle') {
    this.mode = m;
  }

  startBgm() {
    if (this.muted || this.bgmTimer !== null) return;
    this.ensure();
    // Classical Chinese D-pentatonic (D4 E4 F#4 A4 B4 D5 E5 A5)
    const prepNotes = [293.66, 329.63, 440.0, 493.88, 587.33, 493.88, 440.0, 369.99];
    const battleNotes = [293.66, 440.0, 493.88, 587.33, 659.25, 587.33, 440.0, 329.63];

    this.bgmTimer = window.setInterval(() => {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const i = this.step % 8;

      if (this.mode === 'prep') {
        // Calm plucked Guzheng every 2 steps
        if (this.step % 2 === 0) {
          this.pluckGuzheng(ctx, now, prepNotes[(this.step >> 1) % prepNotes.length], 0.045, 0.75);
        }
        if (this.step % 8 === 0) {
          this.pluckGuzheng(ctx, now, 146.83, 0.055, 1.3);
        }
      } else {
        // Heroic War-Drum + Pipa Ostinato during Battle!
        if (this.step % 2 === 0) {
          const drum = ctx.createOscillator();
          const dg = ctx.createGain();
          drum.type = 'sine';
          drum.frequency.setValueAtTime(this.step % 4 === 0 ? 115 : 88, now);
          drum.frequency.exponentialRampToValueAtTime(36, now + 0.16);
          dg.gain.setValueAtTime(this.step % 4 === 0 ? 0.14 : 0.08, now);
          dg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          drum.connect(dg).connect(ctx.destination);
          drum.start(now);
          drum.stop(now + 0.2);
        }
        this.pluckGuzheng(ctx, now, battleNotes[i], 0.042, 0.28);
      }

      this.step++;
    }, 210);
  }

  private pluckGuzheng(ctx: AudioContext, now: number, freq: number, vol: number, dur: number) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  /** Crisp jade/ceramic chess piece click */
  playGem() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playHit(crit = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = crit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(crit ? 560 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(crit ? 140 : 95, now + 0.09);
    g.gain.setValueAtTime(crit ? 0.095 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Resonant Bronze Bell / Ultimate cast */
  playThunder() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 330, 587.33].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(idx === 0 ? 0.12 : 0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  /** Golden 2★/3★ Star-Up or Victory Pentatonic Fanfare */
  playLevelUp(isStarUp = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isStarUp ? [440, 587.33, 659.25, 880, 1174.66] : [440, 587.33, 659.25, 880];
    notes.forEach((f, idx) => {
      this.pluckGuzheng(ctx, now + idx * 0.07, f, 0.1, 0.45);
    });
  }
}
