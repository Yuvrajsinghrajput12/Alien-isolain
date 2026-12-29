// Procedural Web Audio API survival-horror sound engine (no external audio files)

export class VillageAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windStarted = false;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(this.muted ? 0 : 0.032, this.ctx.currentTime, 0.12);
    }
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.windStarted && this.ctx && this.noiseBuffer) {
      this.startAmbientWind();
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.05 * white) / 1.05;
      data[i] = Math.max(-1, Math.min(1, last * 3.2));
    }
    return buffer;
  }

  private startAmbientWind(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    this.windStarted = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.032;
    this.windGain = gain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noiseBurst(
    filterFreq: number,
    q: number,
    duration: number,
    volume: number,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now, Math.random() * 0.5, duration + 0.04);
  }

  public pistolShot(): void {
    this.unlock();
    this.tone(175, 42, 0.14, 'triangle', 0.28);
    this.noiseBurst(1600, 0.6, 0.13, 0.34, 'highpass');
    this.noiseBurst(420, 0.8, 0.18, 0.2, 'lowpass');
  }

  public shotgunBlast(): void {
    this.unlock();
    this.tone(130, 28, 0.28, 'sawtooth', 0.26);
    this.tone(90, 24, 0.32, 'triangle', 0.24);
    this.noiseBurst(900, 0.4, 0.32, 0.42, 'lowpass');
    this.noiseBurst(2400, 0.5, 0.16, 0.26, 'highpass');
  }

  public emptyClick(): void {
    this.tone(920, 620, 0.045, 'square', 0.05);
  }

  public reload(): void {
    this.tone(520, 340, 0.05, 'triangle', 0.09, 0);
    this.tone(680, 920, 0.06, 'triangle', 0.08, 0.28);
    this.tone(420, 620, 0.07, 'square', 0.06, 0.56);
  }

  public hitmarker(headshot: boolean): void {
    if (headshot) {
      this.tone(980, 1420, 0.09, 'triangle', 0.14);
      this.tone(1600, 2200, 0.08, 'sine', 0.09, 0.02);
    } else {
      this.tone(640, 420, 0.05, 'triangle', 0.09);
    }
  }

  public zombieGrowl(volumeScale = 1, variant?: 'snarl' | 'scream' | 'groan' | 'hiss'): void {
    const vol = Math.min(1.2, Math.max(0.08, volumeScale));
    const pick =
      variant ??
      (['snarl', 'scream', 'groan', 'hiss'] as const)[Math.floor(Math.random() * 4)];
    if (pick === 'scream') {
      // Terrifying screeching aggro shriek
      this.tone(420 + Math.random() * 90, 185, 0.62, 'sawtooth', 0.085 * vol);
      this.tone(680 + Math.random() * 140, 290, 0.56, 'square', 0.032 * vol, 0.03);
      this.noiseBurst(1650, 2.2, 0.55, 0.11 * vol, 'bandpass');
    } else if (pick === 'snarl') {
      // Low predatory dual-oscillator snarl
      const pitch = 62 + Math.random() * 20;
      this.tone(pitch, pitch * 1.18, 0.24, 'sawtooth', 0.09 * vol);
      this.tone(pitch * 0.52, pitch * 0.44, 0.48, 'sawtooth', 0.09 * vol, 0.08);
      this.noiseBurst(460, 1.8, 0.44, 0.12 * vol, 'bandpass');
    } else if (pick === 'hiss') {
      // Raspy horror hiss warning
      this.noiseBurst(2400 + Math.random() * 500, 1.6, 0.34, 0.11 * vol, 'highpass');
      this.tone(185, 92, 0.28, 'triangle', 0.045 * vol);
    } else {
      // Deep echoing cavern groan
      const pitch = 52 + Math.random() * 18;
      this.tone(pitch, pitch * 0.66, 0.72, 'sawtooth', 0.08 * vol);
      this.tone(pitch * 1.03, pitch * 0.62, 0.68, 'triangle', 0.055 * vol, 0.04);
      this.noiseBurst(280, 1.2, 0.6, 0.08 * vol, 'lowpass');
    }
  }

  public zombieDeath(): void {
    this.tone(118, 32, 0.46, 'sawtooth', 0.14);
    this.tone(240, 64, 0.32, 'triangle', 0.07, 0.04);
    this.noiseBurst(340, 0.9, 0.38, 0.16, 'lowpass');
  }

  public playerHurt(): void {
    this.tone(110, 42, 0.22, 'sawtooth', 0.2);
    this.noiseBurst(520, 0.7, 0.2, 0.18, 'lowpass');
  }

  public footstep(sprinting: boolean, surface: 'grass' | 'wood' | 'stone' | 'metal' = 'grass', inCastle = false): void {
    const v = sprinting ? 0.095 : 0.058;
    if (surface === 'wood') {
      // Hollow wooden floorboards inside furnished houses
      this.tone(128 + Math.random() * 24, 68, 0.075, 'triangle', v * 1.15);
      this.noiseBurst(540 + Math.random() * 180, 1.8, 0.065, v * 0.85, 'bandpass');
    } else if (surface === 'stone') {
      // Crisp hard castle stone boot strike + subtle echo slapback
      this.tone(175 + Math.random() * 35, 92, 0.06, 'triangle', v * 0.85);
      this.noiseBurst(1250 + Math.random() * 350, 1.4, 0.06, v * 1.05, 'bandpass');
      if (inCastle) {
        this.noiseBurst(1100, 1.6, 0.07, v * 0.32, 'bandpass', 0.11);
      }
    } else if (surface === 'metal') {
      // Metallic jail grate / staircase ring
      this.tone(520 + Math.random() * 120, 310, 0.095, 'square', v * 0.45);
      this.tone(940 + Math.random() * 180, 640, 0.08, 'triangle', v * 0.38);
      this.noiseBurst(2200, 1.5, 0.07, v * 0.55, 'highpass');
    } else {
      // Soft outdoor grass/dirt crunch
      this.noiseBurst(760 + Math.random() * 260, 1.1, 0.085, v * 0.95, 'bandpass');
    }
  }

  public flashlightClick(): void {
    this.unlock();
    this.tone(1450, 820, 0.032, 'square', 0.09);
    this.tone(980, 1680, 0.025, 'triangle', 0.06, 0.025);
  }

  public pickup(isHerb: boolean): void {
    if (isHerb) {
      this.tone(440, 660, 0.16, 'sine', 0.1);
      this.tone(660, 880, 0.22, 'triangle', 0.09, 0.09);
    } else {
      this.tone(520, 740, 0.07, 'triangle', 0.09);
      this.tone(740, 880, 0.09, 'triangle', 0.08, 0.06);
    }
  }

  public relicFound(): void {
    const notes = [293.66, 369.99, 440.0, 587.33]; // haunting D major gothic bell chord
    notes.forEach((n, i) => {
      this.tone(n, n * 1.004, 0.85, 'triangle', 0.11, i * 0.11);
      this.tone(n * 2, n * 2, 0.55, 'sine', 0.04, i * 0.11);
    });
  }

  public gateUnlock(): void {
    this.tone(140, 88, 0.75, 'sawtooth', 0.12);
    this.noiseBurst(320, 0.9, 0.9, 0.18, 'lowpass');
    this.tone(220, 293.66, 0.9, 'triangle', 0.1, 0.35);
  }

  public explosion(): void {
    this.tone(120, 26, 0.65, 'sawtooth', 0.34);
    this.noiseBurst(680, 0.45, 0.75, 0.46, 'lowpass');
    this.noiseBurst(2200, 0.6, 0.38, 0.22, 'highpass');
  }

  public smgShot(): void {
    this.unlock();
    this.tone(240, 62, 0.08, 'triangle', 0.16);
    this.noiseBurst(2200, 0.7, 0.075, 0.22, 'highpass');
  }

  public rifleShot(): void {
    this.unlock();
    this.tone(190, 32, 0.3, 'sawtooth', 0.3);
    this.noiseBurst(1100, 0.4, 0.34, 0.44, 'lowpass');
    this.noiseBurst(3200, 0.5, 0.18, 0.28, 'highpass');
  }

  public knifeSlash(): void {
    this.unlock();
    this.noiseBurst(1800, 0.8, 0.14, 0.24, 'bandpass');
    this.tone(360, 120, 0.12, 'triangle', 0.09);
  }

  public acidSpit(): void {
    this.tone(420, 140, 0.2, 'sawtooth', 0.08);
    this.noiseBurst(900, 2.0, 0.18, 0.09, 'bandpass');
  }

  public shopBuy(): void {
    this.unlock();
    this.tone(587.33, 587.33, 0.12, 'triangle', 0.11, 0);
    this.tone(880.0, 880.0, 0.18, 'sine', 0.1, 0.07);
    this.tone(1174.66, 1174.66, 0.24, 'sine', 0.08, 0.14);
  }

  public partnerMagnumShot(): void {
    this.unlock();
    this.tone(155, 26, 0.34, 'sawtooth', 0.24);
    this.tone(96, 22, 0.38, 'triangle', 0.28);
    this.noiseBurst(980, 0.45, 0.3, 0.34, 'lowpass');
    this.noiseBurst(2800, 0.5, 0.14, 0.22, 'highpass');
  }

  public doorToggle(opening: boolean): void {
    this.unlock();
    this.tone(opening ? 140 : 195, opening ? 225 : 95, 0.24, 'sawtooth', 0.08);
    this.noiseBurst(opening ? 520 : 340, 1.5, 0.22, 0.09, 'bandpass');
    if (!opening) {
      this.tone(95, 48, 0.14, 'triangle', 0.18, 0.16);
    }
  }

  public bossSlam(): void {
    this.unlock();
    this.tone(92, 24, 0.55, 'sawtooth', 0.32);
    this.noiseBurst(420, 0.45, 0.52, 0.38, 'lowpass');
  }

  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  public setCarEngine(active: boolean, speedRatio: number, boosting: boolean): void {
    if (!active || this.muted || !this.ctx || this.ctx.state !== 'running') {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (!this.engineOsc || !this.engineGain) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      g.gain.value = 0.0001;
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = g;
    }
    const targetFreq = 48 + Math.min(1.4, Math.abs(speedRatio)) * 96 + (boosting ? 32 : 0);
    const targetVol = 0.045 + Math.min(1, Math.abs(speedRatio)) * 0.055 + (boosting ? 0.025 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.06);
  }

  public carDoor(): void {
    this.unlock();
    this.tone(180, 72, 0.14, 'triangle', 0.18);
    this.noiseBurst(380, 1.2, 0.11, 0.15, 'lowpass');
  }

  public carImpact(): void {
    this.unlock();
    this.tone(140, 32, 0.28, 'sawtooth', 0.26);
    this.noiseBurst(580, 0.6, 0.24, 0.34, 'lowpass');
  }

  public bossRoar(): void {
    this.unlock();
    this.tone(96, 36, 0.85, 'sawtooth', 0.2);
    this.tone(62, 28, 0.9, 'square', 0.12);
    this.noiseBurst(320, 0.9, 0.72, 0.22, 'bandpass');
  }

  public victory(): void {
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.7, 'triangle', 0.1, i * 0.12);
    });
  }

  public shadowClonePoof(): void {
    this.unlock();
    this.noiseBurst(1600, 0.55, 0.24, 0.28, 'bandpass');
    this.tone(420, 880, 0.18, 'triangle', 0.18, 0);
    this.tone(660, 1280, 0.22, 'sine', 0.12, 0.06);
    this.noiseBurst(900, 0.7, 0.16, 0.18, 'lowpass', 0.09);
  }

  public ariseSummon(): void {
    this.unlock();
    this.tone(82, 42, 1.35, 'sawtooth', 0.28, 0);
    this.tone(123, 55, 1.2, 'triangle', 0.22, 0.08);
    this.tone(246, 185, 0.9, 'sine', 0.14, 0.16);
    this.noiseBurst(420, 1.2, 0.95, 0.26, 'lowpass', 0.05);
  }

  public devilTransform(): void {
    this.unlock();
    this.tone(65, 165, 0.55, 'sawtooth', 0.3, 0);
    this.tone(130, 48, 0.9, 'square', 0.18, 0.25);
    this.noiseBurst(1400, 0.5, 0.65, 0.3, 'bandpass', 0.12);
    this.noiseBurst(2600, 0.6, 0.38, 0.2, 'highpass', 0.3);
  }

  public antiMagicSlash(): void {
    this.unlock();
    this.noiseBurst(2200, 0.75, 0.22, 0.3, 'bandpass');
    this.tone(310, 68, 0.24, 'sawtooth', 0.22);
  }

  public kamehamehaBlast(): void {
    this.unlock();
    // Charge rising shimmer
    this.tone(240, 980, 0.36, 'sine', 0.22, 0);
    this.tone(360, 1320, 0.34, 'triangle', 0.14, 0.04);
    // Colossal beam blast
    this.tone(160, 48, 1.5, 'sawtooth', 0.34, 0.32);
    this.tone(420, 190, 1.35, 'triangle', 0.2, 0.34);
    this.noiseBurst(950, 0.35, 1.45, 0.42, 'lowpass', 0.32);
    this.noiseBurst(2800, 0.5, 1.15, 0.22, 'highpass', 0.35);
  }

  public malevolentShrine(): void {
    this.unlock();
    // Deep temple bell chime + rapid slicing flashes
    this.tone(196, 192, 1.4, 'sine', 0.26, 0);
    this.tone(98, 46, 1.6, 'sawtooth', 0.24, 0.05);
    for (let i = 0; i < 6; i++) {
      this.noiseBurst(2900, 0.9, 0.09, 0.24, 'highpass', 0.18 + i * 0.16);
      this.tone(920, 140, 0.1, 'sawtooth', 0.12, 0.18 + i * 0.16);
    }
  }

  public hollowPurple(): void {
    this.unlock();
    this.tone(110, 290, 0.48, 'sine', 0.24, 0);
    this.tone(440, 72, 1.35, 'sawtooth', 0.28, 0.3);
    this.tone(66, 32, 1.5, 'triangle', 0.32, 0.32);
    this.noiseBurst(1100, 0.8, 0.85, 0.3, 'bandpass', 0.28);
  }

  public gear5Thunder(): void {
    this.unlock();
    this.noiseBurst(1800, 0.4, 0.38, 0.36, 'highpass', 0);
    this.tone(180, 28, 1.15, 'sawtooth', 0.36, 0.18);
    this.noiseBurst(540, 0.45, 0.95, 0.46, 'lowpass', 0.2);
    this.tone(520, 88, 0.45, 'square', 0.14, 0.22);
  }

  public mjolnirThunder(): void {
    this.unlock();
    this.tone(520, 72, 0.55, 'sawtooth', 0.28, 0);
    this.noiseBurst(2600, 0.45, 0.32, 0.42, 'highpass', 0.02);
    this.tone(120, 28, 0.85, 'triangle', 0.36, 0.06);
    this.noiseBurst(480, 0.5, 0.9, 0.44, 'lowpass', 0.08);
  }

  public ironManSuitUp(): void {
    this.unlock();
    this.tone(180, 960, 0.45, 'sawtooth', 0.2, 0);
    this.tone(360, 1440, 0.35, 'triangle', 0.16, 0.18);
    this.tone(880, 1760, 0.25, 'sine', 0.14, 0.32);
    this.noiseBurst(1800, 0.6, 0.2, 0.22, 'bandpass', 0.1);
  }

  public repulsorLaser(): void {
    this.unlock();
    this.tone(1320, 210, 0.22, 'sawtooth', 0.22, 0);
    this.tone(660, 110, 0.26, 'sine', 0.18, 0.02);
    this.noiseBurst(3200, 0.7, 0.14, 0.18, 'highpass', 0);
  }

  public hulkTransform(): void {
    this.unlock();
    this.tone(92, 34, 0.95, 'sawtooth', 0.38, 0);
    this.tone(140, 42, 0.8, 'square', 0.22, 0.06);
    this.noiseBurst(420, 0.65, 0.85, 0.38, 'lowpass', 0.04);
  }

  public hulkSmash(): void {
    this.unlock();
    this.tone(140, 24, 0.55, 'sawtooth', 0.4, 0);
    this.noiseBurst(360, 0.5, 0.65, 0.48, 'lowpass', 0);
    this.noiseBurst(1400, 0.6, 0.2, 0.25, 'bandpass', 0.02);
  }

  public doomTransform(): void {
    this.unlock();
    this.tone(65, 196, 0.75, 'sawtooth', 0.32, 0);
    this.tone(98, 49, 1.35, 'square', 0.2, 0.14);
    this.tone(392, 196, 0.95, 'triangle', 0.16, 0.22);
    this.noiseBurst(720, 0.9, 1.0, 0.28, 'bandpass', 0.12);
  }

  public doomSiphon(): void {
    this.unlock();
    this.tone(120, 680, 0.65, 'sine', 0.24, 0);
    this.tone(240, 960, 0.55, 'triangle', 0.16, 0.06);
    this.noiseBurst(1400, 0.8, 0.55, 0.24, 'bandpass', 0.04);
  }

  public dispose(): void {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
      } catch {
        // ignore
      }
      this.engineOsc = null;
      this.engineGain = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

