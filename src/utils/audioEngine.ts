// Original royalty-free procedural Web Audio synthesizer for Optimum New Year 2027.
// No copyrighted audio files, zero external network dependencies, mobile-autoplay safe.

type AudioStateListener = () => void;

const CHORD_PROGRESSION: number[][] = [
  // Fmaj9
  [174.61, 220.0, 261.63, 329.63, 392.0],
  // G6
  [196.0, 246.94, 293.66, 329.63, 392.0],
  // Em7
  [164.81, 196.0, 246.94, 293.66, 392.0],
  // Am9
  [220.0, 261.63, 329.63, 392.0, 493.88],
  // Dm9
  [146.83, 220.0, 261.63, 329.63, 349.23],
  // G13
  [196.0, 246.94, 329.63, 349.23, 440.0],
  // Cmaj9
  [130.81, 196.0, 246.94, 293.66, 329.63],
  // Cmaj7/E
  [164.81, 196.0, 246.94, 261.63, 392.0],
];

const ARP_PATTERN = [0, 2, 4, 3, 1, 3, 4, 2];

class NewYearAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0; // 16th-note steps (16 per bar -> 128 per 8-bar loop)
  private isMusicPlaying = false;
  private volume = 0.55;
  private sfxEnabled = true;
  private unlocked = false;
  private noiseBuffer: AudioBuffer | null = null;
  private listeners = new Set<AudioStateListener>();

  // 118 BPM feels joyful, energetic, and elegant
  private readonly bpm = 118;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master dynamics compressor so audio is always smooth & never clips
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.85 : 0;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      this.unlocked = ctx.state === 'running';
      return this.unlocked;
    } catch {
      return false;
    }
  }

  public subscribe(listener: AudioStateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  public setVolume(next: number) {
    this.volume = Math.max(0, Math.min(1, next));
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.04);
    }
    this.notify();
  }

  public getVolume() {
    return this.volume;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (this.ctx && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.85 : 0, now, 0.03);
    }
    this.notify();
  }

  public isSfxEnabled() {
    return this.sfxEnabled;
  }

  public isPlaying() {
    return this.isMusicPlaying;
  }

  public async startMusic(): Promise<boolean> {
    const ok = await this.unlock();
    if (!ok || !this.ctx || !this.musicGain) return false;
    if (this.isMusicPlaying) return true;

    this.isMusicPlaying = true;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), now);
    this.musicGain.gain.linearRampToValueAtTime(0.42, now + 0.55);

    this.nextStepTime = now + 0.05;
    this.schedulerId = window.setInterval(() => this.scheduleAhead(), 40);
    this.notify();
    return true;
  }

  public stopMusic() {
    this.isMusicPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.09);
    }
    this.notify();
  }

  public async toggleMusic(): Promise<boolean> {
    if (this.isMusicPlaying) {
      this.stopMusic();
      return false;
    }
    return this.startMusic();
  }

  private scheduleAhead() {
    if (!this.isMusicPlaying || !this.ctx || !this.musicGain) return;
    const stepDuration = 60 / this.bpm / 4; // 16th note
    const lookAhead = 0.16;

    while (this.nextStepTime < this.ctx.currentTime + lookAhead) {
      this.playStep(this.currentStep, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % (CHORD_PROGRESSION.length * 16);
    }
  }

  private playStep(step: number, time: number, stepDur: number) {
    if (!this.ctx || !this.musicGain) return;
    const bar = Math.floor(step / 16);
    const beatStep = step % 16;
    const chord = CHORD_PROGRESSION[bar];
    const barDur = stepDur * 16;

    // 1. Warm shimmering futuristic pad on beat 1 of each bar
    if (beatStep === 0) {
      this.triggerPadChord(chord, time, barDur * 0.98);
      // Celebratory distant twinkle every 4 bars
      if (bar % 4 === 0 && this.sfxEnabled && step > 0) {
        this.triggerSoftSparkle(time + stepDur * 2, 0.1);
      }
    }

    // 2. Gentle warm sub-bass pulse on beats 1 and 3 (steps 0, 8)
    if (beatStep === 0 || beatStep === 8) {
      this.triggerBass(chord[0] * 0.5, time, stepDur * 6.5, beatStep === 0 ? 0.24 : 0.16);
    }

    // 3. Soft muted electronic celebration kick on 0, 4, 8, 12
    if (beatStep % 4 === 0) {
      this.triggerSoftKick(time, beatStep === 0 ? 0.22 : 0.16);
    }

    // 4. Delicate airy shaker on off-beats (2, 6, 10, 14) + subtle groove ticks
    if (beatStep % 2 === 0) {
      this.triggerShaker(time, beatStep % 4 === 2 ? 0.055 : 0.025);
    }

    // 5. Sparkling crystalline arpeggiator chimes (8th notes)
    if (beatStep % 2 === 0) {
      const idx = ARP_PATTERN[Math.floor(beatStep / 2) % ARP_PATTERN.length];
      const baseFreq = chord[idx % chord.length];
      const freq = baseFreq * 2;
      this.triggerBellPluck(freq, time, stepDur * 3.8, beatStep === 0 ? 0.095 : 0.068);
    }

    // 6. Joyful light high bell melody echo on select syncopated steps
    if (beatStep === 6 || beatStep === 14) {
      const highFreq = chord[(bar + (beatStep === 6 ? 3 : 4)) % chord.length] * 4;
      this.triggerBellPluck(highFreq, time, stepDur * 2.8, 0.035);
    }
  }

  private triggerPadChord(freqs: number[], time: number, duration: number) {
    if (!this.ctx || !this.musicGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, time);
    filter.frequency.linearRampToValueAtTime(1450, time + duration * 0.48);
    filter.frequency.linearRampToValueAtTime(720, time + duration);
    filter.Q.value = 0.8;

    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, time);
    padGain.gain.linearRampToValueAtTime(0.08, time + 0.35);
    padGain.gain.setValueAtTime(0.075, time + duration - 0.45);
    padGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    filter.connect(padGain);
    padGain.connect(this.musicGain);

    freqs.slice(0, 4).forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.setValueAtTime((idx - 1.5) * 6, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    });
  }

  private triggerBass(freq: number, time: number, duration: number, level: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(55, freq), time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  private triggerSoftKick(time: number, level: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private triggerShaker(time: number, level: number) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.065);
  }

  private triggerBellPluck(freq: number, time: number, duration: number, level: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, time);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.2;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + duration + 0.04);
    overtone.stop(time + duration + 0.04);
  }

  private triggerSoftSparkle(startTime: number, level: number) {
    if (!this.ctx || !this.musicGain) return;
    const notes = [1567.98, 2093.0, 2637.02];
    notes.forEach((f, idx) => {
      const t = startTime + idx * 0.075;
      this.triggerBellPluck(f, t, 0.55, level * (0.9 - idx * 0.2));
    });
  }

  // --- Subtle Sound Effects (user-interaction gated & respectful of SFX toggle) ---

  private async prepareSfx(): Promise<{ ctx: AudioContext; out: GainNode } | null> {
    if (!this.sfxEnabled) return null;
    const ok = await this.unlock();
    if (!ok || !this.ctx || !this.sfxGain) return null;
    return { ctx: this.ctx, out: this.sfxGain };
  }

  public async playButtonClick() {
    const ready = await this.prepareSfx();
    if (!ready) return;
    const { ctx, out } = ready;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.035);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public async playRoleSelect() {
    const ready = await this.prepareSfx();
    if (!ready) return;
    const { ctx, out } = ready;
    const t = ctx.currentTime;
    const notes = [587.33, 880.0]; // D5 -> A5 crystalline chime
    notes.forEach((f, i) => {
      const start = t + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.14 - i * 0.02, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  }

  public async playThemeChange() {
    const ready = await this.prepareSfx();
    if (!ready) return;
    const { ctx, out } = ready;
    const t = ctx.currentTime;
    const chord = [392.0, 523.25, 659.25]; // soft airy G-C-E bloom
    chord.forEach((f, i) => {
      const start = t + i * 0.035;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.96, start);
      osc.frequency.exponentialRampToValueAtTime(f, start + 0.08);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.46);
    });
  }

  public async playDownloadSuccess() {
    const ready = await this.prepareSfx();
    if (!ready) return;
    const { ctx, out } = ready;
    const t = ctx.currentTime;
    // Uplifting golden celebration arpeggio C5 - E5 - G5 - C6
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const start = t + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.15, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.52);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.56);
    });
    // Gentle distant celebratory firework sparkle right behind
    this.scheduleFireworkBurst(ctx, out, t + 0.18, 0.55);
  }

  public async playFireworks() {
    const ready = await this.prepareSfx();
    if (!ready) return;
    const { ctx, out } = ready;
    const t = ctx.currentTime;
    this.scheduleFireworkBurst(ctx, out, t, 0.9);
    this.scheduleFireworkBurst(ctx, out, t + 0.42, 0.7);
  }

  private scheduleFireworkBurst(
    ctx: AudioContext,
    out: GainNode,
    startTime: number,
    intensity: number
  ) {
    if (!this.noiseBuffer) return;

    // Soft rising launch whoosh
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.setValueAtTime(380, startTime);
    wf.frequency.exponentialRampToValueAtTime(1600, startTime + 0.24);
    wf.Q.value = 3.2;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, startTime);
    wg.gain.linearRampToValueAtTime(0.06 * intensity, startTime + 0.14);
    wg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.26);
    whoosh.connect(wf);
    wf.connect(wg);
    wg.connect(out);
    whoosh.start(startTime);
    whoosh.stop(startTime + 0.28);

    // Warm muffled bloom burst
    const boomTime = startTime + 0.25;
    const boom = ctx.createBufferSource();
    boom.buffer = this.noiseBuffer;
    const bf = ctx.createBiquadFilter();
    bf.type = 'lowpass';
    bf.frequency.setValueAtTime(640, boomTime);
    bf.frequency.exponentialRampToValueAtTime(140, boomTime + 0.36);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.18 * intensity, boomTime);
    bg.gain.exponentialRampToValueAtTime(0.0001, boomTime + 0.38);
    boom.connect(bf);
    bf.connect(bg);
    bg.connect(out);
    boom.start(boomTime);
    boom.stop(boomTime + 0.42);

    // Delicate cascading golden crackle sparkles
    const sparkles = [1318.5, 1760.0, 2093.0, 2637.0];
    sparkles.forEach((f, idx) => {
      const st = boomTime + 0.04 + idx * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.05 * intensity, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.36);
      osc.connect(g);
      g.connect(out);
      osc.start(st);
      osc.stop(st + 0.4);
    });
  }
}

export const audioEngine = new NewYearAudioEngine();
