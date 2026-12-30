/**
 * Synthesizes a dark, cinematic, spine-chilling horror studio intro soundtrack
 * using Web Audio API (zero external downloads — works 100% offline!).
 */
export class HorrorIntroMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private running = false;
  private stopTimer = 0;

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
      this.master.gain.exponentialRampToValueAtTime(0.42, this.ctx.currentTime + 0.35);
      this.master.connect(this.ctx.destination);

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // browser may require user tap first
        });
      }

      this.running = true;
      this.scheduleScore(this.ctx, this.master);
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

  private scheduleScore(ctx: AudioContext, master: GainNode): void {
    const t0 = ctx.currentTime + 0.02;

    // Subtle cavernous echo bus
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.38;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 1200;
    delay.connect(echoFilter);
    echoFilter.connect(fb);
    fb.connect(delay);
    delay.connect(master);

    const addTone = (
      freqStart: number,
      freqEnd: number,
      type: OscillatorType,
      start: number,
      dur: number,
      vol: number,
      filterFreq = 1800,
      useEcho = false,
    ) => {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t0 + start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, freqEnd), t0 + start + dur);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterFreq, t0 + start);
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.linearRampToValueAtTime(vol, t0 + start + Math.min(0.18, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(master);
      if (useEcho) g.connect(delay);
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.08);
    };

    // Helper for explosive noise bursts (jump-scare hiss, fire roar, huge badge blast)
    const addNoiseBurst = (
      start: number,
      dur: number,
      freqStart: number,
      freqEnd: number,
      vol: number,
      type: BiquadFilterType = 'lowpass',
      q = 1.2,
    ) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = b;
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.frequency.setValueAtTime(freqStart, t0 + start);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + start + dur);
      flt.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.linearRampToValueAtTime(vol, t0 + start + Math.min(0.04, dur * 0.12));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(master);
      src.start(t0 + start);
      src.stop(t0 + start + dur + 0.05);
    };

    // 1. Ominous Subterranean Horror Drone spanning full 15.9s (D1 + G#1 tritone + F2 + C2 sub)
    addTone(36.7, 32.0, 'sawtooth', 0.0, 15.8, 0.25, 220);
    addTone(51.9, 46.5, 'sawtooth', 0.2, 15.6, 0.18, 330);
    addTone(87.3, 81.0, 'triangle', 0.5, 15.2, 0.13, 460, true);
    addTone(28.5, 26.0, 'sine', 0.0, 15.8, 0.22, 115);

    // 2. Heartbeat / War-Drum Booms escalating across the photo montage
    const drumHits: Array<[number, number]> = [
      [0.12, 0.34],
      [0.62, 0.26],
      [1.35, 0.36],
      [1.82, 0.3],
      [2.4, 0.48], // Hero photo cut
      [3.15, 0.32],
      [3.88, 0.36],
      [4.52, 0.42],
      [4.84, 0.46],
      [6.18, 0.4],
      [6.92, 0.42],
      [7.4, 0.54], // Inferno pack cut
      [8.25, 0.38],
      [8.95, 0.44],
      [9.6, 0.5], // Badge spin start
      [10.22, 0.36],
      [10.74, 0.4],
      [11.15, 0.44],
      [11.48, 0.48],
      [11.74, 0.52],
      [12.75, 0.4],
    ];
    drumHits.forEach(([time, power], idx) => {
      addTone(idx % 2 === 0 ? 96 : 74, 20, 'sine', time, 0.46, power, 280);
      addTone(62, 24, 'triangle', time, 0.3, power * 0.5, 220);
    });

    // 3. Haunting Echoing Music-Box / Piano Notes (D minor + tritone!)
    const creepyNotes = [
      { f: 587.3, t: 0.45, d: 1.3 }, // D5
      { f: 622.2, t: 1.25, d: 1.2 }, // D#5 tension
      { f: 587.3, t: 2.58, d: 1.35 }, // Hero reveal
      { f: 415.3, t: 3.35, d: 1.25 }, // G#4 tritone
      { f: 440.0, t: 4.1, d: 1.1 }, // A4
      { f: 311.1, t: 7.75, d: 1.25 }, // D#4 dread
      { f: 415.3, t: 8.55, d: 1.2 }, // G#4
      { f: 587.3, t: 12.25, d: 1.4 }, // Post-blast echo
      { f: 440.0, t: 13.0, d: 1.3 },
      { f: 293.6, t: 14.35, d: 1.55 }, // Final chill
    ];
    for (const n of creepyNotes) {
      addTone(n.f, n.f * 0.991, 'sine', n.t, n.d, 0.13, 2400, true);
      addTone(n.f * 2, n.f * 1.984, 'triangle', n.t, Math.min(0.55, n.d * 0.45), 0.042, 2800, true);
    }

    // 4. Hero Portrait Dramatic Horn Hit at 2.40s
    addTone(110, 52, 'sawtooth', 2.4, 1.1, 0.24, 520, true);
    addTone(164.8, 155.0, 'triangle', 2.42, 1.2, 0.1, 880, true);

    // 5. VIOLENT ALIEN JUMP-SCARE SHRIEK + SLAM at 5.10s!!
    addTone(126, 17, 'sine', 5.08, 1.35, 0.64, 210);
    addTone(92, 24, 'sawtooth', 5.08, 1.1, 0.34, 620, true);
    addTone(1480, 420, 'sawtooth', 5.1, 0.92, 0.19, 3200, true);
    addTone(1890, 590, 'square', 5.11, 0.72, 0.11, 2900, true);
    addTone(2420, 960, 'sawtooth', 5.14, 0.58, 0.08, 3600, true);
    addNoiseBurst(5.09, 0.88, 3800, 420, 0.34, 'bandpass', 1.4);

    // 6. Inferno Pack Roar at 7.40s
    addTone(118, 28, 'sawtooth', 7.38, 1.4, 0.26, 480, true);
    addNoiseBurst(7.38, 1.65, 920, 180, 0.26, 'lowpass', 0.9);

    // 7. TURBO BADGE SPIN VORTEX RISER (9.60s -> 11.94s!)
    addTone(95, 940, 'sawtooth', 9.6, 2.34, 0.14, 2200, true);
    addTone(142, 1280, 'triangle', 9.8, 2.14, 0.12, 2600, true);
    addTone(220, 1760, 'sawtooth', 10.6, 1.34, 0.1, 3200, true);
    addNoiseBurst(9.6, 2.34, 260, 4200, 0.2, 'bandpass', 2.4);

    // 8. MASSIVE NUCLEAR BLAST EXPLOSION at 11.95s -> MAHI GAMES Reveal!
    addTone(135, 16, 'sine', 11.94, 2.1, 0.72, 185);
    addTone(88, 19, 'sawtooth', 11.94, 1.85, 0.36, 440, true);
    addNoiseBurst(11.94, 1.95, 4200, 110, 0.44, 'lowpass', 0.8);
    addNoiseBurst(11.95, 0.65, 2200, 620, 0.24, 'bandpass', 1.2);
    // Heroic dark studio chord shining through blast smoke
    addTone(146.8, 145.5, 'sawtooth', 11.98, 2.1, 0.12, 740, true);
    addTone(220.0, 218.5, 'sawtooth', 11.98, 2.0, 0.095, 920, true);
    addTone(293.7, 290.0, 'triangle', 12.0, 1.9, 0.085, 1450, true);

    // 9. Final NOSTRUM-15 Horror Title Slam at 13.75s!
    addTone(116, 17, 'sine', 13.74, 1.95, 0.6, 195);
    addTone(78, 22, 'sawtooth', 13.74, 1.7, 0.3, 420, true);
    addTone(103.8, 98.0, 'sawtooth', 13.76, 2.05, 0.11, 480, true);
    addNoiseBurst(13.74, 1.2, 1800, 220, 0.22, 'lowpass', 1.0);

    // 10. Full eerie wind bed spanning 15.8s
    addNoiseBurst(0.0, 15.75, 260, 620, 0.1, 'bandpass', 1.8);

    this.stopTimer = window.setTimeout(() => this.stop(), 16500);
  }

  public stop(): void {
    window.clearTimeout(this.stopTimer);
    if (!this.ctx || !this.master) {
      this.running = false;
      return;
    }
    const ctx = this.ctx;
    const master = this.master;
    this.ctx = null;
    this.master = null;
    this.running = false;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      window.setTimeout(() => {
        void ctx.close().catch(() => {
          // ignore
        });
      }, 420);
    } catch {
      void ctx.close().catch(() => {
        // ignore
      });
    }
  }
}
