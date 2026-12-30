/**
 * Looping ultra-dangerous survival horror soundscape for the Start / Title screen:
 * deep tritone drone, broken fluorescent lamp buzz/zaps, slow stalking heartbeat,
 * occasional distant alien growls & eerie metallic scrapes. 100% offline Web Audio!
 */
export class TitleHorrorAmbience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private eventTimer = 0;
  private pulseTimer = 0;
  private running = false;

  public start(): boolean {
    if (this.running) return this.ctx?.state === 'running';
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return false;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.master.gain.exponentialRampToValueAtTime(0.36, this.ctx.currentTime + 0.8);
      this.master.connect(this.ctx.destination);

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // browser requires user interaction first
        });
      }

      this.running = true;
      this.buildDrones(this.ctx, this.master);
      this.scheduleHeartbeat();
      this.scheduleDangerEvents();
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }

  public unlockAndResume(): void {
    if (!this.running) {
      this.start();
      return;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // ignore
      });
    }
  }

  public isRunning(): boolean {
    return this.running && this.ctx?.state === 'running';
  }

  private buildDrones(ctx: AudioContext, master: GainNode): void {
    const now = ctx.currentTime;

    // 1. Subterranean oppressive tritone horror drone (D1 + G#1 + detuned D#1)
    const freqs: Array<[number, OscillatorType, number, number]> = [
      [36.7, 'sawtooth', 0.22, 160],
      [38.2, 'sine', 0.2, 95],
      [51.9, 'sawtooth', 0.14, 240],
      [87.3, 'triangle', 0.08, 340],
    ];
    for (const [f, type, vol, cutoff] of freqs) {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, now);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(cutoff, now);
      g.gain.setValueAtTime(vol, now);

      // Slow ominous LFO breathing on drone cutoff
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 0.14 + Math.random() * 0.08;
      lfoG.gain.value = cutoff * 0.35;
      lfo.connect(lfoG);
      lfoG.connect(flt.frequency);
      lfo.start(now);

      osc.connect(flt);
      flt.connect(g);
      g.connect(master);
      osc.start(now);
    }

    // 2. Broken fluorescent tube subtle electrical hum (120Hz buzz)
    const buzz = ctx.createOscillator();
    const buzzBp = ctx.createBiquadFilter();
    const buzzGain = ctx.createGain();
    buzz.type = 'sawtooth';
    buzz.frequency.value = 120;
    buzzBp.type = 'bandpass';
    buzzBp.frequency.value = 240;
    buzzBp.Q.value = 4.5;
    buzzGain.gain.value = 0.035;
    buzz.connect(buzzBp);
    buzzBp.connect(buzzGain);
    buzzGain.connect(master);
    buzz.start(now);

    // 3. Cold eerie ship ventilation wind noise bed
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 2.0;
    const wg = ctx.createGain();
    wg.gain.value = 0.075;
    wind.connect(bp);
    bp.connect(wg);
    wg.connect(master);
    wind.start(now);
  }

  private playTone(
    f0: number,
    f1: number,
    type: OscillatorType,
    offset: number,
    dur: number,
    vol: number,
    cutoff = 1200,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state !== 'running') return;
    const t = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.08, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.06);
  }

  private playSparkZap(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state !== 'running') return;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (i % 7 < 2 ? 1.0 : 0.25);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.15);
  }

  private playAlienGrowl(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state !== 'running') return;
    // Deep wet guttural alien hiss-growl
    this.playTone(92, 46, 'sawtooth', 0, 1.35, 0.26, 380);
    this.playTone(138, 62, 'sawtooth', 0.04, 1.15, 0.14, 620);
    const len = Math.floor(ctx.sampleRate * 1.1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(760, ctx.currentTime);
    bp.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 1.05);
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(ctx.currentTime);
    src.stop(ctx.currentTime + 1.12);
  }

  private scheduleHeartbeat(): void {
    if (!this.running) return;
    // Double stalking heartbeat thump
    this.playTone(86, 22, 'sine', 0, 0.34, 0.42, 220);
    this.playTone(72, 20, 'sine', 0.29, 0.28, 0.28, 190);
    this.pulseTimer = window.setTimeout(() => this.scheduleHeartbeat(), 1650 + Math.random() * 220);
  }

  private scheduleDangerEvents(): void {
    if (!this.running) return;
    const roll = Math.random();
    if (roll < 0.38) {
      // Broken light electrical crackle double-zap
      this.playSparkZap();
      window.setTimeout(() => {
        if (this.running) this.playSparkZap();
      }, 140);
    } else if (roll < 0.72) {
      // Distant alien guttural growl from the pitch-dark room
      this.playAlienGrowl();
    } else {
      // Eerie high metallic dissonant horror chime/scrape
      const f = Math.random() > 0.5 ? 622.2 : 415.3; // D#5 or G#4 tritone
      this.playTone(f, f * 0.94, 'sine', 0, 1.9, 0.12, 2400);
      this.playTone(f * 1.414, f * 1.36, 'triangle', 0.08, 1.6, 0.055, 2100);
    }
    this.eventTimer = window.setTimeout(() => this.scheduleDangerEvents(), 2200 + Math.random() * 2300);
  }

  public stop(): void {
    this.running = false;
    window.clearTimeout(this.pulseTimer);
    window.clearTimeout(this.eventTimer);
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const master = this.master;
    this.ctx = null;
    this.master = null;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      window.setTimeout(() => {
        void ctx.close().catch(() => {
          // ignore
        });
      }, 520);
    } catch {
      void ctx.close().catch(() => {
        // ignore
      });
    }
  }
}
