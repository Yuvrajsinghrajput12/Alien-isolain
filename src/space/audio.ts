/**
 * 100% Procedural Web Audio Engine for NOSTRUM-15 Alien Survival Horror.
 * Soft, balanced master volume (~0.36) with a spooky echoing delay/filter Horror Bus,
 * deep-space hull drone, eerie metallic hull groans, ghostly vent wind whispers,
 * dissonant horror dread swells, soft suit breathing, muffled metallic footsteps,
 * hydraulic blast doors, motion-tracker pings, flamethrower, and Xenomorph scares.
 */
export class SpaceHorrorAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private muted = false;
  private volume = 0.36; // Soft, comfortable horror level by default
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();

      // Master gain kept soft & warm with gentle dynamics
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Spooky Ship Corridor Echo / Reverb Bus (adds chilling depth to horror sounds!)
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.38;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.44;
      const echoLp = this.ctx.createBiquadFilter();
      echoLp.type = 'lowpass';
      echoLp.frequency.value = 1150;
      const echoOut = this.ctx.createGain();
      echoOut.gain.value = 0.48;

      this.echoSend = this.ctx.createGain();
      this.echoSend.gain.value = 1.0;
      this.echoSend.connect(delay);
      delay.connect(echoLp);
      echoLp.connect(fb);
      fb.connect(delay);
      echoLp.connect(echoOut);
      echoOut.connect(this.masterGain);

      // Shared white noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 2.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.startAmbientShipDrone();
      this.unlocked = true;
    } catch {
      // Headless / restricted browser fallback
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.volume > 0.01) this.muted = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.06);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  private startAmbientShipDrone(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dg = this.ctx.createGain();
    dg.gain.value = 0.075;
    dg.connect(this.masterGain);
    this.droneGain = dg;

    // Deep sub-bass hull hum
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 36;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 82;
    osc1.connect(lp);
    lp.connect(dg);
    osc1.start(t);

    // Subtle dark eerie fifth detune for unsettling horror atmosphere
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 51.2; // Slight tritone uneasiness!
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.28;
    osc2.connect(g2);
    g2.connect(dg);
    osc2.start(t);

    // Slowly breathing cold vent air-duct whisper
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    n.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 240;
    bp.Q.value = 1.4;
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(bp.frequency);
    lfo.start(t);

    const ng = this.ctx.createGain();
    ng.gain.value = 0.2;
    n.connect(bp);
    bp.connect(ng);
    ng.connect(dg);
    n.start(t);
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    echoAmt = 0,
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(14, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.04, dur * 0.28));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    if (echoAmt > 0 && this.echoSend) {
      const eg = this.ctx.createGain();
      eg.gain.value = echoAmt;
      g.connect(eg);
      eg.connect(this.echoSend);
    }
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  private noise(
    freq: number,
    q: number,
    dur: number,
    vol: number,
    type: BiquadFilterType = 'bandpass',
    delay = 0,
    echoAmt = 0,
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.05, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    if (echoAmt > 0 && this.echoSend) {
      const eg = this.ctx.createGain();
      eg.gain.value = echoAmt;
      g.connect(eg);
      eg.connect(this.echoSend);
    }
    src.start(t0);
    src.stop(t0 + dur + 0.04);
  }

  public setTension(level01: number): void {
    if (!this.droneGain || !this.ctx) return;
    this.droneGain.gain.setTargetAtTime(0.065 + level01 * 0.12, this.ctx.currentTime, 0.35);
  }

  // ---- NEW ATMOSPHERIC HORROR FX ----

  /** Spooky bowed-metal distant spaceship hull groan with hallway echo */
  public horrorHullGroan(): void {
    this.tone(72, 41, 2.2, 'sawtooth', 0.055, 0, 0.65);
    this.tone(109, 64, 1.9, 'triangle', 0.04, 0.08, 0.72);
    this.noise(340, 3.6, 1.8, 0.05, 'bandpass', 0.05, 0.6);
  }

  /** Soft ghostly echoing whisper through empty vents */
  public horrorWhisperWind(): void {
    this.noise(720, 4.2, 1.6, 0.045, 'bandpass', 0, 0.75);
    this.noise(1120, 5.1, 1.2, 0.032, 'bandpass', 0.45, 0.8);
  }

  /** Subtle eerie dark sci-fi dissonant horror swell (tritone cello/synth chord) */
  public horrorDreadSwell(): void {
    this.tone(110, 103, 2.8, 'sawtooth', 0.028, 0, 0.7);
    this.tone(155.5, 146, 2.9, 'sine', 0.038, 0.1, 0.75); // Tritone dissonance!
    this.tone(55, 48, 3.0, 'triangle', 0.055, 0, 0.4);
  }

  // ---- SOFTENED, REFINED GAMEPLAY SFX ----

  public metalFootstep(sprinting: boolean, crouching: boolean): void {
    const v = crouching ? 0.028 : sprinting ? 0.11 : 0.065;
    this.tone(132 + Math.random() * 32, 56, 0.085, 'triangle', v * 0.8, 0, 0.18);
    this.noise(1200 + Math.random() * 300, 1.8, 0.075, v * 0.65, 'bandpass', 0, 0.15);
  }

  public alienStomp(volScale: number): void {
    const v = Math.min(1, Math.max(0.08, volScale)) * 0.19;
    this.tone(86, 28, 0.2, 'sine', v, 0, 0.35);
    this.noise(300, 1.6, 0.16, v * 0.6, 'lowpass', 0, 0.35);
  }

  public ventThud(volScale: number): void {
    const v = Math.min(1, Math.max(0.1, volScale)) * 0.16;
    this.tone(145, 42, 0.24, 'square', v * 0.26, 0, 0.55);
    this.noise(560, 2.6, 0.26, v * 0.85, 'bandpass', 0, 0.6);
  }

  public motionPing(urgency01: number): void {
    const f = 1280 + urgency01 * 880; // Gentler, less piercing frequency
    const v = 0.055 + urgency01 * 0.075;
    this.tone(f, f * 0.96, 0.07, 'sine', v, 0, 0.22);
  }

  public suitBreath(heavy: boolean): void {
    const v = heavy ? 0.05 : 0.025;
    this.noise(heavy ? 540 : 440, 2.2, heavy ? 0.36 : 0.48, v, 'bandpass');
    this.noise(heavy ? 420 : 330, 2.0, heavy ? 0.32 : 0.42, v * 0.72, 'bandpass', heavy ? 0.38 : 0.52);
  }

  public blastDoor(opening: boolean): void {
    this.tone(opening ? 90 : 128, opening ? 150 : 62, 0.6, 'sawtooth', 0.068, 0, 0.38);
    this.noise(780, 1.3, 0.56, 0.09, 'bandpass', 0, 0.42);
  }

  public lockerToggle(): void {
    this.tone(210, 110, 0.18, 'triangle', 0.075, 0, 0.25);
    this.noise(1350, 2.4, 0.15, 0.06, 'bandpass', 0, 0.25);
  }

  public flashlightClick(): void {
    this.tone(1320, 760, 0.03, 'square', 0.045);
  }

  public flamethrowerBurst(): void {
    // Rich pressurized gas valve hiss + roaring jet flame crackle
    this.noise(340, 0.85, 0.34, 0.22, 'lowpass', 0, 0.24);
    this.noise(1150, 1.05, 0.26, 0.14, 'bandpass', 0, 0.2);
    this.noise(2400, 1.8, 0.14, 0.06, 'highpass', 0.02);
    this.tone(86, 48, 0.28, 'sawtooth', 0.085);
  }

  public weaponSwitch(toRpg: boolean): void {
    // Heavy tactical metal slide / lock clack
    this.tone(toRpg ? 185 : 290, toRpg ? 96 : 165, 0.11, 'square', 0.065, 0, 0.22);
    this.noise(toRpg ? 1450 : 1950, 2.8, 0.09, 0.095, 'bandpass', 0.02, 0.22);
    this.tone(toRpg ? 420 : 540, toRpg ? 260 : 380, 0.045, 'triangle', 0.055, 0.08);
  }

  public rpgReload(): void {
    // Crisp metallic tube clack -> warhead slide-in -> spring lock snap
    this.noise(1600, 3.0, 0.08, 0.085, 'bandpass', 0, 0.24);
    this.tone(240, 120, 0.12, 'triangle', 0.08, 0.05, 0.22);
    this.tone(620, 410, 0.055, 'square', 0.05, 0.2, 0.25);
    this.noise(2100, 3.6, 0.05, 0.09, 'highpass', 0.21, 0.2);
  }

  public rpgFire(): void {
    // Layer 1: Crisp firing-pin metallic snap
    this.noise(2900, 3.2, 0.045, 0.16, 'highpass', 0, 0.25);
    // Layer 2: Heavy pneumatic RPG tube THUMP punch
    this.tone(162, 30, 0.34, 'sine', 0.42, 0, 0.4);
    this.tone(118, 38, 0.28, 'triangle', 0.28, 0, 0.38);
    // Layer 3: Blazing rocket booster ignition roar + whistling rush down steel corridor
    this.noise(880, 0.85, 0.78, 0.28, 'bandpass', 0.01, 0.58);
    this.noise(2100, 1.5, 0.55, 0.16, 'highpass', 0.03, 0.45);
    this.tone(480, 210, 0.48, 'sawtooth', 0.055, 0.04, 0.52);
  }

  public rpgExplode(): void {
    // Dual-stage earth-shaking sub-bass shockwave BOOM
    this.tone(98, 16, 1.25, 'sine', 0.5, 0, 0.72);
    this.tone(58, 14, 1.1, 'sawtooth', 0.22, 0, 0.68);
    // Roaring fiery blast wave
    this.noise(210, 0.6, 1.38, 0.4, 'lowpass', 0, 0.78);
    this.noise(920, 1.2, 0.85, 0.25, 'bandpass', 0.03, 0.72);
    // Steel bulkhead metallic shrapnel ring & echoing debris rattle
    this.noise(2700, 3.1, 0.42, 0.12, 'highpass', 0.22, 0.62);
    this.noise(1800, 2.7, 0.52, 0.09, 'bandpass', 0.44, 0.66);
    this.tone(190, 62, 0.35, 'triangle', 0.09, 0.32, 0.6);
  }

  public fireCrackle(): void {
    // Low roaring inferno bed + crisp popping flame crackles
    this.noise(280, 0.85, 0.65, 0.14, 'lowpass', 0, 0.35);
    this.noise(2400 + Math.random() * 600, 3.2, 0.07, 0.09, 'highpass', 0.05 + Math.random() * 0.12);
    this.noise(1900 + Math.random() * 500, 2.8, 0.08, 0.075, 'bandpass', 0.22 + Math.random() * 0.18);
  }

  public flareIgnite(): void {
    this.noise(2200, 1.5, 0.44, 0.11, 'highpass', 0, 0.25);
    this.tone(480, 175, 0.24, 'triangle', 0.06);
  }

  public keycardCollect(): void {
    this.tone(620, 840, 0.13, 'sine', 0.095, 0, 0.3);
    this.tone(930, 1240, 0.16, 'triangle', 0.08, 0.1, 0.3);
  }

  public transitJump(): void {
    this.tone(68, 195, 0.9, 'sawtooth', 0.1, 0, 0.35);
    this.noise(440, 0.9, 1.1, 0.12, 'bandpass', 0, 0.3);
  }

  public alienHiss(volScale = 1): void {
    const v = Math.min(1.1, Math.max(0.15, volScale));
    this.noise(2400, 2.1, 0.6, 0.13 * v, 'highpass', 0, 0.52);
    this.noise(1450, 2.6, 0.52, 0.11 * v, 'bandpass', 0, 0.55);
    this.tone(260, 130, 0.46, 'sawtooth', 0.055 * v, 0, 0.45);
  }

  public alienShriek(volScale = 1): void {
    const v = Math.min(1.1, Math.max(0.25, volScale));
    this.tone(620, 220, 0.88, 'sawtooth', 0.13 * v, 0, 0.58);
    this.tone(890, 310, 0.78, 'triangle', 0.08 * v, 0.03, 0.55);
    this.noise(1900, 2.2, 0.8, 0.15 * v, 'bandpass', 0, 0.55);
  }

  public alienAttack(): void {
    this.alienShriek(1.0);
    this.tone(118, 28, 0.45, 'sawtooth', 0.2, 0, 0.45);
    this.noise(600, 0.9, 0.36, 0.18, 'lowpass', 0, 0.35);
  }

  public heartbeat(intensity01: number): void {
    const v = Math.min(1, Math.max(0.1, intensity01)) * 0.2;
    this.tone(58, 32, 0.15, 'sine', v);
    this.tone(50, 26, 0.17, 'sine', v * 0.72, 0.19);
  }

  public scareSting(): void {
    // Haunting sci-fi horror metallic screech + echoing sub drop (balanced so it thrills without hurting ears!)
    this.tone(520, 44, 1.1, 'sawtooth', 0.085, 0, 0.65);
    this.tone(760, 58, 0.95, 'triangle', 0.07, 0.03, 0.68);
    this.noise(1450, 3.4, 0.78, 0.095, 'bandpass', 0, 0.65);
    this.tone(72, 24, 1.15, 'sine', 0.19, 0, 0.35);
  }

  public pistolFire(): void {
    // Crisp loud 9mm tactical gunshot crack + low punch + echoing steel corridor tail
    this.noise(2400, 1.1, 0.12, 0.36, 'highpass', 0, 0.55);
    this.noise(780, 0.85, 0.24, 0.34, 'lowpass', 0, 0.62);
    this.tone(240, 42, 0.14, 'sine', 0.38, 0, 0.45);
    this.tone(180, 72, 0.09, 'sawtooth', 0.18, 0, 0.48);
    // Metallic slide clack & brief corridor echo
    this.noise(1650, 2.2, 0.28, 0.12, 'bandpass', 0.09, 0.52);
  }

  public pistolReload(): void {
    this.tone(520, 340, 0.06, 'square', 0.07, 0, 0.22);
    this.tone(760, 980, 0.08, 'triangle', 0.09, 0.14, 0.28);
  }

  public torchPickup(): void {
    this.tone(420, 680, 0.09, 'triangle', 0.09, 0, 0.25);
    this.tone(980, 1280, 0.07, 'sine', 0.08, 0.08, 0.25);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.unlocked = false;
  }
}
