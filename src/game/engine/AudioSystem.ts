/**
 * Procedural WebAudio synthesizer for Hengrave Hall Adventures.
 * Zero external audio assets required; handles autoplay unlocking and mute gracefully.
 */

interface WebkitWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

// Warm major pentatonic frequencies for coin chimes (C6 .. E7)
const COIN_SCALE_HZ = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32, 2637.02];

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;
  private disposed = false;
  private lastStepTime = 0;

  constructor(initialMuted = false) {
    this.muted = Boolean(initialMuted);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx && !this.disposed) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, 0.025);
      } catch {
        // Ignore WebAudio scheduling errors
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Safely creates/resumes the AudioContext on the first user gesture.
   */
  public unlock(): void {
    if (this.disposed || typeof window === 'undefined') return;

    try {
      const ctx = this.ensureContext();
      if (!ctx) return;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {
          // Autoplay policy blocked resume; will retry on next gesture
        });
      }
    } catch {
      // Fail silently if WebAudio is unavailable
    }
  }

  public playCoin(comboCount = 0): void {
    const ready = this.getReadyAudio();
    if (!ready) return;
    const { ctx, master } = ready;

    try {
      const now = ctx.currentTime;
      const idx = Math.max(0, Math.min(COIN_SCALE_HZ.length - 1, Math.floor(comboCount)));
      const baseFreq = COIN_SCALE_HZ[idx];

      // Primary celesta-like sine bell
      this.scheduleTone(ctx, master, {
        type: 'sine',
        freq: baseFreq,
        startTime: now,
        attack: 0.008,
        duration: 0.34,
        peakGain: 0.19,
      });

      // Warm harmonic overtone a fifth above (slight shimmer delay)
      this.scheduleTone(ctx, master, {
        type: 'triangle',
        freq: baseFreq * 1.498,
        startTime: now + 0.045,
        attack: 0.01,
        duration: 0.28,
        peakGain: 0.075,
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playTreasure(): void {
    const ready = this.getReadyAudio();
    if (!ready) return;
    const { ctx, master } = ready;

    try {
      const now = ctx.currentTime;
      // Ascending D-major Tudor harp fanfare: D5, F#5, A5, D6, F#6, A6
      const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];

      notes.forEach((freq, i) => {
        const start = now + i * 0.085;
        const isLast = i === notes.length - 1;
        this.scheduleTone(ctx, master, {
          type: 'triangle',
          freq,
          startTime: start,
          attack: 0.014,
          duration: isLast ? 0.95 : 0.46,
          peakGain: isLast ? 0.18 : 0.13,
        });
        this.scheduleTone(ctx, master, {
          type: 'sine',
          freq: freq * 2,
          startTime: start + 0.008,
          attack: 0.016,
          duration: isLast ? 0.72 : 0.32,
          peakGain: isLast ? 0.065 : 0.04,
        });
      });

      // Soft warm root chord underneath the flourish
      this.scheduleTone(ctx, master, {
        type: 'sine',
        freq: 293.66, // D4
        startTime: now + 0.04,
        attack: 0.04,
        duration: 1.2,
        peakGain: 0.11,
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playStep(isRunning: boolean): void {
    const ready = this.getReadyAudio();
    if (!ready) return;
    const { ctx, master } = ready;

    try {
      const now = ctx.currentTime;
      const minGap = isRunning ? 0.18 : 0.26;
      if (now - this.lastStepTime < minGap) return;
      this.lastStepTime = now;

      // Soft filtered gravel/grass brush
      const buffer = this.ensureNoiseBuffer(ctx);
      if (buffer) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(620 + Math.random() * 280, now);
        filter.Q.setValueAtTime(1.6, now);

        const gain = ctx.createGain();
        const peak = isRunning ? 0.06 : 0.036;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);

        src.start(now);
        src.stop(now + 0.085);
      }

      // Subtle warm low thud
      const osc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115 + Math.random() * 20, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.055);

      const thudPeak = isRunning ? 0.045 : 0.025;
      thudGain.gain.setValueAtTime(0.0001, now);
      thudGain.gain.linearRampToValueAtTime(thudPeak, now + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      osc.connect(thudGain);
      thudGain.connect(master);

      osc.start(now);
      osc.stop(now + 0.065);
    } catch {
      // Ignore audio errors
    }
  }

  public playJump(): void {
    const ready = this.getReadyAudio();
    if (!ready) return;
    const { ctx, master } = ready;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.13);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

      osc.connect(gain);
      gain.connect(master);

      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Ignore audio errors
    }
  }

  public playComplete(): void {
    const ready = this.getReadyAudio();
    if (!ready) return;
    const { ctx, master } = ready;

    try {
      const now = ctx.currentTime;
      // Joyous estate bell peal in C major
      const melody = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];

      melody.forEach((freq, i) => {
        const start = now + i * 0.1;
        const isFinale = i >= melody.length - 2;
        this.scheduleTone(ctx, master, {
          type: 'sine',
          freq,
          startTime: start,
          attack: 0.015,
          duration: isFinale ? 1.55 : 0.62,
          peakGain: isFinale ? 0.16 : 0.13,
        });
        this.scheduleTone(ctx, master, {
          type: 'triangle',
          freq: freq * 1.5,
          startTime: start + 0.01,
          attack: 0.02,
          duration: isFinale ? 1.15 : 0.4,
          peakGain: 0.045,
        });
      });

      // Warm sustained C-major chord bed
      const chord = [261.63, 329.63, 392.0, 523.25];
      for (const freq of chord) {
        this.scheduleTone(ctx, master, {
          type: 'sine',
          freq,
          startTime: now + 0.42,
          attack: 0.08,
          duration: 1.85,
          peakGain: 0.065,
        });
      }
    } catch {
      // Ignore audio errors
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.noiseBuffer = null;
    this.masterGain = null;

    if (this.ctx) {
      try {
        void this.ctx.close().catch(() => {
          // Ignore close errors
        });
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.setValueAtTime(this.muted ? 0 : 0.85, ctx.currentTime);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = master;
    return ctx;
  }

  private getReadyAudio(): { ctx: AudioContext; master: GainNode } | null {
    if (this.disposed || this.muted) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore autoplay block
      });
    }
    if (ctx.state !== 'running') {
      return null;
    }
    return { ctx, master: this.masterGain };
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer) return this.noiseBuffer;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private scheduleTone(
    ctx: AudioContext,
    destination: AudioNode,
    opts: {
      type: OscillatorType;
      freq: number;
      startTime: number;
      attack: number;
      duration: number;
      peakGain: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, opts.startTime);

    gain.gain.setValueAtTime(0.0001, opts.startTime);
    gain.gain.linearRampToValueAtTime(opts.peakGain, opts.startTime + opts.attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(opts.startTime);
    osc.stop(opts.startTime + opts.duration + 0.02);
  }
}
