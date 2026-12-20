/**
 * Procedural Web Audio horror sound engine (zero external MP3 dependencies).
 */
class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastHeartbeatMs = 0;
  private lastScrapeMs = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
  }

  isMuted(): boolean {
    return this.muted;
  }

  updateTension(threatLevel: number, isChasing: boolean): void {
    if (threatLevel < 0.22) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = performance.now();
    const intervalMs = Math.max(380, 1250 - threatLevel * 820);
    if (now - this.lastHeartbeatMs >= intervalMs) {
      this.lastHeartbeatMs = now;
      this.playHeartbeat(ctx, Math.min(0.28, 0.08 + threatLevel * 0.2));
    }

    if (isChasing && now - this.lastScrapeMs >= 680) {
      this.lastScrapeMs = now;
      this.playClawScrape(ctx, Math.min(0.11, 0.04 + threatLevel * 0.07));
    }
  }

  private playHeartbeat(ctx: AudioContext, gainVal: number): void {
    const t = ctx.currentTime;
    const makeThump = (offset: number, freq: number, vol: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(34, t + offset + 0.14);
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(vol, t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.2);
    };
    makeThump(0, 68, gainVal);
    makeThump(0.19, 54, gainVal * 0.72);
  }

  private playClawScrape(ctx: AudioContext, vol: number): void {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520 + Math.random() * 240, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.22);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.Q.value = 3.5;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playChaseSting(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const freq of [92, 98, 185]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.85);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.075, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.92);
    }
  }

  playJumpscare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // White noise burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.65);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    noise.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(t);

    // Dissonant shriek
    for (const f of [320, 466, 740, 1180]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * 0.72, t + 0.55);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.62);
    }
  }

  playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, t + idx * 0.08);
      g.gain.setValueAtTime(0.0001, t + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.09, t + idx * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.08 + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t + idx * 0.08);
      osc.stop(t + idx * 0.08 + 0.24);
    });
  }

  playWrongCode(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(95, t + 0.34);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  playStageClear(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.06);
      g.gain.setValueAtTime(0.0001, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.075, t + i * 0.06 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.06 + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.4);
    });
  }

  playBatteryPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 523.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      g.gain.setValueAtTime(0.0001, t + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.08, t + idx * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.055 + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.18);
    });
  }

  playBreakerFlip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Heavy mechanical clunk + rising generator hum
    const clunk = ctx.createOscillator();
    const clunkGain = ctx.createGain();
    clunk.type = 'square';
    clunk.frequency.setValueAtTime(140, t);
    clunk.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    clunkGain.gain.setValueAtTime(0.11, t);
    clunkGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    clunk.connect(clunkGain);
    clunkGain.connect(ctx.destination);
    clunk.start(t);
    clunk.stop(t + 0.14);

    const hum = ctx.createOscillator();
    const humGain = ctx.createGain();
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(110, t + 0.06);
    hum.frequency.exponentialRampToValueAtTime(220, t + 0.42);
    humGain.gain.setValueAtTime(0.0001, t + 0.06);
    humGain.gain.exponentialRampToValueAtTime(0.07, t + 0.12);
    humGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    hum.connect(humGain);
    humGain.connect(ctx.destination);
    hum.start(t + 0.06);
    hum.stop(t + 0.46);
  }

  playFootstep(sprinting: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = sprinting ? 96 : 74;
    osc.frequency.setValueAtTime(base + Math.random() * 14, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.075);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(sprinting ? 0.048 : 0.028, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playReviveChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      gain.gain.setValueAtTime(0.0001, t + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.085, t + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.055 + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.36);
    });
  }

  playMonsterGroan(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(72, t);
    osc.frequency.linearRampToValueAtTime(52, t + 0.7);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.055, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.8);
  }
}

export const horrorAudio = new HorrorAudioEngine();
