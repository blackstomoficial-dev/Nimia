/**
 * Luxury broadcast-grade Web Audio synthesizer for the NIMIA GIFT BOX roulette wheel.
 * Produces:
 * - Silky velvet launch shimmer when the wheel starts spinning
 * - Tactile rosewood + brass-pin peg ticks synced to each slice passing the top pointer
 * - Sparkling champagne harp/chime major-9th fanfare when the winner lands
 */

class LuxuryRouletteAudio {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore autoplay resume errors if blocked
      });
    }
    return this.ctx;
  }

  /** Soft golden swell at spin start */
  playSpinStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [392.0, 493.88, 587.33, 783.99]; // G4, B4, D5, G5
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.055, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.42);
    });
  }

  /**
   * Elegant rosewood & brass-pin tick when a wheel stud passes the pointer.
   * @param progress 0..1 spin progress — subtle pitch lift near the end heightens live suspense.
   */
  playPegTick(progress: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const clamped = Math.max(0, Math.min(1, progress));
    const baseFreq = 920 + clamped * 260;

    // Layer 1: Warm wooden/velvet body resonant thud-click
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(baseFreq, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(280, now + 0.038);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.14 + clamped * 0.05, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.055);

    // Layer 2: Delicate crystal-brass overtone ping
    const pingOsc = ctx.createOscillator();
    const pingGain = ctx.createGain();
    pingOsc.type = 'sine';
    pingOsc.frequency.setValueAtTime(2600 + clamped * 520, now);
    pingOsc.frequency.exponentialRampToValueAtTime(1950, now + 0.045);

    pingGain.gain.setValueAtTime(0.0001, now);
    pingGain.gain.linearRampToValueAtTime(0.045 + clamped * 0.02, now + 0.002);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    pingOsc.connect(pingGain);
    pingGain.connect(ctx.destination);
    pingOsc.start(now);
    pingOsc.stop(now + 0.06);
  }

  /** Gala-style luxury champagne harp & golden chime fanfare on winner reveal */
  playWinnerFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm Cmaj9 -> G6 luxury harp arpeggio
    const arpeggio = [
      { freq: 523.25, delay: 0.0, peak: 0.09, dur: 1.25 }, // C5
      { freq: 659.25, delay: 0.075, peak: 0.09, dur: 1.25 }, // E5
      { freq: 783.99, delay: 0.15, peak: 0.095, dur: 1.3 }, // G5
      { freq: 987.77, delay: 0.225, peak: 0.085, dur: 1.35 }, // B5
      { freq: 1174.66, delay: 0.3, peak: 0.095, dur: 1.5 }, // D6
      { freq: 1567.98, delay: 0.39, peak: 0.11, dur: 1.85 }, // G6
    ];

    // Warm low golden pad swell
    const padOsc = ctx.createOscillator();
    const padGain = ctx.createGain();
    padOsc.type = 'sine';
    padOsc.frequency.setValueAtTime(261.63, now); // C4
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.075, now + 0.12);
    padGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
    padOsc.connect(padGain);
    padGain.connect(ctx.destination);
    padOsc.start(now);
    padOsc.stop(now + 2.2);

    arpeggio.forEach(({ freq, delay, peak, dur }) => {
      const start = now + delay;

      // Fundamental warm bell
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.05);

      // Sparkling octave shimmer harmonic
      const shimmer = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(freq * 2, start);

      shimmerGain.gain.setValueAtTime(0.0001, start);
      shimmerGain.gain.linearRampToValueAtTime(peak * 0.28, start + 0.01);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.65);

      shimmer.connect(shimmerGain);
      shimmerGain.connect(ctx.destination);
      shimmer.start(start);
      shimmer.stop(start + dur * 0.7);
    });
  }
}

export const rouletteAudio = new LuxuryRouletteAudio();
